import { NextResponse } from 'next/server';
import { clientKey, rateLimit } from '@/lib/ratelimit';
import {
  MAX_EVENT_BYTES,
  byteLength,
  validateAnalyticsEvent,
} from '@/lib/analytics/events';
import { getRequestId, structuredLog } from '@/lib/analytics/logger';
import { analyticsProviderFromEnv } from '@/lib/analytics/provider';
import { readConsentCookie } from '@/lib/consent/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;

const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

function jsonError(
  code: string,
  status: number,
  requestId: string,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(
    { data: null, error: { code, request_id: requestId } },
    { status, headers: { ...NO_STORE, 'X-Request-Id': requestId, ...extraHeaders } }
  );
}

function noContent(requestId: string) {
  return new NextResponse(null, {
    status: 204,
    headers: { ...NO_STORE, 'X-Request-Id': requestId },
  });
}

type BodyReadResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'too_large' | 'unreadable' };

async function readLimitedBody(req: Request, maxBytes: number): Promise<BodyReadResult> {
  const declared = req.headers.get('content-length');
  if (declared) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length < 0) return { ok: false, reason: 'unreadable' };
    if (length > maxBytes) return { ok: false, reason: 'too_large' };
  }

  if (!req.body) return { ok: true, text: '' };

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'unreadable' };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(merged) };
}

export async function POST(req: Request) {
  const requestId = getRequestId(req);

  const limited = rateLimit(clientKey(req, 'analytics_events'), RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    structuredLog('warn', 'analytics_event_rate_limited', {
      request_id: requestId,
      retry_after_s: limited.retryAfter,
    });
    return jsonError('rate_limited', 429, requestId, {
      'Retry-After': String(limited.retryAfter),
    });
  }

  const contentType = req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') {
    structuredLog('warn', 'analytics_event_rejected', {
      request_id: requestId,
      reason: 'unsupported_media_type',
    });
    return jsonError('unsupported_media_type', 415, requestId);
  }

  const body = await readLimitedBody(req, MAX_EVENT_BYTES);
  if (!body.ok) {
    if (body.reason === 'too_large') {
      structuredLog('warn', 'analytics_event_rejected', {
        request_id: requestId,
        reason: 'payload_too_large',
      });
      return jsonError('payload_too_large', 413, requestId);
    }
    structuredLog('warn', 'analytics_event_rejected', {
      request_id: requestId,
      reason: 'invalid_payload',
    });
    return jsonError('invalid_payload', 400, requestId);
  }

  if (!body.text.trim()) {
    return noContent(requestId);
  }

  // Fast path for proxies that strip Content-Length or send a chunked body.
  if (byteLength(body.text) > MAX_EVENT_BYTES) {
    structuredLog('warn', 'analytics_event_rejected', {
      request_id: requestId,
      reason: 'payload_too_large',
    });
    return jsonError('payload_too_large', 413, requestId);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body.text);
  } catch {
    structuredLog('warn', 'analytics_event_rejected', {
      request_id: requestId,
      reason: 'invalid_json',
    });
    return jsonError('invalid_json', 400, requestId);
  }

  const validation = validateAnalyticsEvent(parsed);
  if (!validation.ok) {
    structuredLog('warn', 'analytics_event_rejected', {
      request_id: requestId,
      reason: validation.code,
    });
    return jsonError(validation.code, 400, requestId);
  }

  const event = validation.value;
  const consent = readConsentCookie(req.headers.get('cookie'));
  if (!consent?.analytics || event.context?.consent === 'denied') {
    structuredLog('info', 'analytics_event_dropped', {
      request_id: requestId,
      analytics_event: event.event,
      reason: consent?.analytics ? 'client_denied' : 'server_consent_missing',
    });
    return noContent(requestId);
  }
  const provider = analyticsProviderFromEnv();
  let capture = { ok: true, provider: provider.name } as {
    ok: boolean;
    provider: string;
    status?: number;
    errorCode?: string;
  };
  try {
    capture = await provider.capture(event);
  } catch {
    capture = { ok: false, provider: provider.name, errorCode: 'provider_exception' };
  }

  structuredLog(capture.ok ? 'info' : 'warn', 'analytics_event_accepted', {
    request_id: requestId,
    analytics_event: event.event,
    route: event.context?.route,
    device_type: event.context?.device_type,
    app_version: event.context?.app_version,
    property_keys: Object.keys(event.properties),
    provider: capture.provider,
    provider_ok: capture.ok,
    provider_status: capture.status,
    provider_error_code: capture.errorCode,
  });

  // Analytics must never block or fail the caller; the event is validated and
  // either forwarded or intentionally dropped.
  return noContent(requestId);
}

export async function GET(req: Request) {
  return jsonError('method_not_allowed', 405, getRequestId(req), { Allow: 'POST' });
}
