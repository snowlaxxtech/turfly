/**
 * Provider adapters for transactional email.
 *
 * Both adapters use `fetch` (no SDK dependency), enforce a hard timeout, drain
 * provider bodies so they are never logged, and return stable machine-readable
 * error codes only. Access tokens and message content stay out of logs.
 */
import { parseEmailAddress, type EmailProviderName } from './email-config';

export interface EmailSendInput {
  from: string;
  replyTo?: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey: string;
}

export interface EmailProviderResult {
  ok: boolean;
  provider: EmailProviderName;
  status?: number;
  /** Stable machine-readable code. Never contains a provider body or PII. */
  error?: string;
}

export interface EmailProvider {
  readonly name: EmailProviderName;
  readonly configured: boolean;
  send(input: EmailSendInput): Promise<EmailProviderResult>;
}

export interface EmailAdapterOptions {
  apiKey: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 5_000;

function clampTimeout(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_TIMEOUT_MS;
  return Math.max(250, Math.min(Math.floor(value as number), 15_000));
}

function statusError(status: number): string {
  if (status === 401 || status === 403) return 'provider_unauthorized';
  if (status === 429) return 'provider_rate_limited';
  if (status >= 500) return 'provider_unavailable';
  return `provider_status_${status}`;
}

interface PostResult {
  response?: Response;
  error?: string;
}

async function postJson(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<PostResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal });
    // Drain the body for connection reuse. Provider bodies may echo the
    // recipient; they are deliberately discarded and never logged.
    await response.text().catch(() => '');
    return { response };
  } catch {
    return {
      error: controller.signal.aborted ? 'provider_timeout' : 'provider_unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = 'resend' as const;
  readonly configured: boolean;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: EmailAdapterOptions) {
    this.apiKey = options.apiKey;
    this.configured = Boolean(options.apiKey);
    this.timeoutMs = clampTimeout(options.timeoutMs);
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async send(input: EmailSendInput): Promise<EmailProviderResult> {
    if (!this.configured) {
      return { ok: false, provider: this.name, error: 'not_configured' };
    }

    const { response, error } = await postJson(
      this.fetchImpl,
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': input.idempotencyKey,
        },
        body: JSON.stringify({
          from: input.from,
          ...(input.replyTo ? { reply_to: input.replyTo } : {}),
          to: [input.to],
          subject: input.subject,
          text: input.text,
          ...(input.html ? { html: input.html } : {}),
        }),
      },
      this.timeoutMs
    );

    if (!response) return { ok: false, provider: this.name, error };
    if (response.ok) {
      return { ok: true, provider: this.name, status: response.status };
    }
    return {
      ok: false,
      provider: this.name,
      status: response.status,
      error: statusError(response.status),
    };
  }
}

export class BrevoEmailProvider implements EmailProvider {
  readonly name = 'brevo' as const;
  readonly configured: boolean;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: EmailAdapterOptions) {
    this.apiKey = options.apiKey;
    this.configured = Boolean(options.apiKey);
    this.timeoutMs = clampTimeout(options.timeoutMs);
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async send(input: EmailSendInput): Promise<EmailProviderResult> {
    if (!this.configured) {
      return { ok: false, provider: this.name, error: 'not_configured' };
    }

    const sender = parseEmailAddress(input.from);
    if (!sender) {
      return { ok: false, provider: this.name, error: 'invalid_from' };
    }

    const { response, error } = await postJson(
      this.fetchImpl,
      'https://api.brevo.com/v3/smtp/email',
      {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            email: sender.email,
            ...(sender.name ? { name: sender.name } : {}),
          },
          ...(input.replyTo ? { replyTo: { email: input.replyTo } } : {}),
          to: [{ email: input.to }],
          subject: input.subject,
          textContent: input.text,
          ...(input.html ? { htmlContent: input.html } : {}),
          // Brevo has no first-class idempotency header; carry the key as a
          // custom message header for audit/reconciliation. Resend uses its
          // native Idempotency-Key header above.
          headers: { 'X-Idempotency-Key': input.idempotencyKey },
        }),
      },
      this.timeoutMs
    );

    if (!response) return { ok: false, provider: this.name, error };
    if (response.ok) {
      return { ok: true, provider: this.name, status: response.status };
    }
    return {
      ok: false,
      provider: this.name,
      status: response.status,
      error: statusError(response.status),
    };
  }
}
