/**
 * Development-only phone verification sandbox.
 *
 * It uses the same hashed challenge lifecycle as production, but no SMS is
 * sent. `devCode` is returned to the explicit development caller and marked
 * `developmentOnly`; it is never logged. Construction throws in production so a
 * fake verification path cannot be enabled accidentally.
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

export interface DevSandboxConfig {
  hashSecret: string;
  nodeEnv?: string;
  challenge?: Partial<Omit<OtpChallengeServiceOptions, 'secret' | 'providerName'>>;
  logger?: SafeOtpLogger;
}

export class DevSandboxPhoneVerificationProvider implements PhoneVerificationProvider {
  readonly name = 'sandbox';
  readonly configured: boolean;
  private readonly challenges: OtpChallengeService;

  constructor(config: DevSandboxConfig) {
    const nodeEnv = config.nodeEnv ?? process.env.NODE_ENV;
    if (nodeEnv === 'production') {
      throw new Error('The phone verification sandbox is not available in production.');
    }
    if (!config.hashSecret) {
      throw new Error('The phone verification sandbox requires a hash secret.');
    }

    this.configured = true;
    this.challenges = new OtpChallengeService({
      ...config.challenge,
      secret: config.hashSecret,
      providerName: this.name,
      logger: config.logger ?? config.challenge?.logger,
    });
  }

  async sendOtp(input: PhoneOtpSendInput): Promise<PhoneOtpSendResult> {
    return this.challenges.start(input, async (delivery) => ({
      ok: true,
      devCode: delivery.code,
    }));
  }

  async verifyOtp(input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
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
    return this.challenges.status(input.challengeId);
  }
}
