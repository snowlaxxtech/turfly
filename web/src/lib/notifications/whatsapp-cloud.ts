/**
 * Direct Meta WhatsApp Cloud API utility template client (v21.0).
 *
 * Architectural rules:
 * - Connects directly to graph.facebook.com (zero third-party BSP SaaS markup).
 * - Utility messages ONLY (transactional booking confirmation, 2-hr reminder,
 *   rain reschedule credit, and owner nightly EOD digest). Never used for marketing blasts.
 * - Credentials-gated: requires META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_PHONE_NUMBER_ID.
 *   When absent, returns `{ delivered: false, status: 'credentials_required' }` safely so
 *   callers can fall back to email / in-app outbox without failing the booking flow.
 */

export type WhatsAppUtilityTemplateName =
  | 'bookturfly_booking_confirmed'
  | 'bookturfly_match_reminder_2h'
  | 'bookturfly_rain_credit'
  | 'bookturfly_owner_eod_digest'
  | 'bookturfly_otp_code'
  | (string & {});

export interface WhatsAppTemplateRequest {
  toPhone: string;
  templateName: WhatsAppUtilityTemplateName;
  languageCode?: 'en' | 'en_US' | 'hi' | 'mr';
  bodyParams: string[];
  buttonUrlParam?: string;
}

export interface WhatsAppSendResult {
  delivered: boolean;
  status: 'sent' | 'credentials_required' | 'invalid_phone' | 'provider_error';
  messageId?: string;
  error?: string;
}

const META_GRAPH_VERSION = 'v21.0';

export function normalizeIndianWhatsAppPhone(raw: string): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^91[6-9]/.test(digits)) {
    return digits;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function isWhatsAppCloudConfigured(): boolean {
  return Boolean(
    process.env.META_WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

export async function sendWhatsAppUtilityTemplate(
  input: WhatsAppTemplateRequest
): Promise<WhatsAppSendResult> {
  const accessToken = process.env.META_WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!accessToken || !phoneNumberId) {
    return {
      delivered: false,
      status: 'credentials_required',
      error:
        'META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_PHONE_NUMBER_ID are not configured in this environment.',
    };
  }

  const recipient = normalizeIndianWhatsAppPhone(input.toPhone);
  if (!recipient) {
    return {
      delivered: false,
      status: 'invalid_phone',
      error: 'Recipient phone number could not be normalized to E.164 digits.',
    };
  }

  const components: Array<Record<string, unknown>> = [
    {
      type: 'body',
      parameters: input.bodyParams.map((value) => ({
        type: 'text',
        text: String(value ?? '').slice(0, 200),
      })),
    },
  ];

  if (input.buttonUrlParam) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: input.buttonUrlParam.slice(0, 200) }],
    });
  }

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'template',
        template: {
          name: input.templateName,
          language: { code: input.languageCode || 'en' },
          components,
        },
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        delivered: false,
        status: 'provider_error',
        error: data?.error?.message || `Meta Cloud API returned HTTP ${response.status}.`,
      };
    }

    return {
      delivered: true,
      status: 'sent',
      messageId: data?.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      delivered: false,
      status: 'provider_error',
      error: err instanceof Error ? err.message : 'Network error calling Meta Cloud API.',
    };
  }
}
