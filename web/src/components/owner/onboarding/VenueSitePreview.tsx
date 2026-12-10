'use client';

import * as React from 'react';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { VenueThemeScope } from '@/components/venue/VenueThemeScope';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { isSlugValid } from '@/lib/slug';
import { isSafePublicImageUrl, safeRedirectPath } from '@/lib/url-safety';
import { cn } from '@/lib/utils';
import type { OnboardingData } from './types';
import { SPORT_LABELS } from './constants';
import { getOnboardingTemplate, templateIdFromData } from './template-catalogue';

export interface VenueSitePreviewProps {
  data: OnboardingData;
  domain: string;
  templateId?: string;
  device?: 'desktop' | 'mobile';
  className?: string;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function VenueSitePreview({ data, domain, templateId, device = 'desktop', className }: VenueSitePreviewProps) {
  const template = getOnboardingTemplate(templateId || templateIdFromData(data));
  const assets = isRecord(data.assets) ? data.assets : {};
  const venue = isRecord(data.venue) ? data.venue : {};
  const branding = isRecord(data.branding) ? data.branding : {};
  const pricing = isRecord(data.pricing) ? data.pricing : {};

  const safeCover =
    typeof assets.cover_image === 'string' && isSafePublicImageUrl(assets.cover_image) ? assets.cover_image : '';
  const safeLogo = typeof assets.logo_url === 'string' && isSafePublicImageUrl(assets.logo_url) ? assets.logo_url : '';
  const gallery = Array.isArray(assets.gallery_images)
    ? assets.gallery_images.filter((image: unknown) => typeof image === 'string' && isSafePublicImageUrl(image)).slice(0, 4)
    : [];

  const venueName = text(venue.venue_name) || 'Your venue';
  const locality = [text(venue.locality), text(venue.city)].filter(Boolean).join(', ');
  const sports = Array.isArray(data.sports) ? data.sports.filter((sport) => typeof sport === 'string') : [];
  const courts = Array.isArray(data.courts) ? data.courts : [];
  const hours = Array.isArray(data.hours) ? data.hours : [];
  const openDays = hours.filter((hour) => isRecord(hour) && hour.closed !== true).length;
  const slug = typeof data.slug === 'string' && isSlugValid(data.slug) ? data.slug : '';
  const previewPath = slug ? safeRedirectPath(`/t/${slug}`) : null;
  const price = formatPaiseToRupees(Number(pricing.weekday_paise) || 0);
  const description = text(venue.description);
  const established = text(venue.established_year);
  const templateBranding = {
    ...branding,
    theme: template.themeId,
    accent: typeof branding.accent === 'string' && branding.accent ? branding.accent : template.accent,
    logoUrl: safeLogo,
    heroImage: safeCover,
    gallery,
    layout: template.layout,
  };

  const heroContent = (
    <>
      <p className="text-[9px] font-black uppercase tracking-[0.2em] opacity-70">
        {locality || 'Your locality'}
      </p>
      <p className="mt-1 font-display text-2xl font-bold leading-[0.95] tracking-tight">{venueName}</p>
      <p className="mt-1.5 text-[10px] font-semibold opacity-80">
        {sports.length
          ? sports.slice(0, 3).map((sport) => SPORT_LABELS[sport] || sport).join(' / ')
          : 'Sports appear here'}
      </p>
    </>
  );

  return (
    <div className={cn('mx-auto w-full', device === 'mobile' ? 'sm:max-w-[360px]' : 'max-w-none', className)}>
      <div
        className={cn(
          'overflow-hidden border bg-card shadow-sm',
          device === 'mobile'
            ? 'rounded-2xl border-border sm:rounded-[2rem] sm:border-[6px] sm:border-[#1a2420] sm:shadow-xl'
            : 'rounded-2xl border-border',
        )}
        role="group"
        aria-label={`Website preview for ${venueName}`}
      >
        {device === 'mobile' ? (
          <>
            <div className="hidden h-5 items-center justify-between bg-[#0a100d] px-4 text-[7px] font-bold text-white/50 sm:flex">
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-current" aria-hidden /> 5G
                <span className="ml-1 h-2 w-4 rounded-sm border border-current" aria-hidden />
              </span>
            </div>
            <div className="flex h-6 items-center gap-2 border-b border-white/10 bg-[#0d1712] px-3 text-[8px] font-semibold text-white/40">
              <span className="size-1.5 rounded-full bg-[#c9f16c]" aria-hidden />
              <span className="truncate">{slug ? `${slug}.${domain}` : `your-venue.${domain}`}</span>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-3 py-2">
            <span className="flex gap-1" aria-hidden>
              <span className="size-2 rounded-full bg-destructive/50" />
              <span className="size-2 rounded-full bg-amber-500/50" />
              <span className="size-2 rounded-full bg-primary/50" />
            </span>
            <span className="min-w-0 flex-1 truncate rounded-md bg-background px-2 py-1 text-[9px] font-semibold text-muted-foreground">
              {slug ? `${slug}.${domain}` : `your-venue.${domain}`}
            </span>
            <span className="hidden rounded-full border border-border px-2 py-0.5 text-[8px] font-bold text-muted-foreground sm:inline">
              {template.name}
            </span>
          </div>
        )}

        <VenueThemeScope branding={templateBranding} className="bg-background text-foreground">
          <div className="max-h-[560px] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between gap-2 px-3 pt-3">
              <div className="flex min-w-0 items-center gap-1.5">
                {safeLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={safeLogo} alt="" className="size-6 rounded-md bg-white object-contain p-0.5" />
                ) : (
                  <span className="grid size-6 place-items-center rounded-md bg-primary text-[9px] font-black text-primary-foreground">
                    {venueName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="truncate font-display text-[11px] font-bold">{venueName}</span>
              </div>
              <span className="shrink-0 rounded-full bg-foreground px-2.5 py-1 text-[8px] font-bold text-background">
                Book a slot
              </span>
            </div>

            {template.hero === 'photo' ? (
              <div className="relative mt-3 h-40 overflow-hidden">
                {safeCover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={safeCover} alt="" className="size-full object-cover" />
                ) : (
                  <div className="size-full bg-[var(--venue-hero-background)]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 text-white">{heroContent}</div>
              </div>
            ) : null}

            {template.hero === 'split' ? (
              <div className="mt-3 grid gap-3 px-3 sm:grid-cols-[1.1fr_0.9fr] sm:items-center">
                <div className="py-2">{heroContent}</div>
                <div className="relative min-h-32 overflow-hidden rounded-xl bg-muted">
                  {safeCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={safeCover} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="grid size-full min-h-32 place-items-center text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Cover photo
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {template.hero === 'type' ? (
              <div className="px-4 pb-3 pt-6">
                <p className="text-[8px] font-black uppercase tracking-[0.22em] text-primary">
                  {locality || 'Your locality'}
                </p>
                <p className="mt-2 font-display text-4xl font-bold leading-[0.82] tracking-tight text-foreground">
                  {venueName}
                </p>
                <p className="mt-2 max-w-[28ch] text-[10px] leading-relaxed text-muted-foreground">
                  {description || 'Your venue description appears here.'}
                </p>
                {safeCover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={safeCover} alt="" className="mt-4 h-24 w-full rounded-xl object-cover" />
                ) : null}
              </div>
            ) : null}

            {template.hero === 'editorial' ? (
              <div className="mx-3 mt-4 border-y border-border px-1 py-4">
                <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-primary">
                  {established ? `Est. ${established}` : 'Your venue'} / {text(venue.city) || 'Your city'}
                </p>
                <p className="mt-2 font-serif text-3xl font-bold leading-none text-foreground">
                  {venueName}
                  <span className="block font-normal italic text-primary">{sports.length ? SPORT_LABELS[sports[0]] || sports[0] : 'Your game'}</span>
                </p>
                <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">
                  {description || 'Your venue description appears here.'}
                </p>
              </div>
            ) : null}

            <div className="space-y-2 px-3 py-3">
              <div className="flex flex-wrap gap-1">
                {sports.slice(0, 4).map((sport) => (
                  <span key={sport} className="rounded-full bg-muted px-2 py-0.5 text-[8px] font-bold text-muted-foreground">
                    {SPORT_LABELS[sport] || sport}
                  </span>
                ))}
                {sports.length === 0 ? (
                  <span className="text-[9px] text-muted-foreground">Sports appear here</span>
                ) : null}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <div className="rounded-lg bg-muted px-2 py-1.5">
                  <p className="text-[7px] font-black uppercase tracking-[0.1em] text-muted-foreground">From</p>
                  <p className="text-[11px] font-black text-foreground">
                    {price}
                    <span className="text-[7px] font-bold text-muted-foreground">/hr</span>
                  </p>
                </div>
                <div className="rounded-lg bg-muted px-2 py-1.5">
                  <p className="text-[7px] font-black uppercase tracking-[0.1em] text-muted-foreground">Courts</p>
                  <p className="text-[11px] font-black text-foreground">{courts.length || 0}</p>
                </div>
                <div className="rounded-lg bg-muted px-2 py-1.5">
                  <p className="text-[7px] font-black uppercase tracking-[0.1em] text-muted-foreground">Hours</p>
                  <p className="text-[9px] font-black leading-tight text-foreground">
                    {openDays === 0 ? 'Add hours' : openDays === 7 ? 'Daily' : `${openDays} days`}
                  </p>
                </div>
              </div>

              {description ? (
                <p className="line-clamp-3 text-[9px] leading-relaxed text-muted-foreground">{description}</p>
              ) : null}

              {gallery.length ? (
                <div className="grid grid-cols-4 gap-1">
                  {gallery.map((image: string, index: number) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${image}-${index}`}
                      src={image}
                      alt=""
                      className="aspect-square w-full rounded-md object-cover"
                    />
                  ))}
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-2">
                <span className="flex min-w-0 items-center gap-1 text-[8px] font-semibold text-muted-foreground">
                  <MapPin className="size-3 shrink-0" aria-hidden />
                  <span className="truncate">{locality || 'Add your address'}</span>
                </span>
                <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-[8px] font-black text-primary-foreground">
                  Check availability
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[8px] text-muted-foreground">
              <span className="truncate">{slug ? `${slug}.${domain}` : `your-venue.${domain}`}</span>
              <span className="shrink-0 font-bold">Powered by BookTurfly</span>
            </div>
          </div>
        </VenueThemeScope>
      </div>

      <p className="mt-2 text-center text-[10px] font-semibold text-muted-foreground">
        Live preview using your entered details. The public site stays hidden until approval and entitlement.
      </p>
      {previewPath ? (
        <p className="mt-1 text-center text-[10px] text-muted-foreground">
          <Link href={previewPath} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline">
            Open staff preview
          </Link>
        </p>
      ) : null}
    </div>
  );
}
