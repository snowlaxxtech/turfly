/**
 * Phone verification factory.
 *
 * Returns MSG91 when fully configured, an explicit development sandbox outside
 * production, or a NOT_CONFIGURED provider that fails safely. Production is
 * blocked until credentials, DLT templates, a durable challenge store and a
 * distributed rate limiter exist; no fake success path is registered here.
 */
import {
  validateVerificationConfig,
  type VerificationConfig,
  type VerificationConfigEnv,
} from './config';
import { Msg91Adapter } from './msg91';
import { WhatsAppOtpProvider } from './whatsapp-otp';
import type { SafeOtpLogger, OtpChallengeStore } from './otp-challenge';
import {
  DevSandboxPhoneVerificationProvider,
  type DevSandboxConfig,
} from './sandbox';
import type {
  PhoneAlternativeVerificationResult,
  PhoneOtpSendInput,
  PhoneOtpSendResult,
  PhoneOtpVerifyInput,
  PhoneOtpVerifyResult,
  PhoneVerificationProvider,
  PhoneVerificationStatusResult,
} from './phone';

export * from './config';
export * from './msg91';
export * from './otp-challenge';
export * from './phone';
export * from './sandbox';
export * from './truecaller';
export * from './whatsapp-otp';

export class NotConfiguredPhoneVerificationProvider implements PhoneVerificationProvider {
  readonly name = 'none';
  readonly configured = false;

  constructor(readonly issues: string[] = ['not_configured']) {}

  async sendOtp(_input: PhoneOtpSendInput): Promise<PhoneOtpSendResult> {
    return { ok: false, error: 'not_configured' };
  }

  async verifyOtp(_input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
    return { ok: false, status: 'failed', error: 'not_configured' };
  }

  async startAlternativeVerification(_input: {
    phone: string;
  }): Promise<PhoneAlternativeVerificationResult> {
    return { ok: false, provider: 'truecaller', error: 'not_configured' };
  }

  async checkVerificationStatus(_input: {
    challengeId: string;
  }): Promise<PhoneVerificationStatusResult> {
    return { status: 'not_found' };
  }
}

export interface PhoneVerificationFactoryDeps {
  fetchImpl?: typeof fetch;
  logger?: SafeOtpLogger;
  store?: OtpChallengeStore;
  now?: () => number;
  timeoutMs?: number;
  sandbox?: Partial<Omit<DevSandboxConfig, 'hashSecret' | 'nodeEnv'>>;
}

export function createPhoneVerificationProvider(
  env: VerificationConfigEnv = process.env as VerificationConfigEnv,
  deps: PhoneVerificationFactoryDeps = {}
): PhoneVerificationProvider {
  const config: VerificationConfig = validateVerificationConfig(env);
  const nodeEnv = env.NODE_ENV ?? process.env.NODE_ENV;

  if (!config.configured || config.provider === 'none' || !config.hashSecret) {
    return new NotConfiguredPhoneVerificationProvider(config.issues);
  }

  if (config.provider === 'sandbox') {
    return new DevSandboxPhoneVerificationProvider({
      ...deps.sandbox,
      hashSecret: config.hashSecret,
      nodeEnv,
      logger: deps.logger ?? deps.sandbox?.logger,
      challenge: {
        ...deps.sandbox?.challenge,
        store: deps.store ?? deps.sandbox?.challenge?.store,
        now: deps.now ?? deps.sandbox?.challenge?.now,
      },
    });
  }

  if (config.provider === 'whatsapp') {
    return new WhatsAppOtpProvider({
      hashSecret: config.hashSecret,
      templateName: env.META_WHATSAPP_OTP_TEMPLATE,
      challenge: {
        store: deps.store,
        now: deps.now,
        logger: deps.logger,
      },
    });
  }

  return new Msg91Adapter({
    authKey: config.msg91.authKey as string,
    templateId: config.msg91.templateId as string,
    ...(config.msg91.senderId ? { senderId: config.msg91.senderId } : {}),
    hashSecret: config.hashSecret,
    timeoutMs: deps.timeoutMs,
    fetchImpl: deps.fetchImpl,
    logger: deps.logger,
    challenge: {
      store: deps.store,
      now: deps.now,
    },
  });
}
