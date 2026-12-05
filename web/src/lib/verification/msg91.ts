/**
 * MSG91 SMS OTP adapter.
 *
 * MSG91 is used strictly for delivery. The server generates a random six-digit
 * code, stores only an HMAC hash, and verifies it locally. Client-side/provider
 * success screens are never trusted. MSG91 errors are mapped to stable codes
 * and response bodies are discarded so recipient data is not logged.
 *
 * Production activation is blocked until credentials, DLT templates and a
 * durable challenge store are configured. See docs/ENV.md.
 */
import {
  OtpChallengeService,
  type OtpChallengeServiceOptions,
  type SafeOtpLogger,
} from './otp-challenge';
import type {
  PhoneAlternativeVerificationResult,
  PhoneOtpSendInput,
  PhoneOtpSendResult,
  PhoneOtpVerifyInput,
  PhoneOtpVerifyResult,
  PhoneVerificationProvider,
  PhoneVerificationStatusResult,
} from './phone';
import { normalizePhoneE164 } from './phone';

const MSG91_OTP_URL = 'https://control.msg91.com/api/v5/otp';
const DEFAULT_TIMEOUT_MS = 5_000;

export interface Msg91AdapterConfig {
  authKey: string;
  templateId: string;
  senderId?: string;
  hashSecret: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  challenge?: Partial<Omit<OtpChallengeServiceOptions, 'secret' | 'providerName'>>;
  logger?: SafeOtpLogger;
}

function clampTimeout(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_TIMEOUT_MS;
  return Math.max(250, Math.min(Math.floor(value as number), 15_000));
}

function mapStatus(status: number): string {
  if (status === 401 || status === 403) return 'provider_unauthorized';
  if (status === 429) return 'provider_rate_limited';
  if (status >= 500) return 'provider_unavailable';
  return `provider_status_${status}`;
}

export class Msg91Adapter implements PhoneVerificationProvider {
  readonly name = 'msg91';
  readonly configured: boolean;
  private readonly authKey: string;
  private readonly templateId: string;
  private readonly senderId?: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;
  private readonly challenges: OtpChallengeService;

  constructor(config: Msg91AdapterConfig) {
    this.authKey = config.authKey;
    this.templateId = config.templateId;
    this.senderId = config.senderId;
    this.configured = Boolean(config.authKey && config.templateId && config.hashSecret);
    this.timeoutMs = clampTimeout(config.timeoutMs);
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.baseUrl = (config.baseUrl ?? MSG91_OTP_URL).replace(/\/+$/, '');
    this.challenges = new OtpChallengeService({
      ...config.challenge,
      secret: config.hashSecret,
      providerName: this.name,
      logger: config.logger ?? config.challenge?.logger,
    });
  }

  private async deliverOtp(input: {
    phone: string;
    code: string;
    expiresInSeconds: number;
  }): Promise<{ ok: boolean; error?: 'provider_error' }> {
    if (!this.configured) return { ok: false, error: 'provider_error' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(this.baseUrl, {
        method: 'POST',
        headers: {
          authkey: this.authKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          template_id: this.templateId,
          mobile: input.phone.replace(/^\+/, ''),
          otp: input.code,
          otp_expiry: Math.max(1, Math.ceil(input.expiresInSeconds / 60)),
          ...(this.senderId ? { sender: this.senderId } : {}),
        }),
      });

      const bodyText = await response.text().catch(() => '');
      if (!response.ok) return { ok: false, error: 'provider_error' };

      // MSG91 can return HTTP 200 with `{ type: "error" }`; treat that as a
      // failure while discarding the body (it may echo the recipient).
      if (bodyText) {
        try {
          const parsed = JSON.parse(bodyText) as
            | { type?: string; status?: string }
            | null;
          if (parsed && (parsed.type === 'error' || parsed.status === 'error')) {
            return { ok: false, error: 'provider_error' };
          }
        } catch {
          // Non-JSON success bodies are accepted when the status is 2xx.
        }
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'provider_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  async sendOtp(input: PhoneOtpSendInput): Promise<PhoneOtpSendResult> {
    if (!this.configured) return { ok: false, error: 'not_configured' };
    return this.challenges.start(input, (delivery) =>
      this.deliverOtp({
        phone: delivery.phone,
        code: delivery.code,
        expiresInSeconds: delivery.expiresInSeconds,
      })
    );
  }

  async verifyOtp(input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
    if (!this.configured) return { ok: false, status: 'failed', error: 'not_configured' };
    return this.challenges.verify(input);
  }

  async startAlternativeVerification(input: {
    phone: string;
  }): Promise<PhoneAlternativeVerificationResult> {
    if (!normalizePhoneE164(input.phone)) {
      return { ok: false, provider: 'truecaller', error: 'invalid_phone' };
    }
    return { ok: false, provider: 'truecaller', error: 'not_configured' };
  }

  async checkVerificationStatus(input: {
    challengeId: string;
  }): Promise<PhoneVerificationStatusResult> {
    if (!this.configured) return { status: 'not_found' };
    return this.challenges.status(input.challengeId);
  }
}

/** Exported for tests and diagnostics; not used in responses. */
export function mapMsg91Status(status: number): string {
  return mapStatus(status);
}
