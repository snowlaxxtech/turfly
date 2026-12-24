/**
 * Transactional email boundary with Resend primary and Brevo failover.
 *
 * Owner decision: Resend is attempted first; Brevo is used only when Resend is
 * missing or fails. Delivery remains credential-gated. When nothing is
 * configured callers receive `{ configured: false, sent: false }` and must
 * surface a copyable link or NOT_CONFIGURED state instead of claiming an email
 * was sent. See docs/ENV.md.
 *
 * Server-only: never import this module from a client component.
 */
import { randomUUID } from 'crypto';
import {
  validateEmailConfig,
  type EmailConfig,
  type EmailConfigEnv,
  type EmailProviderName,
} from './email-config';
import {
  BrevoEmailProvider,
  ResendEmailProvider,
  type EmailProvider,
  type EmailProviderResult,
} from './email-providers';

export type {
  EmailConfig,
  EmailConfigEnv,
  EmailProviderName,
  ParsedEmailAddress,
} from './email-config';
export { parseEmailAddress, validateEmailConfig } from './email-config';
export {
  BrevoEmailProvider,
  BrevoEmailProvider as BrevoAdapter,
  ResendEmailProvider,
  ResendEmailProvider as ResendAdapter,
  type EmailProvider,
  type EmailProviderResult,
  type EmailSendInput,
} from './email-providers';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Optional per-message sender override (e.g. founder@bookturfly.in for claim invites). */
  from?: string;
  /** Optional Reply-To email address. */
  replyTo?: string;
  /** Optional stable key. Generated when absent; never logged. */
  idempotencyKey?: string;
}

export interface EmailAttempt {
  provider: string;
  sent: boolean;
  status?: number;
  error?: string;
}

export interface EmailResult {
  configured: boolean;
  sent: boolean;
  provider?: string;
  error?: string;
  idempotencyKey?: string;
  attempts?: EmailAttempt[];
  /** Reason the primary provider was skipped or failed before fallback. */
  failoverReason?: string;
}

export interface EmailLogger {
  warn: (event: string, fields?: Record<string, unknown>) => void;
}

export interface EmailServiceOptions {
  env?: EmailConfigEnv;
  fetchImpl?: typeof fetch;
  logger?: EmailLogger;
  timeoutMs?: number;
}

const defaultLogger: EmailLogger = {
  warn: (event, fields) => console.warn(event, fields),
};

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function cleanIdempotencyKey(value: string | undefined): string {
  const candidate = (value ?? '').trim();
  return IDEMPOTENCY_PATTERN.test(candidate) ? candidate : randomUUID();
}

function validRecipient(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

function headerSafe(value: string, max: number): boolean {
  return value.length > 0 && value.length <= max && !/[\r\n]/.test(value);
}

function validateMessage(message: EmailMessage): string | null {
  if (!message || typeof message !== 'object') return 'invalid_message';
  if (typeof message.to !== 'string' || !validRecipient(message.to.trim())) {
    return 'invalid_recipient';
  }
  if (typeof message.subject !== 'string' || !headerSafe(message.subject, 300)) {
    return 'invalid_subject';
  }
  if (typeof message.text !== 'string' || !message.text.trim()) {
    return 'invalid_body';
  }
  if (message.html !== undefined && typeof message.html !== 'string') {
    return 'invalid_html';
  }
  if (message.from !== undefined && (typeof message.from !== 'string' || !headerSafe(message.from.trim(), 254))) {
    return 'invalid_from';
  }
  if (message.replyTo !== undefined && (typeof message.replyTo !== 'string' || !validRecipient(message.replyTo.trim()))) {
    return 'invalid_reply_to';
  }
  return null;
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape untrusted values before interpolating them into an HTML email. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

/**
 * Safe default HTML body. Callers that pass their own `html` are responsible
 * for escaping interpolated values (use `escapeHtml`).
 */
export function renderEmailHtml(text: string): string {
  const safe = escapeHtml(text).replace(/\r?\n/g, '<br />');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937">${safe}</div>`;
}

export class EmailService {
  readonly config: EmailConfig;
  private readonly providers = new Map<EmailProviderName, EmailProvider>();
  private readonly logger: EmailLogger;

  constructor(options: EmailServiceOptions = {}) {
    const env = options.env ?? (process.env as EmailConfigEnv);
    this.config = validateEmailConfig(env);
    this.logger = options.logger ?? defaultLogger;

    if (this.config.credentials.resend) {
      this.providers.set(
        'resend',
        new ResendEmailProvider({
          apiKey: (env.RESEND_API_KEY ?? '').trim(),
          timeoutMs: options.timeoutMs,
          fetchImpl: options.fetchImpl,
        })
      );
    }
    if (this.config.credentials.brevo) {
      this.providers.set(
        'brevo',
        new BrevoEmailProvider({
          apiKey: (env.BREVO_API_KEY ?? '').trim(),
          timeoutMs: options.timeoutMs,
          fetchImpl: options.fetchImpl,
        })
      );
    }
  }

  isConfigured(): boolean {
    return this.config.configured;
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    const idempotencyKey = cleanIdempotencyKey(message?.idempotencyKey);

    if (!this.config.configured || !this.config.from) {
      return {
        configured: false,
        sent: false,
        provider: this.config.primary ?? this.config.fallback ?? 'none',
        error: 'not_configured',
        idempotencyKey,
        attempts: [],
      };
    }

    const messageError = validateMessage(message);
    if (messageError) {
      return {
        configured: true,
        sent: false,
        provider: this.config.primary ?? this.config.fallback ?? 'none',
        error: messageError,
        idempotencyKey,
        attempts: [],
      };
    }

    const order = [this.config.primary, this.config.fallback].filter(
      (name, index, names): name is EmailProviderName =>
        Boolean(name) && names.indexOf(name) === index
    );

    const attempts: EmailAttempt[] = [];
    let failoverReason: string | undefined;
    let lastProvider: EmailProviderName | undefined;
    let lastError: string | undefined;

    for (let index = 0; index < order.length; index += 1) {
      const name = order[index];
      const provider = this.providers.get(name);
      const next = order[index + 1];

      if (!provider) {
        failoverReason ??= 'primary_not_configured';
        this.logger.warn('[email] provider_skipped', {
          provider: name,
          reason: 'not_configured',
          fallback_to: next,
        });
        continue;
      }

      lastProvider = name;
      const resolvedFrom = message.from?.trim() || this.config.from;
      const result: EmailProviderResult = await provider.send({
        from: resolvedFrom,
        ...(message.replyTo ? { replyTo: message.replyTo.trim() } : {}),
        to: message.to.trim(),
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : { html: renderEmailHtml(message.text) }),
        idempotencyKey,
      });

      attempts.push({
        provider: name,
        sent: result.ok,
        ...(result.status !== undefined ? { status: result.status } : {}),
        ...(result.error ? { error: result.error } : {}),
      });

      if (result.ok) {
        return {
          configured: true,
          sent: true,
          provider: name,
          idempotencyKey,
          attempts,
          ...(failoverReason ? { failoverReason } : {}),
        };
      }

      lastError = result.error ?? 'provider_error';
      this.logger.warn('[email] provider_failed', {
        provider: name,
        error: lastError,
        status: result.status,
        fallback_to: next,
      });
      failoverReason ??= lastError;
    }

    return {
      configured: true,
      sent: false,
      ...(lastProvider ? { provider: lastProvider } : {}),
      error: lastError ?? 'provider_failed',
      idempotencyKey,
      attempts,
      ...(failoverReason ? { failoverReason } : {}),
    };
  }
}

export function createEmailService(options: EmailServiceOptions = {}): EmailService {
  return new EmailService(options);
}

/** Backwards-compatible entry point used by existing server actions. */
export async function sendTransactionalEmail(msg: EmailMessage): Promise<EmailResult> {
  return new EmailService().send(msg);
}

/** True only when a sender and at least one provider credential are present. */
export function emailConfigured(): boolean {
  return validateEmailConfig(process.env as EmailConfigEnv).configured;
}
