import 'server-only';
import { structuredLog } from '@/lib/analytics/logger';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';

export type WhatsAppTemplateCategory =
  | 'authentication'
  | 'utility'
  | 'marketing'
  | 'service_reply';

export type WhatsAppTemplateName =
  | 'bookturfly_otp_verify'
  | 'bookturfly_booking_confirmed'
  | 'bookturfly_match_reminder_2h'
  | 'bookturfly_google_review_invite'
  | 'bookturfly_owner_eod_digest'
  | 'bookturfly_rain_credit'
  | 'service_auto_reply';

export interface WhatsAppSendParams {
  venueId?: string | null;
  bookingId?: string | null;
  toPhone: string;
  templateName: WhatsAppTemplateName;
  category: WhatsAppTemplateCategory;
  languageCode?: 'en' | 'en_US' | 'hi' | 'mr';
  bodyParams: string[];
  buttonUrlParam?: string;
}

export interface WhatsAppSendOutcome {
  delivered: boolean;
  status: 'sent' | 'mock_logged' | 'invalid_phone' | 'provider_error';
  messageId?: string;
  error?: string;
}

const META_GRAPH_VERSION = 'v21.0';

// Meta India Oct 2026 INR rates incl. 18% GST (paise per delivered message)
const ESTIMATED_COST_PAISE: Record<WhatsAppTemplateCategory, number> = {
  authentication: 14,
  utility: 14,
  marketing: 102,
  service_reply: 0,
};

export function getWhatsAppConfig() {
  const phoneNumberId = (
    process.env.WHATSAPP_PHONE_NUMBER_ID ||
    process.env.META_WHATSAPP_PHONE_NUMBER_ID ||
    ''
  ).trim();
  const accessToken = (
    process.env.WHATSAPP_ACCESS_TOKEN ||
    process.env.META_WHATSAPP_ACCESS_TOKEN ||
    ''
  ).trim();
  const verifyToken = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
  return {
    phoneNumberId,
    accessToken,
    verifyToken,
    appSecret,
    configured: Boolean(phoneNumberId && accessToken),
  };
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91') && /^91[6-9]/.test(digits)) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export function buildOwnerWaMeSuffix(ownerPhone: string | null | undefined): string | null {
  const digits = normalizeIndianPhone(ownerPhone || '');
  return digits || null;
}

async function persistWhatsAppLog(entry: {
  venueId?: string | null;
  bookingId?: string | null;
  recipientPhone: string;
  templateName: WhatsAppTemplateName;
  category: WhatsAppTemplateCategory;
  providerMessageId?: string | null;
  status: string;
  errorMessage?: string | null;
  estimatedCostPaise: number;
}): Promise<void> {
  if (!isServiceRoleConfigured()) return;
  try {
    const admin = supabaseAdminClient();
    await admin.from('whatsapp_logs').insert({
      venue_id: entry.venueId || null,
      booking_id: entry.bookingId || null,
      recipient_phone: entry.recipientPhone,
      template_name: entry.templateName,
      template_category: entry.category,
      provider_message_id: entry.providerMessageId || null,
      status: entry.status,
      error_message: entry.errorMessage ? entry.errorMessage.slice(0, 240) : null,
      estimated_cost_paise: entry.estimatedCostPaise,
    });
  } catch {
    // Logging must never block transactional flows if migration is pending.
  }
}

export async function sendWhatsAppTemplate(
  params: WhatsAppSendParams,
  fetchImpl: typeof fetch = fetch
): Promise<WhatsAppSendOutcome> {
  const recipient = normalizeIndianPhone(params.toPhone);
  if (!recipient) {
    return {
      delivered: false,
      status: 'invalid_phone',
      error: 'Recipient phone number is not a valid Indian mobile number.',
    };
  }

  const cfg = getWhatsAppConfig();
  const costPaise = ESTIMATED_COST_PAISE[params.category] ?? 0;

  if (!cfg.configured) {
    structuredLog('info', 'whatsapp.mock_template', {
      venue_id: params.venueId ?? null,
      booking_id: params.bookingId ?? null,
      template: params.templateName,
      category: params.category,
      param_count: params.bodyParams.length,
    });
    await persistWhatsAppLog({
      venueId: params.venueId,
      bookingId: params.bookingId,
      recipientPhone: recipient,
      templateName: params.templateName,
      category: params.category,
      status: 'mock_logged',
      estimatedCostPaise: 0,
    });
    return { delivered: false, status: 'mock_logged' };
  }

  const components: Array<Record<string, unknown>> = [
    {
      type: 'body',
      parameters: params.bodyParams.map((value) => ({
        type: 'text',
        text: String(value ?? '').slice(0, 200),
      })),
    },
  ];
  if (params.buttonUrlParam) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: params.buttonUrlParam.slice(0, 200) }],
    });
  }

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(cfg.phoneNumberId)}/messages`;
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode || 'en' },
          components,
        },
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      const errMsg = data?.error?.message || `Meta Cloud API HTTP ${response.status}`;
      await persistWhatsAppLog({
        venueId: params.venueId,
        bookingId: params.bookingId,
        recipientPhone: recipient,
        templateName: params.templateName,
        category: params.category,
        status: 'failed',
        errorMessage: errMsg,
        estimatedCostPaise: 0,
      });
      return { delivered: false, status: 'provider_error', error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id;
    await persistWhatsAppLog({
      venueId: params.venueId,
      bookingId: params.bookingId,
      recipientPhone: recipient,
      templateName: params.templateName,
      category: params.category,
      providerMessageId: messageId || null,
      status: 'sent',
      estimatedCostPaise: costPaise,
    });
    return { delivered: true, status: 'sent', messageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Network error calling Meta Cloud API.';
    await persistWhatsAppLog({
      venueId: params.venueId,
      bookingId: params.bookingId,
      recipientPhone: recipient,
      templateName: params.templateName,
      category: params.category,
      status: 'failed',
      errorMessage: errMsg,
      estimatedCostPaise: 0,
    });
    return { delivered: false, status: 'provider_error', error: errMsg };
  }
}

/**
 * Sends a free-form service reply inside the open 24-hour customer window
 * (Zero Reply-Collision auto-responder directing players to the turf's own WhatsApp).
 */
export async function sendWhatsAppTextReply(
  params: {
    venueId?: string | null;
    toPhone: string;
    bodyText: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<WhatsAppSendOutcome> {
  const recipient = normalizeIndianPhone(params.toPhone);
  if (!recipient) return { delivered: false, status: 'invalid_phone' };

  const cfg = getWhatsAppConfig();
  if (!cfg.configured) {
    await persistWhatsAppLog({
      venueId: params.venueId,
      recipientPhone: recipient,
      templateName: 'service_auto_reply',
      category: 'service_reply',
      status: 'mock_logged',
      estimatedCostPaise: 0,
    });
    return { delivered: false, status: 'mock_logged' };
  }

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(cfg.phoneNumberId)}/messages`;
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: { preview_url: false, body: params.bodyText.slice(0, 1000) },
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!response.ok) {
      return { delivered: false, status: 'provider_error', error: data?.error?.message };
    }
    const messageId = data?.messages?.[0]?.id;
    await persistWhatsAppLog({
      venueId: params.venueId,
      recipientPhone: recipient,
      templateName: 'service_auto_reply',
      category: 'service_reply',
      providerMessageId: messageId || null,
      status: 'sent',
      estimatedCostPaise: 0,
    });
    return { delivered: true, status: 'sent', messageId };
  } catch (err) {
    return {
      delivered: false,
      status: 'provider_error',
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}
