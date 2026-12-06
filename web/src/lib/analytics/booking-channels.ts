import {
  extractReferrerHost,
  parseAttribution,
  readAttributionCookie,
  sanitizeAttributionValue,
} from './attribution';

export type BookingChannelId =
  | 'google_maps'
  | 'instagram'
  | 'whatsapp'
  | 'chatgpt'
  | 'gemini'
  | 'perplexity'
  | 'claude'
  | 'ai_search'
  | 'google_search'
  | 'facebook'
  | 'youtube'
  | 'qr_standee'
  | 'referral'
  | 'direct'
  | 'walk_in';

export const AI_BOOKING_CHANNELS: ReadonlySet<BookingChannelId> = new Set([
  'chatgpt',
  'gemini',
  'perplexity',
  'claude',
  'ai_search',
]);

export interface BookingChannelMeta {
  id: BookingChannelId;
  label: string;
  shortLabel: string;
  barClass: string;
  badgeClass: string;
}

export const BOOKING_CHANNEL_META: Record<BookingChannelId, BookingChannelMeta> = {
  google_maps: {
    id: 'google_maps',
    label: 'Google Maps & Business Profile',
    shortLabel: 'Google Maps',
    barClass: 'bg-emerald-600',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram Bio & Reels',
    shortLabel: 'Instagram',
    barClass: 'bg-pink-500',
    badgeClass: 'border-pink-500/35 bg-pink-500/10 text-pink-800 dark:text-pink-300',
  },
  whatsapp: {
    id: 'whatsapp',
    label: 'WhatsApp Share & Bio',
    shortLabel: 'WhatsApp',
    barClass: 'bg-green-500',
    badgeClass: 'border-green-500/35 bg-green-500/10 text-green-800 dark:text-green-300',
  },
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    shortLabel: 'ChatGPT',
    barClass: 'bg-teal-600',
    badgeClass: 'border-teal-500/35 bg-teal-500/10 text-teal-800 dark:text-teal-300',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    barClass: 'bg-blue-500',
    badgeClass: 'border-blue-500/35 bg-blue-500/10 text-blue-800 dark:text-blue-300',
  },
  perplexity: {
    id: 'perplexity',
    label: 'Perplexity AI',
    shortLabel: 'Perplexity',
    barClass: 'bg-cyan-600',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-800 dark:text-cyan-300',
  },
  claude: {
    id: 'claude',
    label: 'Claude AI',
    shortLabel: 'Claude',
    barClass: 'bg-orange-500',
    badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-800 dark:text-orange-300',
  },
  ai_search: {
    id: 'ai_search',
    label: 'AI Engines (Copilot / Grok / DeepSeek)',
    shortLabel: 'AI Engine',
    barClass: 'bg-violet-500',
    badgeClass: 'border-violet-500/35 bg-violet-500/10 text-violet-800 dark:text-violet-300',
  },
  google_search: {
    id: 'google_search',
    label: 'Google Search',
    shortLabel: 'Google Search',
    barClass: 'bg-sky-500',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    shortLabel: 'Facebook',
    barClass: 'bg-blue-600',
    badgeClass: 'border-blue-500/35 bg-blue-500/10 text-blue-800 dark:text-blue-300',
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    shortLabel: 'YouTube',
    barClass: 'bg-red-500',
    badgeClass: 'border-red-500/35 bg-red-500/10 text-red-800 dark:text-red-300',
  },
  qr_standee: {
    id: 'qr_standee',
    label: 'Desk QR Standee / Print',
    shortLabel: 'QR Standee',
    barClass: 'bg-amber-500',
    badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  referral: {
    id: 'referral',
    label: 'Website Referral',
    shortLabel: 'Referral',
    barClass: 'bg-indigo-500',
    badgeClass: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-800 dark:text-indigo-300',
  },
  walk_in: {
    id: 'walk_in',
    label: 'Walk-in & Phone Desk',
    shortLabel: 'Walk-in',
    barClass: 'bg-stone-500',
    badgeClass: 'border-stone-500/35 bg-stone-500/10 text-stone-700 dark:text-stone-300',
  },
  direct: {
    id: 'direct',
    label: 'Direct Link & Returning Players',
    shortLabel: 'Direct',
    barClass: 'bg-slate-500',
    badgeClass: 'border-border bg-muted/60 text-muted-foreground',
  },
};

export interface VisitAttributionPayload {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  referrer_host?: string | null;
}

export interface ResolvedBookingAttribution {
  traffic_channel: BookingChannelId;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer_host: string | null;
}

const SESSION_STORAGE_KEY = 'turfly.visit_channel.v1';

function cleanToken(value: string | null | undefined): string | null {
  if (!value) return null;
  return sanitizeAttributionValue(value);
}

function cleanHost(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase().replace(/^www\./, '');
  if (!trimmed || trimmed.length > 120) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return extractReferrerHost(trimmed, undefined);
  }
  return /^[a-z0-9.-]+$/.test(trimmed) ? trimmed : null;
}

export function classifyBookingChannel(input: {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  referrer_host?: string | null;
  booking_source?: string | null;
}): ResolvedBookingAttribution {
  const source = cleanToken(input.utm_source);
  const medium = cleanToken(input.utm_medium);
  const campaign = cleanToken(input.utm_campaign);
  const host = cleanHost(input.referrer_host);
  const bookingSource = (input.booking_source || '').trim().toLowerCase();

  let channel: BookingChannelId = 'direct';

  if (['walk_in', 'walk-in', 'owner', 'phone', 'staff', 'desk'].includes(bookingSource)) {
    channel = 'walk_in';
  } else if (
    source === 'google_maps' ||
    source === 'gbp' ||
    source === 'gmb' ||
    source === 'google_business' ||
    source === 'google_business_profile' ||
    source === 'maps' ||
    medium === 'gbp' ||
    medium === 'gmb' ||
    (host &&
      (/(^|\.)maps\.google\./.test(host) ||
        host === 'maps.app.goo.gl' ||
        host === 'g.page' ||
        host === 'business.google.com' ||
        host === 'local.google.com'))
  ) {
    channel = 'google_maps';
  } else if (
    source === 'instagram' ||
    source === 'ig' ||
    source === 'insta' ||
    (host && /(^|\.)instagram\.com$|^ig\.me$/.test(host))
  ) {
    channel = 'instagram';
  } else if (
    source === 'whatsapp' ||
    source === 'wa' ||
    medium === 'whatsapp' ||
    (host && /(^|\.)whatsapp\.com$|^wa\.me$|^l\.wl\.co$/.test(host))
  ) {
    channel = 'whatsapp';
  } else if (
    source === 'chatgpt' ||
    source === 'openai' ||
    source === 'chatgpt.com' ||
    source === 'chatgpt_com' ||
    (host && /(^|\.)chatgpt\.com$|^chat\.openai\.com$|(^|\.)openai\.com$/.test(host))
  ) {
    channel = 'chatgpt';
  } else if (
    source === 'gemini' ||
    source === 'google_gemini' ||
    source === 'bard' ||
    source === 'gemini.google.com' ||
    (host && /(^|\.)gemini\.google\.com$|^bard\.google\.com$|^aistudio\.google\.com$/.test(host))
  ) {
    channel = 'gemini';
  } else if (
    source === 'perplexity' ||
    source === 'perplexity.ai' ||
    source === 'perplexity_ai' ||
    (host && /(^|\.)perplexity\.ai$/.test(host))
  ) {
    channel = 'perplexity';
  } else if (
    source === 'claude' ||
    source === 'anthropic' ||
    source === 'claude.ai' ||
    source === 'claude_ai' ||
    (host && /(^|\.)claude\.ai$|(^|\.)anthropic\.com$/.test(host))
  ) {
    channel = 'claude';
  } else if (
    source === 'copilot' ||
    source === 'grok' ||
    source === 'deepseek' ||
    source === 'meta_ai' ||
    source === 'ai_search' ||
    source === 'ai_engine' ||
    source === 'ai' ||
    (host &&
      /^copilot\.microsoft\.com$|(^|\.)grok\.com$|(^|\.)x\.ai$|(^|\.)meta\.ai$|(^|\.)deepseek\.com$|(^|\.)you\.com$|(^|\.)phind\.com$|(^|\.)poe\.com$/.test(
        host
      ))
  ) {
    channel = 'ai_search';
  } else if (
    source === 'qr_standee' ||
    source === 'qr' ||
    source === 'standee' ||
    source === 'poster' ||
    medium === 'qr' ||
    medium === 'print'
  ) {
    channel = 'qr_standee';
  } else if (
    source === 'facebook' ||
    source === 'fb' ||
    (host && /(^|\.)facebook\.com$|(^|\.)fb\.com$|^fb\.me$/.test(host))
  ) {
    channel = 'facebook';
  } else if (
    source === 'youtube' ||
    source === 'yt' ||
    (host && /(^|\.)youtube\.com$|^youtu\.be$/.test(host))
  ) {
    channel = 'youtube';
  } else if (
    source === 'google' ||
    source === 'google_search' ||
    source === 'google_ads' ||
    source === 'bing' ||
    source === 'duckduckgo' ||
    (host && /(^|\.)google\.|(^|\.)bing\.com$|(^|\.)duckduckgo\.com$|(^|\.)yahoo\.com$/.test(host))
  ) {
    channel = 'google_search';
  } else if (source || host) {
    channel = 'referral';
  }

  return {
    traffic_channel: channel,
    utm_source: source,
    utm_medium: medium,
    utm_campaign: campaign,
    referrer_host: host,
  };
}

export function getBookingChannelMeta(channel: string | null | undefined): BookingChannelMeta {
  if (channel && channel in BOOKING_CHANNEL_META) {
    return BOOKING_CHANNEL_META[channel as BookingChannelId];
  }
  return BOOKING_CHANNEL_META.direct;
}

/**
 * First-party non-PII visit attribution capture (stored in sessionStorage for
 * the current browsing tab so venue owners know whether a booking came from
 * Google Maps, Instagram, WhatsApp, ChatGPT, or Google Search).
 */
export function captureSessionVisitAttribution(): VisitAttributionPayload | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const parsed = parseAttribution({
    search: window.location.search,
    referrer: document.referrer,
    siteHost: window.location.hostname,
  });

  const existing = readSessionVisitAttribution();

  // Preserve explicit UTM campaign parameters over a subsequent bare referrer
  if (parsed) {
    const incomingHasUtm = Boolean(parsed.utm_source || parsed.utm_medium || parsed.utm_campaign);
    const existingHasUtm = Boolean(existing?.utm_source || existing?.utm_medium);
    if (!existing || incomingHasUtm || !existingHasUtm) {
      const next: VisitAttributionPayload = {
        utm_source: parsed.utm_source ?? null,
        utm_medium: parsed.utm_medium ?? null,
        utm_campaign: parsed.utm_campaign ?? null,
        referrer_host: parsed.referrer_host ?? null,
      };
      try {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore restricted storage contexts
      }
      return next;
    }
  }

  return existing;
}

export function readSessionVisitAttribution(): VisitAttributionPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VisitAttributionPayload;
      if (parsed && typeof parsed === 'object') {
        return {
          utm_source: cleanToken(parsed.utm_source),
          utm_medium: cleanToken(parsed.utm_medium),
          utm_campaign: cleanToken(parsed.utm_campaign),
          referrer_host: cleanHost(parsed.referrer_host),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  if (typeof document !== 'undefined') {
    const cookieAttr = readAttributionCookie(document.cookie);
    if (cookieAttr) {
      return {
        utm_source: cookieAttr.utm_source ?? null,
        utm_medium: cookieAttr.utm_medium ?? null,
        utm_campaign: cookieAttr.utm_campaign ?? null,
        referrer_host: cookieAttr.referrer_host ?? null,
      };
    }
  }
  return null;
}

export interface ChannelBreakdownRow {
  channel: BookingChannelId;
  meta: BookingChannelMeta;
  bookings: number;
  revenuePaise: number;
  sharePercent: number;
}

export function aggregateBookingChannels(
  bookings: {
    traffic_channel?: string | null;
    utm_source?: string | null;
    utm_medium?: string | null;
    referrer_host?: string | null;
    booking_source?: string | null;
    status?: string | null;
    total_amount_paise?: number | string | null;
    amount_paise?: number | string | null;
  }[]
): {
  totalBookings: number;
  totalRevenuePaise: number;
  rows: ChannelBreakdownRow[];
} {
  const counts = new Map<BookingChannelId, { bookings: number; revenuePaise: number }>();
  let totalBookings = 0;
  let totalRevenuePaise = 0;

  for (const row of bookings) {
    const status = String(row.status || '').toLowerCase();
    if (status === 'expired' || status === 'cancelled' || status.startsWith('cancelled_')) {
      continue;
    }
    const resolvedChannel =
      row.traffic_channel && row.traffic_channel in BOOKING_CHANNEL_META
        ? (row.traffic_channel as BookingChannelId)
        : classifyBookingChannel({
            utm_source: row.utm_source,
            utm_medium: row.utm_medium,
            referrer_host: row.referrer_host,
            booking_source: row.booking_source,
          }).traffic_channel;

    const amount = Number(row.total_amount_paise ?? row.amount_paise ?? 0) || 0;
    const current = counts.get(resolvedChannel) || { bookings: 0, revenuePaise: 0 };
    current.bookings += 1;
    current.revenuePaise += amount;
    counts.set(resolvedChannel, current);
    totalBookings += 1;
    totalRevenuePaise += amount;
  }

  const rows: ChannelBreakdownRow[] = Array.from(counts.entries())
    .map(([channel, stats]) => ({
      channel,
      meta: BOOKING_CHANNEL_META[channel],
      bookings: stats.bookings,
      revenuePaise: stats.revenuePaise,
      sharePercent: totalBookings > 0 ? Math.round((stats.bookings / totalBookings) * 100) : 0,
    }))
    .sort((a, b) => b.bookings - a.bookings || b.revenuePaise - a.revenuePaise);

  return { totalBookings, totalRevenuePaise, rows };
}

export function buildTrackedVenueLinks(venueBaseUrl: string) {
  const clean = venueBaseUrl.replace(/\/+$/, '');
  return [
    {
      channel: 'google_maps' as const,
      title: 'Google Maps & Business Profile',
      where: 'Paste in Google Business Profile -> Website / Booking Link',
      url: `${clean}/?utm_source=google_maps&utm_medium=gbp`,
    },
    {
      channel: 'instagram' as const,
      title: 'Instagram Bio & Stories',
      where: 'Paste in your Instagram Bio link and Story link stickers',
      url: `${clean}/?utm_source=instagram&utm_medium=bio`,
    },
    {
      channel: 'whatsapp' as const,
      title: 'WhatsApp Business Bio & Status',
      where: 'Paste in WhatsApp Business profile, Quick Replies & Broadcasts',
      url: `${clean}/?utm_source=whatsapp&utm_medium=share`,
    },
    {
      channel: 'qr_standee' as const,
      title: 'Turf Desk QR Standee',
      where: 'Print as a QR code at your reception counter & turf gate',
      url: `${clean}/?utm_source=qr_standee&utm_medium=qr`,
    },
  ];
}

export function buildCustomTrackedVenueLink(
  venueBaseUrl: string,
  input: {
    source: string;
    medium?: string;
    campaign?: string;
  }
): string {
  const clean = venueBaseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams();
  const src = sanitizeAttributionValue(input.source) || 'direct';
  params.set('utm_source', src);
  const med = input.medium ? sanitizeAttributionValue(input.medium) : null;
  if (med) params.set('utm_medium', med);
  const camp = input.campaign ? sanitizeAttributionValue(input.campaign) : null;
  if (camp) params.set('utm_campaign', camp);
  return `${clean}/?${params.toString()}`;
}
