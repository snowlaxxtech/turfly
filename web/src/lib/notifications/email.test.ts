import { describe, expect, it, vi } from 'vitest';
import {
  createEmailService,
  escapeHtml,
  renderEmailHtml,
  validateEmailConfig,
  type EmailConfigEnv,
} from './email';

const FROM = 'Turfly <hello@turfly.test>';
const RECIPIENT = 'player@example.test';
const RESEND_KEY = 'resend-secret-key-xyz';
const BREVO_KEY = 'brevo-secret-key-xyz';

function env(overrides: EmailConfigEnv = {}): EmailConfigEnv {
  return {
    EMAIL_FROM: FROM,
    RESEND_API_KEY: RESEND_KEY,
    BREVO_API_KEY: BREVO_KEY,
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('email configuration', () => {
  it('fails safe when credentials are absent', async () => {
    const config = validateEmailConfig({});

    expect(config.configured).toBe(false);
    expect(config.primary).toBe('resend');
    expect(config.fallback).toBe('brevo');
    expect(config.issues).toContain('missing_email_from');
    expect(config.issues).toContain('missing_provider_credentials');

    const fetchImpl = vi.fn();
    const result = await createEmailService({
      env: {},
      fetchImpl: fetchImpl as unknown as typeof fetch,
    }).send({ to: RECIPIENT, subject: 'Hi', text: 'Body' });

    expect(result).toMatchObject({
      configured: false,
      sent: false,
      error: 'not_configured',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('ignores invalid provider names and duplicate fallbacks', () => {
    const invalid = validateEmailConfig(
      env({ EMAIL_PROVIDER_PRIMARY: 'mailgun', EMAIL_PROVIDER_FALLBACK: 'resend' })
    );
    expect(invalid.issues).toContain('invalid_primary_provider');
    expect(invalid.primary).toBeNull();
    expect(invalid.fallback).toBe('resend');

    const duplicate = validateEmailConfig(
      env({ EMAIL_PROVIDER_PRIMARY: 'resend', EMAIL_PROVIDER_FALLBACK: 'resend' })
    );
    expect(duplicate.issues).toContain('duplicate_fallback_provider');
    expect(duplicate.fallback).toBeNull();
  });

  it('keeps the legacy EMAIL_PROVIDER switch compatible', () => {
    expect(validateEmailConfig(env({ EMAIL_PROVIDER: 'brevo' })).primary).toBe('brevo');

    const disabled = validateEmailConfig(
      env({ EMAIL_PROVIDER: 'none', EMAIL_PROVIDER_FALLBACK: 'brevo' })
    );
    expect(disabled.configured).toBe(false);
    expect(disabled.primary).toBeNull();
    expect(disabled.fallback).toBeNull();
  });
});

describe('email delivery', () => {
  it('falls back to Brevo and logs a sanitized reason when Resend fails', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, { message: 'unavailable' }))
      .mockResolvedValueOnce(jsonResponse(201, { messageId: 'brevo-1' }));
    const logger = { warn: vi.fn() };

    const service = createEmailService({
      env: env(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
      timeoutMs: 1_000,
    });

    const result = await service.send({
      to: RECIPIENT,
      subject: 'Booking confirmed',
      text: 'Your booking is confirmed.',
      idempotencyKey: 'event-booking-123',
    });

    expect(result.sent).toBe(true);
    expect(result.provider).toBe('brevo');
    expect(result.failoverReason).toBe('provider_unavailable');
    expect(result.attempts?.map((attempt) => attempt.provider)).toEqual(['resend', 'brevo']);

    const resendCall = fetchImpl.mock.calls[0];
    const resendInit = resendCall[1] as RequestInit;
    expect((resendInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      'event-booking-123'
    );

    const brevoCall = fetchImpl.mock.calls[1];
    const brevoInit = brevoCall[1] as RequestInit;
    const brevoBody = JSON.parse(String(brevoInit.body)) as {
      sender: { email: string; name?: string };
      headers: Record<string, string>;
    };
    expect(brevoBody.sender).toEqual({ email: 'hello@turfly.test', name: 'Turfly' });
    expect(brevoBody.headers['X-Idempotency-Key']).toBe('event-booking-123');

    const logged = JSON.stringify(logger.warn.mock.calls);
    expect(logged).toContain('provider_unavailable');
    expect(logged).not.toContain(RECIPIENT);
    expect(logged).not.toContain('Booking confirmed');
    expect(logged).not.toContain(RESEND_KEY);
    expect(logged).not.toContain(BREVO_KEY);
  });

  it('does not call the fallback when the primary succeeds', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(200));
    const service = createEmailService({
      env: env(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { warn: vi.fn() },
    });

    const result = await service.send({ to: RECIPIENT, subject: 'Hi', text: 'Body' });

    expect(result.sent).toBe(true);
    expect(result.provider).toBe('resend');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('uses Brevo directly when only the fallback credential is configured', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(201));
    const logger = { warn: vi.fn() };
    const service = createEmailService({
      env: env({ RESEND_API_KEY: '' }),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
    });

    const result = await service.send({ to: RECIPIENT, subject: 'Hi', text: 'Body' });

    expect(result.sent).toBe(true);
    expect(result.provider).toBe('brevo');
    expect(result.failoverReason).toBe('primary_not_configured');
    expect(logger.warn).toHaveBeenCalledWith(
      '[email] provider_skipped',
      expect.objectContaining({ provider: 'resend', reason: 'not_configured' })
    );
  });

  it('returns a timeout code without leaking the recipient', async () => {
    const fetchImpl = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          });
        })
    );
    const logger = { warn: vi.fn() };
    const service = createEmailService({
      env: env({ BREVO_API_KEY: '' }),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger,
      timeoutMs: 5,
    });

    const result = await service.send({ to: RECIPIENT, subject: 'Hi', text: 'Body' });

    expect(result.sent).toBe(false);
    expect(result.error).toBe('provider_timeout');
    expect(result.attempts?.[0].error).toBe('provider_timeout');
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain(RECIPIENT);
  });

  it('rejects header injection and empty bodies before calling a provider', async () => {
    const fetchImpl = vi.fn();
    const service = createEmailService({
      env: env(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { warn: vi.fn() },
    });

    const newlineSubject = await service.send({
      to: RECIPIENT,
      subject: 'Hello\r\nBcc: attacker@example.test',
      text: 'Body',
    });
    expect(newlineSubject.sent).toBe(false);
    expect(newlineSubject.error).toBe('invalid_subject');

    const emptyBody = await service.send({ to: RECIPIENT, subject: 'Hi', text: '   ' });
    expect(emptyBody.sent).toBe(false);
    expect(emptyBody.error).toBe('invalid_body');

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('generates an escaped HTML body when the caller supplies plain text', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(200));
    const service = createEmailService({
      env: env({ BREVO_API_KEY: '' }),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      logger: { warn: vi.fn() },
    });

    await service.send({
      to: RECIPIENT,
      subject: 'Hi',
      text: '<script>alert(1)</script>\nNext line',
    });

    const init = fetchImpl.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(init.body)) as { html: string; text: string };
    expect(body.text).toContain('<script>');
    expect(body.html).not.toContain('<script>');
    expect(body.html).toContain('&lt;script&gt;');
  });
});

describe('email template helpers', () => {
  it('escapes untrusted HTML and preserves line breaks', () => {
    expect(escapeHtml('<a href="x">&\'</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;'
    );
    expect(renderEmailHtml('one\ntwo')).toContain('one<br />two');
  });
});
