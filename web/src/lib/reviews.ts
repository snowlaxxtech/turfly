export type ReviewLanguage = 'en' | 'hi' | 'mr';

export const REVIEW_LANGUAGES: { code: ReviewLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

export const GOOGLE_REVIEW_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'g.page',
  'maps.app.goo.gl',
  'search.google.com',
  'share.google',
  'goo.gl',
]);

export interface ReviewValidation {
  ok: boolean;
  url: string | null;
  error?: string;
}

export function validateGoogleReviewUrl(raw: string | null | undefined): ReviewValidation {
  const value = (raw || '').trim();
  if (!value) return { ok: true, url: null };
  if (value.length > 2048) return { ok: false, url: null, error: 'The review link is too long.' };
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, url: null, error: 'Paste a full HTTPS Google review link.' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, url: null, error: 'The review link must use HTTPS.' };
  if (parsed.username || parsed.password) return { ok: false, url: null, error: 'Credentials are not allowed in the review link.' };
  if (parsed.port && parsed.port !== '443') return { ok: false, url: null, error: 'The review link cannot use a custom port.' };
  if (parsed.hash) return { ok: false, url: null, error: 'Remove the # section from the review link.' };
  const host = parsed.hostname.toLowerCase();
  if (!GOOGLE_REVIEW_HOSTS.has(host)) {
    return { ok: false, url: null, error: 'Only Google review links from google.com, g.page, maps.app.goo.gl, search.google.com, share.google or goo.gl are accepted.' };
  }
  return { ok: true, url: parsed.toString() };
}

export function validatePlaceId(raw: string | null | undefined): ReviewValidation {
  const value = (raw || '').trim();
  if (!value) return { ok: true, url: null };
  if (!/^[A-Za-z0-9_-]{5,256}$/.test(value)) {
    return { ok: false, url: null, error: 'That Place ID does not look valid.' };
  }
  return {
    ok: true,
    url: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(value)}`,
    error: undefined,
  };
}

export function resolveReviewUrl(input: { googleReviewUrl?: string | null; placeId?: string | null }): ReviewValidation {
  const direct = validateGoogleReviewUrl(input.googleReviewUrl);
  if (!direct.ok || direct.url) return direct;
  return validatePlaceId(input.placeId);
}

export function normalizePhoneE164(raw: string | null | undefined): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

export function maskPhone(phone: string | null | undefined): string {
  const normalized = normalizePhoneE164(phone);
  if (!normalized) return 'No valid mobile';
  return `${normalized.slice(0, 3)} ••••• ${normalized.slice(-4)}`;
}

export interface ReviewTemplateData {
  customerName: string;
  venueName: string;
  sport: string;
  resourceName: string;
  date: string;
  reviewUrl: string;
  bookingUrl?: string;
}

const TEMPLATES: Record<ReviewLanguage, string> = {
  en: `Hi {customer_first_name}!  Thanks for playing {sport} at {venue_name}. Hope you enjoyed the game! 
If you had a good time, please suggest us to your friends and teammates  -  it really helps a small venue like ours. 
Would you mind leaving us a quick Google review? It takes under a minute:
{review_link}
Thank you, and see you on the turf again!  -  {venue_name}`,
  hi: `नमस्ते {customer_first_name}!  {venue_name} में {sport} खेलने के लिए धन्यवाद। उम्मीद है आपको खेल मज़ा आया! 
अगर आपको अच्छा लगा, तो कृपया अपने दोस्तों और टीम के साथियों को हमारे बारे में बताएं  -  इससे छोटे वेन्यू को बहुत मदद मिलती है। 
क्या आप कुछ समय निकालकर हमें Google पर रिव्यू दे सकते हैं? इसमें एक मिनट से भी कम समय लगेगा:
{review_link}
धन्यवाद, फिर मिलते हैं मैदान पर!  -  {venue_name}`,
  mr: `नमस्कार {customer_first_name}!  {venue_name} येथे {sport} खेळल्याबद्दल धन्यवाद. आशा आहे तुम्हाला खेळाचा आनंद झाला असेल! 
आवडले असेल तर कृपया तुमच्या मित्रांना आणि संघातील सदस्यांना आमच्याबद्दल सांगा  -  यामुळे छोट्या वेन्यूला खूप मदत होते. 
कृपया एक मिनिट घेऊन आम्हाला Google वर रिव्ह्यू देऊ शकता का?
{review_link}
धन्यवाद, पुन्हा भेटू मैदानावर!  -  {venue_name}`,
};

export function reviewTemplate(language: ReviewLanguage): string {
  return TEMPLATES[language] || TEMPLATES.en;
}

export function escapeTemplateValue(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 500);
}

export function buildReviewMessage(language: ReviewLanguage, data: ReviewTemplateData, custom?: string | null): string {
  const template = (custom || '').trim() || reviewTemplate(language);
  const values: Record<string, string> = {
    customer_first_name: escapeTemplateValue(data.customerName.trim().split(/\s+/)[0] || 'there'),
    venue_name: escapeTemplateValue(data.venueName),
    sport: escapeTemplateValue(data.sport),
    resource_name: escapeTemplateValue(data.resourceName),
    date: escapeTemplateValue(data.date),
    review_link: data.reviewUrl,
    booking_url: data.bookingUrl || '',
  };
  const rendered = template.replace(/\{([a-z_]+)\}/g, (match, key: string) => values[key] ?? match);
  return rendered.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 4000);
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const normalized = normalizePhoneE164(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

export function reviewEligibilityLabel(status: string): string {
  switch (status) {
    case 'link_opened': return 'Link opened';
    case 'marked_sent': return 'Marked sent by owner';
    case 'skipped': return 'Skipped';
    case 'opted_out': return 'Opted out';
    case 'expired': return 'Expired';
    default: return 'Ready';
  }
}
