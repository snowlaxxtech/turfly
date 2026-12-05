'use client';

import Link from 'next/link';
import { CheckCircle2, Circle } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { safeRedirectPath } from '@/lib/url-safety';
import type { OnboardingData, OnboardingPhoneStatus } from './types';
import { getOnboardingTemplate, templateIdFromData } from './template-catalogue';

export interface SubmittedStateProps {
  data: OnboardingData;
  venueId: string | null;
  phone: OnboardingPhoneStatus;
  email: string;
  emailVerified?: boolean;
  domain: string;
  slug: string;
}

export function SubmittedState({ data, venueId, phone, email, emailVerified, domain, slug }: SubmittedStateProps) {
  const previewPath = slug ? safeRedirectPath(`/t/${slug}`) : null;
  const template = getOnboardingTemplate(templateIdFromData(data));
  const items = [
    ['Identity and location', Boolean(data.business.business_name && data.venue.map_confirmed)],
    ['Mobile verified', phone.verified],
    ['Email verified', emailVerified !== false],
    ['Website address reserved', Boolean(slug)],
    ['Courts, timings and pricing', data.courts.length > 0 && Boolean(data.pricing.weekday_paise)],
    ['Photos and branding', Boolean(data.assets.cover_image)],
    [`Website template (${template.name})`, Boolean(template.id)],
    ['Declarations', Boolean(data.declarations?.accurate && data.declarations?.photo_rights && data.declarations?.terms)],
    ['Admin review', false],
    ['Public website', false],
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <CheckCircle2 className="size-6" aria-hidden />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Submitted for review</h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {data.venue.venue_name || 'Your venue'} is now in the BookTurfly review queue. The public website is not live yet; it
            becomes visible after approval and an active subscription entitlement.
          </p>
          <div className="mt-3 rounded-xl border border-border bg-muted/60 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Your reserved subdomain</p>
            <p className="mt-0.5 break-all font-mono text-xs font-bold text-primary">
              {slug ? `https://${slug}.${domain}` : 'Website address pending'}
            </p>
            {previewPath ? (
              <p className="mt-1 text-[10px] text-muted-foreground">
                Staff preview while under review: <span className="font-mono">{previewPath}</span>
              </p>
            ) : null}
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Login contact: {email || 'no email on this account'}
            {emailVerified === false ? ' (email not verified)' : ''}
          </p>
          <ul className="mt-5 space-y-2">
            {items.map(([label, done]) => (
              <li key={String(label)} className="flex items-center gap-2 text-xs">
                {done ? (
                  <CheckCircle2 className="size-4 text-primary" aria-hidden />
                ) : (
                  <Circle className="size-4 text-muted-foreground/40" aria-hidden />
                )}
                <span className={done ? 'font-semibold text-foreground' : 'text-muted-foreground'}>{label}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <ButtonLink href="/owner/dashboard" className="h-11">
              Go to owner dashboard
            </ButtonLink>
            {venueId ? (
              <ButtonLink href={`/owner/venues/${venueId}/payments/setup`} variant="outline" className="h-11">
                Connect Razorpay UPI
              </ButtonLink>
            ) : null}
            {venueId ? (
              <ButtonLink href={`/owner/venues/${venueId}/website`} variant="outline" className="h-11">
                Website settings
              </ButtonLink>
            ) : null}
            {venueId ? (
              <ButtonLink href={`/owner/venues/${venueId}/review-requests`} variant="outline" className="h-11">
                Review requests
              </ButtonLink>
            ) : null}
            {previewPath ? (
              <ButtonLink href={previewPath} variant="outline" className="h-11">
                Staff preview
              </ButtonLink>
            ) : null}
          </div>
          <div className="mt-6 rounded-xl border border-border bg-background p-4 text-[11px] leading-relaxed text-muted-foreground">
            <p className="font-bold text-foreground">What happens next</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>BookTurfly reviews the address, photos, courts, hours, pricing and template.</li>
              <li>If changes are needed, the venue returns to your dashboard with review notes.</li>
              <li>After approval, the public page becomes visible only when the venue is entitled.</li>
              <li>Online payments stay off until the gateway and venue merchant KYC are active; pay at venue is available.</li>
            </ol>
          </div>
          {!phone.verified ? (
            <p className="mt-3 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              Mobile verification was pending at submission. If review asks for it,{' '}
              <Link href="/owner/verify-mobile" className="underline">
                verify your mobile
              </Link>
              .
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
