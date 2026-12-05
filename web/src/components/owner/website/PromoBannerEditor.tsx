'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { ImagePlus } from 'lucide-react';
import { savePromotionalBanner, type WebsiteActionState } from '@/app/owner/website-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useImageUpload } from './use-image-upload';

interface PromoBannerEditorProps {
  venueId: string;
  venueName: string;
  banner: {
    is_active?: boolean;
    title?: string | null;
    subtitle?: string | null;
    image_url?: string | null;
    cta_text?: string | null;
    cta_url?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    offer_code?: string | null;
  } | null;
}

function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

type BannerStatus = 'live' | 'scheduled' | 'expired' | 'off';

function resolveStatus(active: boolean, startsAt: string, endsAt: string): BannerStatus {
  if (!active) return 'off';
  const now = Date.now();
  const start = startsAt ? new Date(startsAt).getTime() : null;
  const end = endsAt ? new Date(endsAt).getTime() : null;
  if (start !== null && !Number.isNaN(start) && now < start) return 'scheduled';
  if (end !== null && !Number.isNaN(end) && now > end) return 'expired';
  return 'live';
}

const STATUS_STYLE: Record<BannerStatus, string> = {
  live: 'border-primary/30 bg-primary/10 text-primary',
  scheduled: 'border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  expired: 'border-border bg-muted text-muted-foreground',
  off: 'border-border bg-muted text-muted-foreground',
};

const STATUS_LABEL: Record<BannerStatus, string> = {
  live: 'Currently live',
  scheduled: 'Scheduled',
  expired: 'Expired',
  off: 'Off',
};

export function PromoBannerEditor({ venueId, venueName, banner }: PromoBannerEditorProps) {
  const [state, action, pending] = useActionState(
    async (_: WebsiteActionState | null, formData: FormData) => savePromotionalBanner(null, formData),
    null,
  );
  const { upload, uploading, error: uploadError } = useImageUpload(venueId);
  const [active, setActive] = React.useState(Boolean(banner?.is_active));
  const [title, setTitle] = React.useState(banner?.title || '');
  const [subtitle, setSubtitle] = React.useState(banner?.subtitle || '');
  const [imageUrl, setImageUrl] = React.useState(banner?.image_url || '');
  const [ctaText, setCtaText] = React.useState(banner?.cta_text || '');
  const [ctaUrl, setCtaUrl] = React.useState(banner?.cta_url || '');
  const [startsAt, setStartsAt] = React.useState(toDateTimeLocal(banner?.starts_at));
  const [endsAt, setEndsAt] = React.useState(toDateTimeLocal(banner?.ends_at));
  const [offerCode, setOfferCode] = React.useState(banner?.offer_code || '');

  const status = resolveStatus(active, startsAt, endsAt);
  const busy = uploading || pending;

  const handleUpload = async (file: File) => {
    const url = await upload(file);
    if (url) setImageUrl(url);
  };

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-foreground">Promotional banner</h2>
          <p className="mt-1 max-w-xl text-[10px] leading-4 text-muted-foreground">
            The banner switches on at the start time, disappears after the end time, and stays hidden
            while switched off. Leave both dates empty to keep it live until you switch it off.
          </p>
        </div>
        <span
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-[10px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLE[status]}`}
        >
          {STATUS_LABEL[status]}
        </span>
      </div>

      <input type="hidden" name="venue_id" value={venueId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="promo-title">Title</Label>
          <Input
            id="promo-title"
            name="title"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Weeknight five-a-side"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">{title.length}/120</p>
        </div>
        <div>
          <Label htmlFor="promo-subtitle">Subtitle</Label>
          <Input
            id="promo-subtitle"
            name="subtitle"
            value={subtitle}
            maxLength={200}
            onChange={(event) => setSubtitle(event.target.value)}
            placeholder="Book a slot before 6 pm"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">{subtitle.length}/200</p>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="promo-image">Image URL</Label>
          <div className="mt-1.5 flex gap-2">
            <Input
              id="promo-image"
              name="image_url"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder="https://"
              inputMode="url"
            />
            <label
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:border-primary/45 hover:text-primary focus-within:ring-2 focus-within:ring-ring"
              aria-label="Upload banner image"
            >
              <ImagePlus className="size-4" aria-hidden />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleUpload(file);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt=""
              className="mt-2 h-20 w-full rounded-lg border border-border object-cover"
            />
          ) : null}
        </div>

        <div>
          <Label htmlFor="promo-cta-text">CTA text</Label>
          <Input
            id="promo-cta-text"
            name="cta_text"
            value={ctaText}
            maxLength={40}
            onChange={(event) => setCtaText(event.target.value)}
            placeholder="See slots"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="promo-cta-url">CTA URL</Label>
          <Input
            id="promo-cta-url"
            name="cta_url"
            value={ctaUrl}
            onChange={(event) => setCtaUrl(event.target.value)}
            placeholder="https://"
            inputMode="url"
            className="mt-1.5"
          />
        </div>

        <div>
          <Label htmlFor="promo-starts">Starts</Label>
          <Input
            id="promo-starts"
            name="starts_at"
            type="datetime-local"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="promo-ends">Ends</Label>
          <Input
            id="promo-ends"
            name="ends_at"
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
            className="mt-1.5"
          />
        </div>

        <div>
          <Label htmlFor="promo-code">Offer code</Label>
          <Input
            id="promo-code"
            name="offer_code"
            value={offerCode}
            maxLength={40}
            onChange={(event) => setOfferCode(event.target.value)}
            placeholder="Optional"
            className="mt-1.5"
          />
        </div>
        <label className="flex min-h-11 items-center gap-2 self-end text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            name="is_active"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="size-4 rounded border-border"
          />
          Show the banner on the website
        </label>
      </div>

      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Preview</p>
        <div className="mt-2 grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-2">
            <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Mobile</p>
            <div className="rounded-lg bg-primary p-3 text-primary-foreground">
              <p className="text-xs font-semibold">{title || 'Banner title'}</p>
              {subtitle ? <p className="mt-0.5 text-[10px] text-primary-foreground/80">{subtitle}</p> : null}
              {ctaText ? (
                <span className="mt-2 inline-flex rounded-md bg-primary-foreground px-2 py-1 text-[10px] font-bold text-primary">
                  {ctaText}
                </span>
              ) : null}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-2">
            <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Desktop</p>
            <div className="flex items-center gap-3 rounded-lg bg-primary p-3 text-primary-foreground">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{title || 'Banner title'}</p>
                {subtitle ? <p className="mt-0.5 text-[10px] text-primary-foreground/80">{subtitle}</p> : null}
              </div>
              {offerCode ? (
                <span className="rounded-full border border-primary-foreground/30 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em]">
                  {offerCode}
                </span>
              ) : null}
              {ctaText ? (
                <span className="inline-flex rounded-md bg-primary-foreground px-2 py-1 text-[10px] font-bold text-primary">
                  {ctaText}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          Preview uses the venue name {venueName}. The public banner shows the same text and image.
        </p>
      </div>

      {uploadError ? <p className="text-[11px] font-semibold text-destructive">{uploadError}</p> : null}
      {state?.error ? <p className="text-[11px] font-semibold text-destructive">{state.error}</p> : null}
      {state?.ok ? <p className="text-[11px] font-bold text-primary">Banner saved</p> : null}
      <Button type="submit" size="sm" loading={busy}>
        Save banner
      </Button>
    </form>
  );
}
