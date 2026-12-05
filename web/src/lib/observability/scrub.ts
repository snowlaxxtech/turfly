/**
 * Defence-in-depth scrubbing for Sentry events, transactions and breadcrumbs.
 *
 * The SDK disables PII-rich collection categories, but application code can
 * still attach request bodies, headers or exception messages. This module strips
 * credentials, sessions, contact details, payment instruments and KYC fields
 * before an event leaves the process.
 *
 * Pure functions only: no Sentry imports and no network access, so the same
 * logic runs in the browser, Node and Edge runtimes and is easy to test.
 */

export const REDACTED = '[Filtered]';
const REDACTED_URL = 'redacted';

const MAX_DEPTH = 8;
const MAX_ARRAY_ITEMS = 1_000;
const MAX_OBJECT_KEYS = 100;
const MAX_JSON_SCRUB_LENGTH = 50_000;

/**
 * Key fragments are matched as whole underscore/dash-delimited segments after
 * camelCase normalisation. That keeps `payment_id` (an allowed opaque context
 * id) while redacting `card`, `cvv`, `razorpay_signature` and similar fields.
 */
const SENSITIVE_KEY =
  /(?:^|_)(authorization|authorisation|auth|cookie|cookies|set_cookie|password|passwd|passcode|pwd|otp|totp|one_time_password|verification_code|code|state|error_description|token|access_token|refresh_token|id_token|secret|client_secret|api_key|apikey|private_key|session|session_id|csrf|xsrf|bearer|jwt|email|e_mail|phone|phone_number|mobile|whatsapp|contact_number|telephone|aadhaar|aadhar|pan|passport|driving_licence|driving_license|kyc|dob|date_of_birth|card|card_number|cvv|cvc|expiry|upi|upi_id|vpa|ifsc|iban|account_number|bank_account|signature|razorpay_signature|stripe_signature|payment_signature|webhook_signature|full_name|first_name|last_name|user_name|username|customer_name|guest_name|address|street|latitude|longitude|ip|ip_address|forwarded_for|notes|message|body)(?:_|$)/i;

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+)*/g;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const SECRET_PATTERN =
  /\b(?:sk|pk|rk|ghp|gho|ghu|ghs|github_pat|xox[baprs])_[A-Za-z0-9_]{8,}\b/g;
const PHONE_PATTERN = /(?:\+?\d[\s().]?){9,14}\d/g;
const CARD_PATTERN = /\b(?:\d[ -]?){12,18}\d\b/g;
const UUID_PATTERN =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const UUID_SENTINEL = /\uE000(\d+)\uE001/g;
const URL_KEY_PATTERN = /^(?:url|uri|href|link|from|to|referrer|referer)$/i;

/**
 * UUIDs are the platform's opaque entity IDs (booking/venue/request context)
 * and must survive PII heuristics such as card/phone number matching.
 */
function protectUuids(value: string): { text: string; uuids: string[] } {
  const uuids: string[] = [];
  const text = value.replace(UUID_PATTERN, (match) => {
    const index = uuids.push(match) - 1;
    return `\uE000${index}\uE001`;
  });
  return { text, uuids };
}

function restoreUuids(value: string, uuids: string[]): string {
  if (uuids.length === 0) return value;
  return value.replace(UUID_SENTINEL, (_match, index: string) => uuids[Number(index)] ?? '');
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .toLowerCase();
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(normalizeKey(key));
}

/** Redact common PII shapes embedded in free-form strings. */
export function sanitizeText(value: string): string {
  const { text, uuids } = protectUuids(value);
  const scrubbed = text
    .replace(EMAIL_PATTERN, REDACTED)
    .replace(JWT_PATTERN, REDACTED)
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
    .replace(SECRET_PATTERN, REDACTED)
    .replace(CARD_PATTERN, REDACTED)
    .replace(PHONE_PATTERN, REDACTED);
  return restoreUuids(scrubbed, uuids);
}

function sanitizeUrl(value: string): string {
  const trimmed = value.trim();
  const isAbsolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const isRelative = trimmed.startsWith('/');
  if (!isAbsolute && !isRelative) return sanitizeText(trimmed);

  const base = 'https://turfly.invalid';
  try {
    const url = new URL(trimmed, base);
    if (url.username || url.password) {
      url.username = '';
      url.password = '';
    }
    for (const key of Array.from(url.searchParams.keys())) {
      const paramValue = url.searchParams.get(key) ?? '';
      if (isSensitiveKey(key) || sanitizeText(paramValue) !== paramValue) {
        url.searchParams.set(key, REDACTED_URL);
      }
    }
    const serialized = url.toString();
    if (isAbsolute) return serialized;
    if (serialized.startsWith(base)) return serialized.slice(base.length) || '/';
    return serialized;
  } catch {
    return sanitizeText(trimmed);
  }
}

export function scrubQueryString(value: string): string {
  try {
    const params = new URLSearchParams(value);
    for (const key of Array.from(params.keys())) {
      const paramValue = params.get(key) ?? '';
      if (isSensitiveKey(key) || sanitizeText(paramValue) !== paramValue) {
        params.set(key, REDACTED_URL);
      }
    }
    return params.toString();
  } catch {
    return sanitizeText(value);
  }
}

function scrubValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value;
  if (depth > MAX_DEPTH) return '[Depth limit]';
  if (typeof value === 'string') return sanitizeText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function' || typeof value === 'symbol') return '[Unserializable]';
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    return { name: value.name, message: sanitizeText(value.message) };
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    return value.slice(0, MAX_ARRAY_ITEMS).map((item) => scrubValue(item, depth + 1, seen));
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>).slice(
      0,
      MAX_OBJECT_KEYS
    )) {
      if (isSensitiveKey(key)) {
        output[key] = REDACTED;
      } else if (typeof child === 'string' && URL_KEY_PATTERN.test(key)) {
        output[key] = sanitizeUrl(child);
      } else {
        output[key] = scrubValue(child, depth + 1, seen);
      }
    }
    return output;
  }
  return '[Unserializable]';
}

function scrubMaybeJson(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length > MAX_JSON_SCRUB_LENGTH) return sanitizeText(value);
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return sanitizeText(value);
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return JSON.stringify(scrubValue(parsed, 0, new WeakSet()));
  } catch {
    return sanitizeText(value);
  }
}

function scrubUser(user: Record<string, unknown>): Record<string, unknown> | undefined {
  if (typeof user.id === 'string' || typeof user.id === 'number') {
    return { id: user.id };
  }
  return undefined;
}

export function scrubSentryBreadcrumb<T>(breadcrumb: T): T {
  if (!isPlainObject(breadcrumb)) return breadcrumb;
  try {
    const output: Record<string, unknown> = { ...breadcrumb };
    if (typeof output.message === 'string') output.message = sanitizeText(output.message);
    if (output.data !== undefined) {
      output.data = scrubValue(output.data, 0, new WeakSet());
    }
    return output as T;
  } catch {
    return breadcrumb;
  }
}

/**
 * Scrub a Sentry event or transaction in place-safe fashion (returns a new
 * object). Always returns an event so Sentry does not drop the report.
 */
export function scrubSentryEvent<T>(event: T): T {
  try {
    const originalMessage =
      isPlainObject(event) && typeof event.message === 'string' ? event.message : undefined;
    const scrubbed = scrubValue(event, 0, new WeakSet());
    if (!isPlainObject(scrubbed)) return event;
    const output = scrubbed as Record<string, unknown>;

    // `message` is a sensitive key for generic payloads, but the event's own
    // message is useful for grouping; keep it after redacting PII patterns.
    if (originalMessage !== undefined) output.message = sanitizeText(originalMessage);
    if (typeof output.transaction === 'string') output.transaction = sanitizeText(output.transaction);

    if (isPlainObject(output.request)) {
      const request = output.request;
      if (typeof request.url === 'string') request.url = sanitizeUrl(request.url);
      if (typeof request.query_string === 'string') {
        request.query_string = scrubQueryString(request.query_string);
      }
      if (typeof request.data === 'string') request.data = scrubMaybeJson(request.data);
    }

    if (isPlainObject(output.user)) {
      const user = scrubUser(output.user);
      if (user) output.user = user;
      else delete output.user;
    }

    return output as T;
  } catch {
    // Scrubbing must never drop or crash the reporting path.
    return event;
  }
}
