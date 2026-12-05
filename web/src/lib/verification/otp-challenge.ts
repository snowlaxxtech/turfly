/**
 * Server-side OTP challenge lifecycle: generation, HMAC hashing, expiry,
 * one-time use, attempt limits, resend cooldown and abuse rate limits.
 *
 * The plaintext OTP is only ever handed to the delivery callback. Only an HMAC
 * hash is stored. Verification is always performed on the server; a client
 * cannot submit a "verified" flag or a provider success screen.
 *
 * The in-memory store and counters are process-local and are NOT production
 * safe for multiple instances. Production activation is blocked until a
 * Postgres-backed `OtpChallengeStore` and distributed limiter are wired by the
 * owning data/platform agent. See docs/ARCHITECTURE_CONTRACTS.md.
 */
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import {
  DEFAULT_OTP_EXPIRY_SECONDS,
  DEFAULT_OTP_MAX_ATTEMPTS,
  DEFAULT_OTP_MAX_SENDS_PER_IP_PER_HOUR,
  DEFAULT_OTP_MAX_SENDS_PER_PHONE_PER_HOUR,
  DEFAULT_OTP_RESEND_COOLDOWN_SECONDS,
  OTP_LENGTH,
  maskPhoneE164,
  normalizePhoneE164,
  type PhoneOtpSendInput,
  type PhoneOtpSendResult,
  type PhoneOtpVerifyInput,
  type PhoneOtpVerifyResult,
  type PhoneVerificationErrorCode,
  type PhoneVerificationStatusResult,
} from './phone';

export interface OtpChallenge {
  id: string;
  /** E.164. Stored in memory here; production storage must be access-controlled. */
  phone: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  maxAttempts: number;
  usedAt: number | null;
}

export interface OtpChallengeStore {
  create(challenge: OtpChallenge): Promise<void> | void;
  get(id: string): Promise<OtpChallenge | null> | OtpChallenge | null;
  update(challenge: OtpChallenge): Promise<void> | void;
  delete(id: string): Promise<void> | void;
  findLatestByPhone(phone: string): Promise<OtpChallenge | null> | OtpChallenge | null;
}

const MAX_IN_MEMORY_CHALLENGES = 10_000;

/**
 * Development/test implementation. It is bounded so an attacker cannot grow the
 * map without limit, but it is still process-local and must not be used for
 * production OTP verification.
 */
export class InMemoryOtpChallengeStore implements OtpChallengeStore {
  private readonly challenges = new Map<string, OtpChallenge>();

  create(challenge: OtpChallenge): void {
    if (this.challenges.size >= MAX_IN_MEMORY_CHALLENGES) {
      const oldest = this.challenges.keys().next().value;
      if (oldest !== undefined) this.challenges.delete(oldest);
    }
    this.challenges.set(challenge.id, challenge);
  }

  get(id: string): OtpChallenge | null {
    return this.challenges.get(id) ?? null;
  }

  update(challenge: OtpChallenge): void {
    this.challenges.set(challenge.id, challenge);
  }

  delete(id: string): void {
    this.challenges.delete(id);
  }

  findLatestByPhone(phone: string): OtpChallenge | null {
    let latest: OtpChallenge | null = null;
    for (const challenge of this.challenges.values()) {
      if (challenge.phone !== phone) continue;
      if (!latest || challenge.createdAt > latest.createdAt) latest = challenge;
    }
    return latest;
  }
}

export interface SafeOtpLogger {
  warn: (event: string, fields?: Record<string, unknown>) => void;
}

const defaultLogger: SafeOtpLogger = {
  warn: (event, fields) => console.warn(event, fields),
};

export interface OtpChallengeServiceOptions {
  secret: string;
  store?: OtpChallengeStore;
  now?: () => number;
  expirySeconds?: number;
  maxAttempts?: number;
  resendCooldownSeconds?: number;
  maxSendsPerPhonePerHour?: number;
  maxSendsPerIpPerHour?: number;
  providerName?: string;
  logger?: SafeOtpLogger;
}

export interface OtpDeliveryInput {
  phone: string;
  code: string;
  challengeId: string;
  expiresInSeconds: number;
}

export interface OtpDeliveryResult {
  ok: boolean;
  error?: PhoneVerificationErrorCode;
  /** Set only by the explicit development sandbox. */
  devCode?: string;
}

export type OtpDeliver = (input: OtpDeliveryInput) => Promise<OtpDeliveryResult>;

interface Counter {
  count: number;
  resetAt: number;
}

const MAX_COUNTERS = 10_000;
const RATE_WINDOW_MS = 60 * 60_000;

/** HMAC binds the code to its challenge and phone; the plaintext is not stored. */
export function hashOtpCode(
  secret: string,
  challengeId: string,
  phone: string,
  code: string
): string {
  return createHmac('sha256', secret)
    .update(`${challengeId}:${phone}:${code}`)
    .digest('hex');
}

function constantTimeEqualHex(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  try {
    return timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
  } catch {
    return false;
  }
}

function generateOtpCode(): string {
  return randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, '0');
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(Math.floor(value as number), max));
}

export class OtpChallengeService {
  private readonly secret: string;
  private readonly store: OtpChallengeStore;
  private readonly now: () => number;
  private readonly expirySeconds: number;
  private readonly maxAttempts: number;
  private readonly resendCooldownSeconds: number;
  private readonly maxSendsPerPhonePerHour: number;
  private readonly maxSendsPerIpPerHour: number;
  private readonly providerName: string;
  private readonly logger: SafeOtpLogger;
  private readonly counters = new Map<string, Counter>();

  constructor(options: OtpChallengeServiceOptions) {
    if (!options.secret) {
      throw new Error('OtpChallengeService requires a non-empty hash secret.');
    }
    this.secret = options.secret;
    this.store = options.store ?? new InMemoryOtpChallengeStore();
    this.now = options.now ?? (() => Date.now());
    this.expirySeconds = clampInt(options.expirySeconds, DEFAULT_OTP_EXPIRY_SECONDS, 60, 900);
    this.maxAttempts = clampInt(options.maxAttempts, DEFAULT_OTP_MAX_ATTEMPTS, 1, 10);
    this.resendCooldownSeconds = clampInt(
      options.resendCooldownSeconds,
      DEFAULT_OTP_RESEND_COOLDOWN_SECONDS,
      0,
      600
    );
    this.maxSendsPerPhonePerHour = clampInt(
      options.maxSendsPerPhonePerHour,
      DEFAULT_OTP_MAX_SENDS_PER_PHONE_PER_HOUR,
      1,
      100
    );
    this.maxSendsPerIpPerHour = clampInt(
      options.maxSendsPerIpPerHour,
      DEFAULT_OTP_MAX_SENDS_PER_IP_PER_HOUR,
      1,
      1_000
    );
    this.providerName = options.providerName ?? 'otp';
    this.logger = options.logger ?? defaultLogger;
  }

  /** Opaque limiter key so phone numbers and IPs are not held raw in counters. */
  private limiterKey(kind: 'phone' | 'ip', value: string): string {
    const digest = createHmac('sha256', this.secret).update(`${kind}:${value}`).digest('hex');
    return `${kind}:${digest.slice(0, 32)}`;
  }

  private consume(key: string, limit: number, now: number): { ok: boolean; retryAfter: number } {
    if (this.counters.size >= MAX_COUNTERS) {
      for (const [bucketKey, counter] of this.counters) {
        if (counter.resetAt <= now) this.counters.delete(bucketKey);
      }
      while (this.counters.size >= MAX_COUNTERS) {
        const oldest = this.counters.keys().next().value;
        if (oldest === undefined) break;
        this.counters.delete(oldest);
      }
    }

    const bucket = this.counters.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.counters.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
      return { ok: true, retryAfter: 0 };
    }
    if (bucket.count >= limit) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
    }
    bucket.count += 1;
    return { ok: true, retryAfter: 0 };
  }

  async start(input: PhoneOtpSendInput, deliver: OtpDeliver): Promise<PhoneOtpSendResult> {
    const phone = normalizePhoneE164(input.phone);
    if (!phone) return { ok: false, error: 'invalid_phone' };

    const now = this.now();
    const latest = await this.store.findLatestByPhone(phone);
    if (latest) {
      const elapsedSeconds = Math.floor((now - latest.lastSentAt) / 1000);
      if (elapsedSeconds < this.resendCooldownSeconds) {
        return {
          ok: false,
          error: 'cooldown',
          retryAfterSeconds: Math.max(1, this.resendCooldownSeconds - elapsedSeconds),
        };
      }
    }

    const phoneLimit = this.consume(
      this.limiterKey('phone', phone),
      this.maxSendsPerPhonePerHour,
      now
    );
    if (!phoneLimit.ok) {
      return { ok: false, error: 'rate_limited', retryAfterSeconds: phoneLimit.retryAfter };
    }

    if (input.ip) {
      const ipLimit = this.consume(
        this.limiterKey('ip', input.ip),
        this.maxSendsPerIpPerHour,
        now
      );
      if (!ipLimit.ok) {
        return { ok: false, error: 'rate_limited', retryAfterSeconds: ipLimit.retryAfter };
      }
    }

    if (latest && !latest.usedAt) {
      // A new code supersedes every older outstanding code for this phone.
      latest.usedAt = now;
      await this.store.update(latest);
    }

    const code = generateOtpCode();
    const challengeId = randomUUID();
    const expiresAt = now + this.expirySeconds * 1000;
    const challenge: OtpChallenge = {
      id: challengeId,
      phone,
      codeHash: hashOtpCode(this.secret, challengeId, phone, code),
      createdAt: now,
      expiresAt,
      lastSentAt: now,
      attempts: 0,
      maxAttempts: this.maxAttempts,
      usedAt: null,
    };
    await this.store.create(challenge);

    let delivery: OtpDeliveryResult;
    try {
      delivery = await deliver({
        phone,
        code,
        challengeId,
        expiresInSeconds: this.expirySeconds,
      });
    } catch {
      delivery = { ok: false, error: 'provider_error' };
    }

    if (!delivery.ok) {
      await this.store.delete(challengeId);
      // Never include the phone number or OTP in logs.
      this.logger.warn('[verification:otp] delivery_failed', {
        provider: this.providerName,
        error: delivery.error ?? 'provider_error',
      });
      return { ok: false, error: delivery.error ?? 'provider_error' };
    }

    return {
      ok: true,
      challengeId,
      expiresAt,
      resendAfterSeconds: this.resendCooldownSeconds,
      phoneMasked: maskPhoneE164(phone),
      ...(delivery.devCode
        ? { developmentOnly: true, devCode: delivery.devCode }
        : {}),
    };
  }

  async verify(input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
    const phone = normalizePhoneE164(input.phone);
    if (!phone) return { ok: false, status: 'failed', error: 'invalid_phone' };

    if (typeof input.code !== 'string' || !/^\d{6}$/.test(input.code)) {
      return { ok: false, status: 'failed', error: 'invalid_code' };
    }

    const challenge = input.challengeId
      ? await this.store.get(input.challengeId)
      : null;
    if (!challenge) return { ok: false, status: 'failed', error: 'not_found' };
    if (challenge.phone !== phone) {
      return { ok: false, status: 'failed', error: 'invalid_challenge' };
    }
    if (challenge.usedAt) {
      return { ok: false, status: 'failed', error: 'already_used' };
    }

    const now = this.now();
    if (challenge.expiresAt <= now) {
      return { ok: false, status: 'failed', error: 'expired' };
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      return { ok: false, status: 'failed', error: 'too_many_attempts' };
    }

    challenge.attempts += 1;
    const expected = challenge.codeHash;
    const actual = hashOtpCode(this.secret, challenge.id, phone, input.code);
    const matches = constantTimeEqualHex(expected, actual);

    if (!matches) {
      await this.store.update(challenge);
      const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
      return {
        ok: false,
        status: 'failed',
        error: remaining > 0 ? 'invalid_code' : 'too_many_attempts',
        remainingAttempts: remaining,
      };
    }

    challenge.usedAt = now;
    await this.store.update(challenge);
    return { ok: true, status: 'verified', phone };
  }

  async status(challengeId: string): Promise<PhoneVerificationStatusResult> {
    const challenge = challengeId ? await this.store.get(challengeId) : null;
    if (!challenge) return { status: 'not_found' };
    if (challenge.usedAt) return { status: 'verified' };
    if (challenge.expiresAt <= this.now()) return { status: 'expired' };
    if (challenge.attempts >= challenge.maxAttempts) return { status: 'too_many_attempts' };
    return { status: 'pending' };
  }
}
