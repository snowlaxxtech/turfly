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
  buildTrackedVenueLinks,
  classifyBookingChannel,
  getBookingChannelMeta,
  type BookingChannelId,
  type ChannelBreakdownRow,
} from '@/lib/analytics/booking-channels';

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
  const trackedLinks = React.useMemo(() => buildTrackedVenueLinks(venueBaseUrl), [venueBaseUrl]);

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
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            <Compass className="size-3.5" aria-hidden /> Booking Attribution
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-foreground">
            Where your bookings came from
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            See which channels bring players to your turf across Google Maps, Instagram, WhatsApp, ChatGPT, and Google Search.
          </p>
        </div>
        {totalBookings > 0 ? (
          <div className="rounded-xl border border-border bg-background px-3.5 py-2 text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Tracked total
            </p>
            <p className="font-display text-base font-bold tabular-nums text-foreground">
              {totalBookings} booking{totalBookings === 1 ? '' : 's'} · {formatInr(totalRevenuePaise, 0)}
            </p>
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
          <p className="text-xs font-semibold text-foreground">No online bookings tracked yet</p>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-5 text-muted-foreground">
            Paste the tracked links below into your Google Business Profile, Instagram bio, and WhatsApp Business profile. Every booking from those links will appear here automatically.
          </p>
        </div>
      )}

      <details className="mt-4 rounded-xl border border-border bg-background/60 p-3.5" open={rows.length === 0}>
        <summary className="cursor-pointer text-xs font-bold text-foreground">
          Tracked booking links for Google Maps, Instagram, WhatsApp &amp; QR standee
        </summary>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          Share each channel&apos;s own link so bookings are attributed accurately even when mobile apps hide referrer headers.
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
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/50"
                >
                  {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                  {copied ? 'Copied' : 'Copy link'}
                </button>
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}
