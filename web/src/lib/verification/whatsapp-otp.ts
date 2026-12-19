import { sendWhatsAppUtilityTemplate } from '@/lib/notifications/whatsapp-cloud';
import {
  OtpChallengeService,
  type OtpChallengeServiceOptions,
  type OtpDeliveryInput,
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

export interface WhatsAppOtpProviderOptions {
  hashSecret: string;
  templateName?: string;
  languageCode?: 'en' | 'en_US' | 'hi' | 'mr';
  challenge?: Omit<OtpChallengeServiceOptions, 'secret' | 'providerName'>;
}

/**
 * Meta WhatsApp Cloud API OTP provider.
 * Sends a 6-digit verification code via an approved Meta WhatsApp authentication
 * or utility template instead of paid DLT SMS.
 */
export class WhatsAppOtpProvider implements PhoneVerificationProvider {
  readonly name = 'whatsapp';
  readonly configured = true;
  private readonly service: OtpChallengeService;
  private readonly templateName: string;
  private readonly languageCode: 'en' | 'en_US' | 'hi' | 'mr';

  constructor(options: WhatsAppOtpProviderOptions) {
    this.templateName =
      options.templateName ||
      process.env.META_WHATSAPP_OTP_TEMPLATE?.trim() ||
      'bookturfly_otp_code';
    this.languageCode = options.languageCode || 'en';
    this.service = new OtpChallengeService({
      secret: options.hashSecret,
      providerName: this.name,
      ...options.challenge,
    });
  }

  async sendOtp(input: PhoneOtpSendInput): Promise<PhoneOtpSendResult> {
    return this.service.start(input, async (delivery: OtpDeliveryInput) => {
      const res = await sendWhatsAppUtilityTemplate({
        toPhone: delivery.phone,
        templateName: this.templateName,
        languageCode: this.languageCode,
        bodyParams: [delivery.code],
        buttonUrlParam: delivery.code,
      });
      if (!res.delivered) {
        return {
          ok: false,
          error: res.status === 'credentials_required' ? 'not_configured' : 'provider_error',
        };
      }
      return { ok: true };
    });
  }

  async verifyOtp(input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult> {
    return this.service.verify(input);
  }

  async startAlternativeVerification(): Promise<PhoneAlternativeVerificationResult> {
    return { ok: false, provider: 'truecaller', error: 'not_configured' };
  }

  async checkVerificationStatus(input: {
    challengeId: string;
  }): Promise<PhoneVerificationStatusResult> {
    return this.service.status(input.challengeId);
  }
}
