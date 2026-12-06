'use client';

import * as React from 'react';
import {
  Check,
  Compass,
  Copy,
  Globe,
  Instagram,
  Link2,
  MapPin,
  MessageCircle,
  QrCode,
  Search,
  Sparkles,
  Store,
} from 'lucide-react';
import { formatInr } from '@/lib/cash/money';
import { cn } from '@/lib/utils';
import {
  AI_BOOKING_CHANNELS,
  buildCustomTrackedVenueLink,
  buildTrackedVenueLinks,
  classifyBookingChannel,
  getBookingChannelMeta,
  type BookingChannelId,
  type ChannelBreakdownRow,
} from '@/lib/analytics/booking-channels';

const CUSTOM_PLATFORM_PRESETS = [
  { id: 'google_maps', label: 'Google Business Profile / Maps', source: 'google_maps', medium: 'gbp' },
  { id: 'instagram_reel', label: 'Instagram Reel / Story', source: 'instagram', medium: 'reel' },
  { id: 'whatsapp_group', label: 'WhatsApp Captain Group', source: 'whatsapp', medium: 'group' },
  { id: 'facebook', label: 'Facebook Page / Ad', source: 'facebook', medium: 'social' },
  { id: 'youtube', label: 'YouTube Description', source: 'youtube', medium: 'video' },
  { id: 'qr_standee', label: 'Printed Flyer / QR Standee', source: 'qr_standee', medium: 'print' },
  { id: 'partner', label: 'Local Coach / Partner Referral', source: 'partner', medium: 'referral' },
] as const;

const AUTO_DETECTED_PLATFORMS = [
  'Google Business Profile',
  'Google Maps',
  'ChatGPT',
  'Google Gemini',
  'Perplexity AI',
  'Claude AI',
  'Copilot & Grok',
  'Google Search',
] as const;

function ChannelIcon({ channel, className }: { channel: BookingChannelId; className?: string }) {
  const cls = cn('size-3.5 shrink-0', className);
  switch (channel) {
    case 'google_maps':
      return <MapPin className={cls} aria-hidden />;
    case 'instagram':
      return <Instagram className={cls} aria-hidden />;
    case 'whatsapp':
      return <MessageCircle className={cls} aria-hidden />;
    case 'chatgpt':
    case 'gemini':
    case 'perplexity':
    case 'claude':
    case 'ai_search':
      return <Sparkles className={cls} aria-hidden />;
    case 'google_search':
      return <Search className={cls} aria-hidden />;
    case 'qr_standee':
      return <QrCode className={cls} aria-hidden />;
    case 'walk_in':
      return <Store className={cls} aria-hidden />;
    case 'referral':
      return <Link2 className={cls} aria-hidden />;
    default:
      return <Globe className={cls} aria-hidden />;
  }
}

export function BookingChannelBadge({
  trafficChannel,
  utmSource,
  utmMedium,
  referrerHost,
  bookingSource,
}: {
  trafficChannel?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  referrerHost?: string | null;
  bookingSource?: string | null;
}) {
  const resolved =
    trafficChannel && trafficChannel.trim()
      ? getBookingChannelMeta(trafficChannel)
      : getBookingChannelMeta(
          classifyBookingChannel({
            utm_source: utmSource,
            utm_medium: utmMedium,
            referrer_host: referrerHost,
            booking_source: bookingSource,
          }).traffic_channel
        );

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide',
        resolved.badgeClass
      )}
      title={referrerHost ? `Referrer: ${referrerHost}` : resolved.label}
    >
      <ChannelIcon channel={resolved.id} className="size-3" />
      <span>{resolved.shortLabel}</span>
    </span>
  );
}

export function BookingSourcesCard({
  venueBaseUrl,
  totalBookings,
  totalRevenuePaise,
  rows,
}: {
  venueBaseUrl: string;
  totalBookings: number;
  totalRevenuePaise: number;
  rows: ChannelBreakdownRow[];
}) {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [customPlatform, setCustomPlatform] = React.useState<string>(CUSTOM_PLATFORM_PRESETS[0].id);
  const [customCampaign, setCustomCampaign] = React.useState<string>('');
  const trackedLinks = React.useMemo(() => buildTrackedVenueLinks(venueBaseUrl), [venueBaseUrl]);

  const activePreset =
    CUSTOM_PLATFORM_PRESETS.find((preset) => preset.id === customPlatform) ??
    CUSTOM_PLATFORM_PRESETS[0];

  const customTrackedUrl = React.useMemo(
    () =>
      buildCustomTrackedVenueLink(venueBaseUrl, {
        source: activePreset.source,
        medium: activePreset.medium,
        campaign: customCampaign,
      }),
    [venueBaseUrl, activePreset.source, activePreset.medium, customCampaign]
  );

  const aiSummary = React.useMemo(() => {
    let bookings = 0;
    let revenuePaise = 0;
    for (const row of rows) {
      if (AI_BOOKING_CHANNELS.has(row.channel)) {
        bookings += row.bookings;
        revenuePaise += row.revenuePaise;
      }
    }
    return { bookings, revenuePaise };
  }, [rows]);

  const cleanHostLabel = React.useMemo(
    () => venueBaseUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
    [venueBaseUrl]
  );

  async function copyLink(channelId: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(channelId);
      window.setTimeout(() => setCopiedId((curr) => (curr === channelId ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failures in restricted browsers
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              <Compass className="size-3.5" aria-hidden /> Subdomain Traffic &amp; Booking Attribution
            </p>
            <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
              {cleanHostLabel}
            </span>
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-foreground">
            Where your bookings came from
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tracks every booking across Google Business Profile, Google Maps, ChatGPT, Google Gemini, Perplexity, Claude, Instagram, WhatsApp, and QR standees.
          </p>
        </div>
        {totalBookings > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {aiSummary.bookings > 0 ? (
              <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-teal-800 dark:text-teal-300">
                  AI engines
                </p>
                <p className="font-display text-sm font-bold tabular-nums text-foreground">
                  {aiSummary.bookings} booking{aiSummary.bookings === 1 ? '' : 's'} · {formatInr(aiSummary.revenuePaise, 0)}
                </p>
              </div>
            ) : null}
            <div className="rounded-xl border border-border bg-background px-3.5 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Tracked total
              </p>
              <p className="font-display text-base font-bold tabular-nums text-foreground">
                {totalBookings} booking{totalBookings === 1 ? '' : 's'} · {formatInr(totalRevenuePaise, 0)}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {rows.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.channel}
              className="rounded-xl border border-border/80 bg-background/70 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2 text-xs font-bold text-foreground">
                  <span
                    className={cn(
                      'inline-flex size-7 shrink-0 items-center justify-center rounded-lg border',
                      row.meta.badgeClass
                    )}
                  >
                    <ChannelIcon channel={row.channel} />
                  </span>
                  <span className="truncate">{row.meta.label}</span>
                </span>
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-foreground">
                  {row.sharePercent}%
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn('h-full rounded-full transition-all', row.meta.barClass)}
                  style={{ width: `${Math.max(4, row.sharePercent)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-muted-foreground tabular-nums">
                <span>
                  {row.bookings} booking{row.bookings === 1 ? '' : 's'}
                </span>
                <span className="font-semibold text-foreground">{formatInr(row.revenuePaise, 0)}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center">
          <p className="text-xs font-semibold text-foreground">No attributed online bookings yet</p>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-5 text-muted-foreground">
            Paste the tracked links below into your Google Business Profile, Instagram bio, and WhatsApp Business profile. Visits from ChatGPT, Google Gemini, Perplexity, Claude, and Google Maps are detected automatically.
          </p>
        </div>
      )}

      {/* Auto-detected AI & Search engines strip */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-background/50 px-3.5 py-2.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
          <Sparkles className="size-3" aria-hidden /> Auto-detected:
        </span>
        {AUTO_DETECTED_PLATFORMS.map((name) => (
          <span
            key={name}
            className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
          >
            {name}
          </span>
        ))}
      </div>

      <details className="mt-4 rounded-xl border border-border bg-background/60 p-3.5" open={rows.length === 0}>
        <summary className="cursor-pointer text-xs font-bold text-foreground">
          Tracked subdomain links &amp; custom campaign builder
        </summary>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          Share each platform&apos;s tracked link so bookings are attributed accurately even when mobile apps strip referrer headers. Supports <code className="font-mono">utm_source</code>, <code className="font-mono">platform</code>, <code className="font-mono">ref</code>, and <code className="font-mono">cid</code>.
        </p>
        <div className="mt-3 space-y-2">
          {trackedLinks.map((item) => {
            const meta = getBookingChannelMeta(item.channel);
            const copied = copiedId === item.channel;
            return (
              <div
                key={item.channel}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                        meta.badgeClass
                      )}
                    >
                      <ChannelIcon channel={item.channel} className="size-3" />
                      {item.title}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{item.where}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-foreground">{item.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyLink(item.channel, item.url)}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/50"
                >
                  {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                  {copied ? 'Copied' : 'Copy link'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Custom Campaign / Platform Link Builder */}
        <div className="mt-4 rounded-xl border border-border bg-card p-3.5">
          <p className="text-[11px] font-bold text-foreground">Build a custom campaign link</p>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Platform
              </span>
              <select
                value={customPlatform}
                onChange={(e) => setCustomPlatform(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground"
              >
                {CUSTOM_PLATFORM_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Campaign or partner ID (optional)
              </span>
              <input
                type="text"
                value={customCampaign}
                onChange={(e) => setCustomCampaign(e.target.value)}
                placeholder="e.g. weekend-cup or monsoon-offer"
                maxLength={60}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground"
              />
            </label>
          </div>
          <div className="mt-2.5 flex flex-col gap-2 rounded-lg border border-border/80 bg-background/70 p-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 truncate font-mono text-[11px] text-foreground">{customTrackedUrl}</p>
            <button
              type="button"
              onClick={() => void copyLink('custom', customTrackedUrl)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {copiedId === 'custom' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedId === 'custom' ? 'Copied' : 'Copy campaign link'}
            </button>
          </div>
        </div>
      </details>
    </section>
  );
}
