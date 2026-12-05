import { describe, expect, it } from 'vitest';
import { configuredWorkerSecrets, verifyWorkerRequest } from './auth';

function headers(values: Record<string, string> = {}): Headers {
  return new Headers(values);
}

describe('verifyWorkerRequest', () => {
  it('fails closed when neither secret is configured', () => {
    expect(verifyWorkerRequest(headers({ authorization: 'Bearer anything' }), {})).toEqual({
      ok: false,
      reason: 'not_configured',
    });
    expect(configuredWorkerSecrets({ WORKER_SECRET: '   ', CRON_SECRET: '' })).toEqual([]);
  });

  it('requires a credential when a secret is configured', () => {
    expect(
      verifyWorkerRequest(headers(), { WORKER_SECRET: 'worker-secret-value' })
    ).toEqual({ ok: false, reason: 'missing_credentials' });
  });

  it('rejects an incorrect bearer token or worker header', () => {
    const env = { WORKER_SECRET: 'worker-secret-value' };
    expect(
      verifyWorkerRequest(headers({ authorization: 'Bearer wrong-secret' }), env)
    ).toEqual({ ok: false, reason: 'invalid_credentials' });
    expect(verifyWorkerRequest(headers({ 'x-worker-secret': 'wrong-secret' }), env)).toEqual({
      ok: false,
      reason: 'invalid_credentials',
    });
  });

  it('accepts WORKER_SECRET as a bearer token', () => {
    expect(
      verifyWorkerRequest(headers({ authorization: 'Bearer worker-secret-value' }), {
        WORKER_SECRET: 'worker-secret-value',
      })
    ).toEqual({ ok: true, reason: 'ok' });
  });

  it('accepts CRON_SECRET through either supported header', () => {
    const env = { CRON_SECRET: 'cron-secret-value' };
    expect(
      verifyWorkerRequest(headers({ authorization: 'Bearer cron-secret-value' }), env)
    ).toEqual({ ok: true, reason: 'ok' });
    expect(verifyWorkerRequest(headers({ 'x-worker-secret': 'cron-secret-value' }), env)).toEqual({
      ok: true,
      reason: 'ok',
    });
  });

  it('does not treat a non-bearer authorization value as a valid token', () => {
    const result = verifyWorkerRequest(
      headers({ authorization: 'Basic worker-secret-value' }),
      { WORKER_SECRET: 'worker-secret-value' }
    );
    expect(result).toEqual({ ok: false, reason: 'missing_credentials' });
  });
});
