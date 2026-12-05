import { createHash } from 'node:crypto';
import { idempotencyStore } from '@/lib/redis/idempotency';

export const BOOKING_IDEMPOTENCY_TTL_SECONDS = 15 * 60;
const MEMORY_TTL_MS = BOOKING_IDEMPOTENCY_TTL_SECONDS * 1000;
const MEMORY_MAX_ENTRIES = 500;
const KEY_PATTERN = /^[A-Za-z0-9._~:-]{1,128}$/;

interface StoredResponse {
  status: number;
  body: unknown;
  expiresAt: number;
}

const responses = new Map<string, StoredResponse>();
const inFlight = new Map<string, number>();

export type BookingIdempotencyClaim =
  | { status: 'claimed'; key: string; slug: string }
  | { status: 'replay'; key: string; response: StoredResponse }
  | { status: 'in_flight'; key: string };

function pruneMemory(now: number): void {
  for (const [key, value] of responses) {
    if (value.expiresAt <= now) responses.delete(key);
  }
  for (const [key, expiresAt] of inFlight) {
    if (expiresAt <= now) inFlight.delete(key);
  }
  while (responses.size >= MEMORY_MAX_ENTRIES) {
    const oldest = responses.keys().next().value;
    if (oldest === undefined) break;
    responses.delete(oldest);
  }
  while (inFlight.size >= MEMORY_MAX_ENTRIES) {
    const oldest = inFlight.keys().next().value;
    if (oldest === undefined) break;
    inFlight.delete(oldest);
  }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

export function bookingPayloadFingerprint(payload: unknown): string {
  return createHash('sha256').update(stableStringify(payload)).digest('hex').slice(0, 32);
}

export function normalizeBookingIdempotencyKey(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return KEY_PATTERN.test(trimmed) ? trimmed : null;
}

export function bookingIdempotencyKey(key: string, fingerprint: string): string {
  return `${key}:${fingerprint}`;
}

export async function claimBookingRequest(
  slug: string,
  key: string,
  fingerprint: string
): Promise<BookingIdempotencyClaim> {
  const combined = bookingIdempotencyKey(key, fingerprint);
  const now = Date.now();
  pruneMemory(now);

  const replay = responses.get(combined);
  if (replay && replay.expiresAt > now) {
    return { status: 'replay', key: combined, response: replay };
  }
  if (inFlight.has(combined)) return { status: 'in_flight', key: combined };

  inFlight.set(combined, now + MEMORY_TTL_MS);

  const claim = await idempotencyStore.claim(
    { tenantId: slug },
    'booking.create',
    combined,
    BOOKING_IDEMPOTENCY_TTL_SECONDS
  );

  if (claim.status === 'duplicate') {
    const stored = responses.get(combined);
    inFlight.delete(combined);
    if (stored && stored.expiresAt > now) {
      return { status: 'replay', key: combined, response: stored };
    }
    return { status: 'in_flight', key: combined };
  }

  return { status: 'claimed', key: combined, slug };
}

export function completeBookingRequest(
  claim: BookingIdempotencyClaim,
  status: number,
  body: unknown
): void {
  if (claim.status !== 'claimed') return;
  const now = Date.now();
  pruneMemory(now);
  inFlight.delete(claim.key);
  responses.set(claim.key, { status, body, expiresAt: now + MEMORY_TTL_MS });
}

export async function failBookingRequest(claim: BookingIdempotencyClaim): Promise<void> {
  if (claim.status !== 'claimed') return;
  inFlight.delete(claim.key);
  await idempotencyStore.release({ tenantId: claim.slug }, 'booking.create', claim.key);
}

export function clearBookingIdempotencyForTests(): void {
  responses.clear();
  inFlight.clear();
}
