import { NextResponse } from 'next/server';
import { getRequestId, structuredLog } from '@/lib/analytics/logger';
import { REQUEST_ID_HEADER } from './request-id';

export const PUBLIC_ERROR_MESSAGES = {
  invalid_request: 'The request could not be accepted.',
  invalid_query: 'Some query parameters are invalid.',
  invalid_body: 'Some request fields are invalid.',
  unauthorized: 'Sign in required.',
  forbidden: 'You do not have access to this resource.',
  not_found: 'Not found.',
  conflict: 'The request conflicts with the current state.',
  slot_unavailable: 'That slot is no longer available.',
  hold_expired: 'That hold has expired.',
  rate_limited: 'Too many requests. Try again shortly.',
  payload_too_large: 'The request payload is too large.',
  unsupported_media_type: 'Unsupported content type.',
  length_required: 'A content length is required.',
  method_not_allowed: 'Method not allowed.',
  service_unavailable: 'The service is temporarily unavailable.',
  request_failed: 'The request could not be completed.',
} as const;

export type PublicErrorCode = keyof typeof PUBLIC_ERROR_MESSAGES;

export function publicErrorMessage(code: PublicErrorCode): string {
  return PUBLIC_ERROR_MESSAGES[code];
}

const RPC_ERROR_PATTERNS: Array<{ pattern: RegExp; code: PublicErrorCode }> = [
  { pattern: /not_authenticated|jwt|unauthorized|session/i, code: 'unauthorized' },
  { pattern: /not_authorized|permission_denied|forbidden|access_denied|not_member/i, code: 'forbidden' },
  { pattern: /venue_not_found|booking_not_found|hold_not_found|not_found/i, code: 'not_found' },
  { pattern: /hold_expired|expired/i, code: 'hold_expired' },
  { pattern: /slot_taken|slot_unavailable|already_booked|overlap|exclusion|conflict|double_book/i, code: 'slot_unavailable' },
  { pattern: /duplicate key|unique constraint|23505/i, code: 'conflict' },
  { pattern: /rate_limit|too_many/i, code: 'rate_limited' },
  { pattern: /invalid_|required|constraint|violates|out_of_range/i, code: 'invalid_request' },
];

export function sanitizePublicErrorCode(value: string | null | undefined): PublicErrorCode {
  const message = (value || '').trim();
  if (!message) return 'request_failed';
  if (Object.prototype.hasOwnProperty.call(PUBLIC_ERROR_MESSAGES, message)) {
    return message as PublicErrorCode;
  }
  for (const rule of RPC_ERROR_PATTERNS) {
    if (rule.pattern.test(message)) return rule.code;
  }
  return 'request_failed';
}

export interface PublicErrorOptions {
  code: PublicErrorCode;
  status: number;
  requestId?: string;
  issues?: Array<{ path: string; message: string }>;
  headers?: Record<string, string>;
}

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

export function publicErrorResponse(
  request: Pick<Request, 'headers'>,
  options: PublicErrorOptions
): NextResponse {
  const requestId = options.requestId ?? getRequestId(request);
  const body: Record<string, unknown> = {
    data: null,
    error: { code: options.code, message: publicErrorMessage(options.code) },
    request_id: requestId,
  };
  if (options.issues && options.issues.length > 0) {
    (body.error as Record<string, unknown>).issues = options.issues.slice(0, 20).map((issue) => ({
      path: issue.path,
      message: issue.message,
    }));
  }
  return NextResponse.json(body, {
    status: options.status,
    headers: {
      ...NO_STORE,
      [REQUEST_ID_HEADER]: requestId,
      ...options.headers,
    },
  });
}

export function zodIssues(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

export function logServerFailure(
  request: Pick<Request, 'headers'>,
  event: string,
  fields: Record<string, unknown> = {}
): void {
  structuredLog('error', event, {
    request_id: getRequestId(request),
    ...fields,
  });
}
