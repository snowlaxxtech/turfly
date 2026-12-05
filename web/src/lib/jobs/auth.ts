import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Worker authentication is deliberately separate from user sessions. Only a
 * server-held WORKER_SECRET or CRON_SECRET can execute jobs. Missing secrets
 * are reported as not_configured so the route can fail closed with a reason.
 */
export const WORKER_SECRET_ENV_NAMES = ['WORKER_SECRET', 'CRON_SECRET'] as const;

export type WorkerAuthReason =
  | 'ok'
  | 'not_configured'
  | 'missing_credentials'
  | 'invalid_credentials';

export interface WorkerAuthResult {
  ok: boolean;
  reason: WorkerAuthReason;
}

type EnvSource = Record<string, string | undefined>;

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function secretMatches(candidate: string, secret: string): boolean {
  return timingSafeEqual(digest(candidate), digest(secret));
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

export function configuredWorkerSecrets(env: EnvSource = process.env): string[] {
  return WORKER_SECRET_ENV_NAMES.map((name) => env[name]?.trim() || '').filter(Boolean);
}

export function verifyWorkerRequest(
  headers: Pick<Headers, 'get'>,
  env: EnvSource = process.env
): WorkerAuthResult {
  const secrets = configuredWorkerSecrets(env);
  if (secrets.length === 0) return { ok: false, reason: 'not_configured' };

  const candidates = [
    bearerToken(headers.get('authorization')),
    headers.get('x-worker-secret')?.trim() || null,
  ].filter((value): value is string => Boolean(value));

  if (candidates.length === 0) return { ok: false, reason: 'missing_credentials' };

  for (const candidate of candidates) {
    for (const secret of secrets) {
      if (secretMatches(candidate, secret)) return { ok: true, reason: 'ok' };
    }
  }

  return { ok: false, reason: 'invalid_credentials' };
}
