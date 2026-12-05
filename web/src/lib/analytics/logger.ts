/**
 * Structured JSON logging with request correlation and defence-in-depth
 * redaction. Never pass raw request bodies, tokens, OTPs or customer PII.
 */
import { looksLikePiiString } from './pii';

export type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEY =
  /(password|passwd|secret|token|otp|authorization|cookie|api[_-]?key|service[_-]?role|email|phone|mobile|whatsapp|name|address|aadhaar|pan|card|upi|ifsc|account_number|ssn|ip|user_agent|latitude|longitude|geo|location|notes|message|body)/i;

const MAX_STRING = 500;
const MAX_ARRAY = 20;
const MAX_OBJECT_KEYS = 30;

function redactValue(value: unknown, depth: number): unknown {
  if (depth > 4) return '[depth-limit]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (looksLikePiiString(value)) return '[redacted]';
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}...` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    // Never log stack traces or arbitrary error messages.
    return { name: value.name, code: (value as Error & { code?: string }).code ?? 'error' };
  }
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>).slice(0, MAX_OBJECT_KEYS)) {
      result[key] = SENSITIVE_KEY.test(key) ? '[redacted]' : redactValue(child, depth + 1);
    }
    return result;
  }
  return '[unserializable]';
}

export function redactForLog(fields: Record<string, unknown>): Record<string, unknown> {
  return redactValue(fields, 0) as Record<string, unknown>;
}

export function formatLogEntry(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown>,
  now: Date = new Date()
): string {
  const safeFields = redactForLog(fields);
  return JSON.stringify({
    ...safeFields,
    timestamp: now.toISOString(),
    level,
    service: 'turfly-web',
    event,
  });
}

/** Emit one JSON line. Never throws into a request path. */
export function structuredLog(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {}
): void {
  try {
    const line = formatLogEntry(level, event, fields);
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.info(line);
  } catch {
    // Logging must never break the request.
  }
}

const REQUEST_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;

export function sanitizeRequestId(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || !REQUEST_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

/** Use the upstream request id when it is safe, otherwise create one. */
export function getRequestId(req: { headers: Headers }): string {
  const incoming = sanitizeRequestId(req.headers.get('x-request-id'));
  if (incoming) return incoming;
  const uuid = globalThis.crypto && 'randomUUID' in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : null;
  if (uuid) return `req_${uuid}`;
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
