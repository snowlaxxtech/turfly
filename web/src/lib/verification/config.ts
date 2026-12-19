/**
 * SMS/OTP provider configuration validation.
 *
 * Owner decision: MSG91 is the production SMS OTP provider. A sandbox provider
 * exists for local development only and is refused in production. Missing
 * credentials produce a NOT_CONFIGURED boundary; nothing is simulated.
 *
 * Environment variables are documented in docs/ENV.md and expected in
 * docs/integrations/SMS_PROVIDER_SETUP.md.
 */

export type SmsProviderName = 'whatsapp' | 'msg91' | 'sandbox' | 'none';

export interface VerificationConfigEnv {
  SMS_PROVIDER?: string;
  META_WHATSAPP_ACCESS_TOKEN?: string;
  META_WHATSAPP_PHONE_NUMBER_ID?: string;
  META_WHATSAPP_OTP_TEMPLATE?: string;
  MSG91_AUTH_KEY?: string;
  MSG91_SENDER_ID?: string;
  MSG91_OTP_TEMPLATE_ID?: string;
  MSG91_DLT_TE_ID?: string;
  OTP_HASH_SECRET?: string;
  NODE_ENV?: string;
}

export interface Msg91ConfigSummary {
  authKey: string | null;
  senderId: string | null;
  templateId: string | null;
  dltTeId: string | null;
}

export interface VerificationConfig {
  provider: SmsProviderName;
  configured: boolean;
  sandboxAllowed: boolean;
  hashSecret: string | null;
  msg91: Msg91ConfigSummary;
  /** Stable machine-readable problems. Never contains credential values. */
  issues: string[];
}

const MIN_HASH_SECRET_LENGTH = 32;
const DISABLED_VALUES = new Set(['none', 'off', 'disabled']);

function clean(value: string | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export function validateVerificationConfig(
  env: VerificationConfigEnv = process.env as VerificationConfigEnv
): VerificationConfig {
  const issues: string[] = [];
  const nodeEnv = env.NODE_ENV ?? process.env.NODE_ENV;
  const sandboxAllowed = nodeEnv !== 'production';

  const authKey = clean(env.MSG91_AUTH_KEY);
  const senderId = clean(env.MSG91_SENDER_ID);
  const templateId = clean(env.MSG91_OTP_TEMPLATE_ID);
  const dltTeId = clean(env.MSG91_DLT_TE_ID);
  const hashSecret = clean(env.OTP_HASH_SECRET);

  const waAccessToken = clean(env.META_WHATSAPP_ACCESS_TOKEN);
  const waPhoneNumberId = clean(env.META_WHATSAPP_PHONE_NUMBER_ID);
  const waReady = Boolean(waAccessToken && waPhoneNumberId);

  const rawProvider = clean(env.SMS_PROVIDER);
  const providerRaw = (rawProvider ?? (waReady ? 'whatsapp' : 'msg91')).toLowerCase();
  let provider: SmsProviderName;

  if (DISABLED_VALUES.has(providerRaw)) {
    provider = 'none';
    issues.push('sms_provider_disabled');
  } else if (providerRaw === 'whatsapp') {
    provider = 'whatsapp';
  } else if (providerRaw === 'sandbox') {
    if (!sandboxAllowed) {
      provider = 'none';
      issues.push('sandbox_disabled_in_production');
    } else {
      provider = 'sandbox';
    }
  } else if (providerRaw === 'msg91') {
    provider = 'msg91';
  } else {
    provider = 'none';
    issues.push('unsupported_sms_provider');
  }

  if (provider === 'whatsapp') {
    if (!waAccessToken) issues.push('missing_meta_whatsapp_access_token');
    if (!waPhoneNumberId) issues.push('missing_meta_whatsapp_phone_number_id');
  }

  if (provider === 'msg91') {
    if (!authKey) issues.push('missing_msg91_auth_key');
    if (!templateId) issues.push('missing_msg91_otp_template_id');
    if (!senderId) issues.push('missing_msg91_sender_id');
    if (!dltTeId) issues.push('missing_msg91_dlt_te_id');
  }

  if (!hashSecret) {
    issues.push('missing_otp_hash_secret');
  } else if (hashSecret.length < MIN_HASH_SECRET_LENGTH) {
    issues.push('weak_otp_hash_secret');
  }

  const hashReady =
    Boolean(hashSecret) && (hashSecret as string).length >= MIN_HASH_SECRET_LENGTH;
  const msg91Ready = Boolean(authKey && templateId);

  const configured =
    provider === 'sandbox'
      ? sandboxAllowed && hashReady
      : provider === 'whatsapp'
        ? waReady && hashReady
        : provider === 'msg91'
          ? msg91Ready && hashReady
          : false;

  return {
    provider,
    configured,
    sandboxAllowed,
    hashSecret,
    msg91: { authKey, senderId, templateId, dltTeId },
    issues,
  };
}
