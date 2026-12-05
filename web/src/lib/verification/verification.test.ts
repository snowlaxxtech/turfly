import { describe, expect, it, vi } from 'vitest';
import {
  DevSandboxPhoneVerificationProvider,
  InMemoryOtpChallengeStore,
  Msg91Adapter,
  NotConfiguredPhoneVerificationProvider,
  createPhoneVerificationProvider,
  hashOtpCode,
  maskPhoneE164,
  normalizePhoneE164,
  validateVerificationConfig,
} from './index';

const HASH_SECRET = 'test-otp-hash-secret-that-is-long-enough';
const PHONE = '98765 43210';
const E164 = '+919876543210';

function sandbox(overrides: {
  now?: () => number;
  maxAttempts?: number;
  resendCooldownSeconds?: number;
  maxSendsPerPhonePerHour?: number;
  maxSendsPerIpPerHour?: number;
} = {}) {
  const store = new InMemoryOtpChallengeStore();
  const provider = new DevSandboxPhoneVerificationProvider({
    hashSecret: HASH_SECRET,
    nodeEnv: 'test',
    challenge: {
      store,
      now: overrides.now,
      maxAttempts: overrides.maxAttempts,
      resendCooldownSeconds: overrides.resendCooldownSeconds,
      maxSendsPerPhonePerHour: overrides.maxSendsPerPhonePerHour,
      maxSendsPerIpPerHour: overrides.maxSendsPerIpPerHour,
    },
  });
  return { provider, store };
}

describe('E.164 normalization', () => {
  it('normalizes Indian and international inputs', () => {
    expect(normalizePhoneE164(PHONE)).toBe(E164);
    expect(normalizePhoneE164('09876543210')).toBe(E164);
    expect(normalizePhoneE164('+91 98765-43210')).toBe(E164);
    expect(normalizePhoneE164('+1 (415) 555-2671')).toBe('+14155552671');
    expect(maskPhoneE164(E164)).toBe('+91 •••• 3210');
  });

  it('rejects letters, short, over-long and zero-prefixed values', () => {
    expect(normalizePhoneE164('call 9876543210')).toBeNull();
    expect(normalizePhoneE164('12345')).toBeNull();
    expect(normalizePhoneE164('+1234567890123456')).toBeNull();
    expect(normalizePhoneE164('0000000000')).toBeNull();
    expect(normalizePhoneE164('')).toBeNull();
    expect(normalizePhoneE164(null)).toBeNull();
    expect(maskPhoneE164(null)).toBe('No valid mobile');
  });
});

describe('verification configuration', () => {
  it('is NOT_CONFIGURED when MSG91 credentials are absent', async () => {
    const config = validateVerificationConfig({ OTP_HASH_SECRET: HASH_SECRET });
    expect(config.configured).toBe(false);
    expect(config.issues).toContain('missing_msg91_auth_key');
    expect(config.issues).toContain('missing_msg91_otp_template_id');

    const provider = createPhoneVerificationProvider({
      OTP_HASH_SECRET: HASH_SECRET,
    });
    expect(provider).toBeInstanceOf(NotConfiguredPhoneVerificationProvider);
    expect(provider.configured).toBe(false);

    const send = await provider.sendOtp({ phone: E164 });
    expect(send).toMatchObject({ ok: false, error: 'not_configured' });
    const status = await provider.checkVerificationStatus({ challengeId: 'missing' });
    expect(status.status).toBe('not_found');
  });

  it('requires a strong OTP hash secret', () => {
    const weak = validateVerificationConfig({
      SMS_PROVIDER: 'msg91',
      MSG91_AUTH_KEY: 'key',
      MSG91_OTP_TEMPLATE_ID: 'template',
      OTP_HASH_SECRET: 'short',
    });
    expect(weak.configured).toBe(false);
    expect(weak.issues).toContain('weak_otp_hash_secret');
  });

  it('refuses the sandbox in production', () => {
    const config = validateVerificationConfig({
      SMS_PROVIDER: 'sandbox',
      OTP_HASH_SECRET: HASH_SECRET,
      NODE_ENV: 'production',
    });
    expect(config.provider).toBe('none');
    expect(config.configured).toBe(false);
    expect(config.issues).toContain('sandbox_disabled_in_production');

    expect(
      () =>
        new DevSandboxPhoneVerificationProvider({
          hashSecret: HASH_SECRET,
          nodeEnv: 'production',
        })
    ).toThrow(/not available in production/);
  });
});

describe('OTP challenge lifecycle', () => {
  it('never stores or returns the plaintext OTP outside the development sandbox', async () => {
    let now = 1_700_000_000_000;
    const { provider, store } = sandbox({ now: () => now });

    const sent = await provider.sendOtp({ phone: PHONE });
    expect(sent.ok).toBe(true);
    expect(sent.developmentOnly).toBe(true);
    expect(sent.devCode).toMatch(/^\d{6}$/);
    expect(sent.phoneMasked).toBe('+91 •••• 3210');

    const challenge = await store.get(sent.challengeId as string);
    expect(challenge).not.toBeNull();
    expect(challenge?.phone).toBe(E164);
    expect(challenge?.codeHash).toBe(hashOtpCode(HASH_SECRET, challenge!.id, E164, sent.devCode!));
    expect(challenge?.codeHash).not.toBe(sent.devCode);
    expect(JSON.stringify(challenge)).not.toContain(sent.devCode);

    const verified = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: sent.devCode as string,
    });
    expect(verified).toMatchObject({ ok: true, status: 'verified', phone: E164 });

    const replay = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: sent.devCode as string,
    });
    expect(replay).toMatchObject({ ok: false, error: 'already_used' });

    now += 1_000;
  });

  it('expires challenges after five minutes', async () => {
    let now = 1_700_000_000_000;
    const { provider } = sandbox({ now: () => now });
    const sent = await provider.sendOtp({ phone: PHONE });

    now += 300_001;
    const verified = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: sent.devCode as string,
    });

    expect(verified).toMatchObject({ ok: false, error: 'expired' });
    expect((await provider.checkVerificationStatus({
      challengeId: sent.challengeId as string,
    })).status).toBe('expired');
  });

  it('limits wrong attempts and refuses the correct code afterwards', async () => {
    const { provider } = sandbox({ maxAttempts: 3 });
    const sent = await provider.sendOtp({ phone: PHONE });

    const first = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: '000000',
    });
    expect(first).toMatchObject({ ok: false, error: 'invalid_code', remainingAttempts: 2 });

    await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: '111111',
    });
    const third = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: '222222',
    });
    expect(third).toMatchObject({ ok: false, error: 'too_many_attempts' });

    const correct = await provider.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: sent.devCode as string,
    });
    expect(correct).toMatchObject({ ok: false, error: 'too_many_attempts' });
  });

  it('enforces resend cooldown and the per-phone hourly limit', async () => {
    let now = 1_700_000_000_000;
    const { provider } = sandbox({
      now: () => now,
      resendCooldownSeconds: 30,
      maxSendsPerPhonePerHour: 3,
      maxSendsPerIpPerHour: 10,
    });

    const first = await provider.sendOtp({ phone: PHONE, ip: '203.0.113.9' });
    expect(first.ok).toBe(true);

    const immediate = await provider.sendOtp({ phone: PHONE, ip: '203.0.113.9' });
    expect(immediate).toMatchObject({ ok: false, error: 'cooldown' });
    expect(immediate.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    now += 31_000;
    expect((await provider.sendOtp({ phone: PHONE, ip: '203.0.113.9' })).ok).toBe(true);

    now += 31_000;
    expect((await provider.sendOtp({ phone: PHONE, ip: '203.0.113.9' })).ok).toBe(true);

    now += 31_000;
    const overPhoneLimit = await provider.sendOtp({ phone: PHONE, ip: '203.0.113.9' });
    expect(overPhoneLimit).toMatchObject({ ok: false, error: 'rate_limited' });
  });

  it('enforces the per-IP hourly limit across phone numbers', async () => {
    let now = 1_700_000_000_000;
    const { provider } = sandbox({
      now: () => now,
      resendCooldownSeconds: 0,
      maxSendsPerPhonePerHour: 10,
      maxSendsPerIpPerHour: 2,
    });

    const ipA = await provider.sendOtp({ phone: '9999999999', ip: '198.51.100.4' });
    expect(ipA.ok).toBe(true);
    now += 1_000;
    const ipB = await provider.sendOtp({ phone: '8888888888', ip: '198.51.100.4' });
    expect(ipB.ok).toBe(true);
    now += 1_000;
    const ipC = await provider.sendOtp({ phone: '7777777777', ip: '198.51.100.4' });
    expect(ipC).toMatchObject({ ok: false, error: 'rate_limited' });

    const otherIp = await provider.sendOtp({ phone: '6666666666', ip: '203.0.113.10' });
    expect(otherIp.ok).toBe(true);
  });

  it('supersedes an older code when a resend is allowed', async () => {
    let now = 1_700_000_000_000;
    const { provider } = sandbox({ now: () => now, resendCooldownSeconds: 1 });

    const first = await provider.sendOtp({ phone: PHONE });
    now += 2_000;
    const second = await provider.sendOtp({ phone: PHONE });
    expect(second.ok).toBe(true);

    const old = await provider.verifyOtp({
      phone: E164,
      challengeId: first.challengeId as string,
      code: first.devCode as string,
    });
    expect(old).toMatchObject({ ok: false, error: 'already_used' });

    const current = await provider.verifyOtp({
      phone: E164,
      challengeId: second.challengeId as string,
      code: second.devCode as string,
    });
    expect(current.ok).toBe(true);
  });

  it('rejects a challenge bound to a different phone number', async () => {
    const { provider } = sandbox();
    const sent = await provider.sendOtp({ phone: PHONE });

    const mismatch = await provider.verifyOtp({
      phone: '9999999999',
      challengeId: sent.challengeId as string,
      code: sent.devCode as string,
    });
    expect(mismatch).toMatchObject({ ok: false, error: 'invalid_challenge' });
  });
});

describe('MSG91 adapter', () => {
  it('posts a six-digit OTP with the expected MSG91 payload and verifies locally', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ type: 'success', message: 'sent' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const adapter = new Msg91Adapter({
      authKey: 'msg91-auth-key-secret',
      templateId: 'otp-template-id',
      senderId: 'TURFLY',
      hashSecret: HASH_SECRET,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const sent = await adapter.sendOtp({ phone: '09876543210' });
    expect(sent.ok).toBe(true);
    expect(sent.devCode).toBeUndefined();

    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe('https://control.msg91.com/api/v5/otp');
    const headers = (init as RequestInit).headers as Record<string, string>;
    expect(headers.authkey).toBe('msg91-auth-key-secret');

    const body = JSON.parse(String((init as RequestInit).body)) as {
      template_id: string;
      mobile: string;
      otp: string;
      sender: string;
      otp_expiry: number;
    };
    expect(body.template_id).toBe('otp-template-id');
    expect(body.mobile).toBe('919876543210');
    expect(body.otp).toMatch(/^\d{6}$/);
    expect(body.sender).toBe('TURFLY');
    expect(body.otp_expiry).toBe(5);

    const verified = await adapter.verifyOtp({
      phone: E164,
      challengeId: sent.challengeId as string,
      code: body.otp,
    });
    expect(verified).toMatchObject({ ok: true, status: 'verified' });
  });

  it('fails safely and logs no PII when MSG91 returns an error body', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ type: 'error', message: 'invalid number 919876543210' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const logger = { warn: vi.fn() };
    const store = new InMemoryOtpChallengeStore();
    const adapter = new Msg91Adapter({
      authKey: 'msg91-auth-key-secret',
      templateId: 'otp-template-id',
      hashSecret: HASH_SECRET,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
      challenge: { store },
    });

    const sent = await adapter.sendOtp({ phone: PHONE });
    expect(sent).toMatchObject({ ok: false, error: 'provider_error' });
    expect(sent.challengeId).toBeUndefined();
    expect(await store.findLatestByPhone(E164)).toBeNull();

    const logged = JSON.stringify(logger.warn.mock.calls);
    expect(logged).toContain('delivery_failed');
    expect(logged).not.toContain(E164);
    expect(logged).not.toContain('9876543210');
    expect(logged).not.toContain('msg91-auth-key-secret');
  });

  it('returns NOT_CONFIGURED when adapter credentials are missing', async () => {
    const adapter = new Msg91Adapter({
      authKey: '',
      templateId: '',
      hashSecret: HASH_SECRET,
      fetchImpl: vi.fn() as unknown as typeof fetch,
    });

    expect(adapter.configured).toBe(false);
    expect(await adapter.sendOtp({ phone: E164 })).toMatchObject({
      ok: false,
      error: 'not_configured',
    });
  });
});
