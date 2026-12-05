'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import type { ReadinessCheck, StepValidationResult } from '@/lib/onboarding/steps';
import { cn } from '@/lib/utils';
import { Checkbox, FormSection } from './field-kit';
import { InlineMobileVerify } from './InlineMobileVerify';
import { PreviewSheetButton } from './PreviewSurfaces';
import { type RazorpayConnectionSummary } from '@/components/owner/RazorpayConnectCard';
import {
  RazorpayOnboardingCard,
  type RazorpayAggregatorSummary,
} from '@/components/owner/RazorpayOnboardingCard';
import type { OnboardingData, OnboardingPhoneStatus } from './types';
import { getOnboardingTemplate, templateIdFromData } from './template-catalogue';

export interface ReviewPublishStepProps {
  data: OnboardingData;
  update: (group: string, patch: Record<string, any>) => void;
  checks: ReadinessCheck[];
  readiness: StepValidationResult;
  phone: OnboardingPhoneStatus;
  onPhoneVerified?: (phone: string) => void;
  email: string;
  emailVerified?: boolean;
  domain: string;
  venueId?: string | null;
  onlinePaymentsEnabled: boolean;
  paymentAccountStatus: string | null;
  razorpayConnection?: RazorpayConnectionSummary;
  razorpayOAuthConfigured?: boolean;
  razorpayAggregatorAccount?: RazorpayAggregatorSummary;
  razorpayAggregatorConfigured?: boolean;
  submitAttempted: boolean;
  onFix: (step: number) => void;
}

export function ReviewPublishStep({
  data,
  update,
  checks,
  readiness,
  phone,
  onPhoneVerified,
  email,
  emailVerified,
  domain,
  venueId,
  onlinePaymentsEnabled,
  paymentAccountStatus,
  razorpayConnection,
  razorpayOAuthConfigured = false,
  razorpayAggregatorAccount,
  razorpayAggregatorConfigured = false,
  submitAttempted,
  onFix,
}: ReviewPublishStepProps) {
  const [showMobileVerify, setShowMobileVerify] = React.useState(false);
  const template = getOnboardingTemplate(templateIdFromData(data));
  const declarations = [
    {
      key: 'accurate',
      label: 'I confirm the business, venue, location and pricing details are accurate and I am authorised to submit this venue.',
    },
    {
      key: 'photo_rights',
      label: 'I own or have permission to publish the photos and logo I uploaded.',
    },
    {
      key: 'terms',
      label:
        'I understand BookTurfly reviews the venue before publication, and that public visibility also depends on an active subscription entitlement.',
    },
  ] as const;

  return (
    <div className="space-y-4">
      <FormSection
        id="review-summary"
        eyebrow="Your venue"
        title="Public summary"
        description="This is what players will recognise. Submission sends the venue to review; it does not publish it."
        action={<PreviewSheetButton data={data} domain={domain} templateId={template.id} className="xl:hidden" />}
      >
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-foreground">{data.venue.venue_name || 'Your venue'}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {[data.venue.locality, data.venue.city, data.venue.pincode].filter(Boolean).join(', ') || 'Location not set'}
              </p>
            </div>
            <Badge variant="warn">submits for review</Badge>
          </div>
          <p className="mt-1 break-all text-[11px] font-bold text-primary">
            {data.slug ? `${data.slug}.${domain}` : 'Website address not set'}
          </p>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            Sports: {data.sports.length ? data.sports.join(', ') : 'none selected'} - {data.courts.length} court(s) - from{' '}
            {formatPaiseToRupees(Number(data.pricing.weekday_paise) || 0)}/hour - template: {template.name}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            Contact: {phone.verified ? phone.phone || 'verified mobile' : 'mobile not verified'} /{' '}
            {email || 'no login email'}
            {emailVerified === false ? ' (email not verified)' : ''}
          </p>
        </div>
      </FormSection>

      <FormSection
        id="review-readiness"
        eyebrow="Readiness"
        title="Required checks before submission"
        description="Each check must pass before the venue can enter the review queue."
      >
        <ul className="space-y-1.5">
          {checks.map((check) => (
            <li
              key={check.key}
              className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-border/70 px-2 py-1.5"
            >
              {check.ok ? (
                <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0 text-muted-foreground/50" aria-hidden />
              )}
              <span
                className={cn(
                  'min-w-0 flex-1 text-[11px]',
                  check.ok ? 'font-semibold text-foreground' : 'text-muted-foreground',
                )}
              >
                {check.label}
              </span>
              {!check.ok ? (
                check.key === 'mobile' ? (
                  <button
                    type="button"
                    id="verify-mobile"
                    onClick={() => setShowMobileVerify((v) => !v)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-primary/5 px-3 text-xs font-bold text-primary hover:bg-primary/10"
                  >
                    {showMobileVerify ? 'Hide' : 'Verify mobile'}
                  </button>
                ) : check.key === 'email' ? (
                  <Link
                    href="/owner/verify-email"
                    id="verify-email"
                    className="inline-flex min-h-11 items-center rounded-lg border border-border px-2 text-[10px] font-bold text-primary"
                  >
                    Verify email
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (check.key === 'declarations') {
                        document.getElementById('declaration_accurate')?.focus();
                      } else {
                        onFix(check.step);
                      }
                    }}
                    className="min-h-11 rounded-lg border border-border px-2 text-[10px] font-bold text-foreground"
                  >
                    Fix
                  </button>
                )
              ) : (
                <span className="text-[10px] font-bold text-primary">Ready</span>
              )}
            </li>
          ))}
        </ul>
        {!phone.verified && showMobileVerify ? (
          <InlineMobileVerify
            currentPhone={phone.phone}
            verified={phone.verified}
            onVerified={(verifiedPhone) => {
              onPhoneVerified?.(verifiedPhone);
              setShowMobileVerify(false);
            }}
            onClose={() => setShowMobileVerify(false)}
          />
        ) : null}
        {!phone.verified && !showMobileVerify ? (
          <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            Mobile verification is required before submission.{' '}
            <button type="button" onClick={() => setShowMobileVerify(true)} className="underline">
              Verify right here
            </button>
          </p>
        ) : null}
        {emailVerified === false ? (
          <p className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
            Email verification is required before submission.{' '}
            <Link href="/owner/verify-email" className="underline">
              Verify email now
            </Link>
          </p>
        ) : null}
      </FormSection>

      <FormSection
        id="review-payment"
        eyebrow="How players pay"
        title="Payment setup (Pay at venue + Razorpay UPI)"
        description="Pay at venue works immediately after approval. Connect Razorpay below to accept direct UPI Intent and Dynamic UPI QR payments straight into your own bank account (optional during onboarding - you can also connect later from Payments)."
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-3">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-xs font-bold text-foreground">Pay at venue - ready immediately</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                Players can book slots online and pay by cash or UPI at your turf counter once your venue is approved.
              </p>
            </div>
          </div>

          {venueId ? (
            <RazorpayOnboardingCard
              venueId={venueId}
              canEdit
              returnTo="/owner/onboarding"
              oauthConfigured={razorpayOAuthConfigured}
              aggregatorConfigured={razorpayAggregatorConfigured}
              oauthConnection={razorpayConnection ?? { status: 'disconnected', razorpayAccountId: null }}
              aggregatorAccount={
                razorpayAggregatorAccount ?? {
                  status: 'not_started',
                  razorpayAccountId: null,
                  razorpayProductId: null,
                  legalBusinessName: null,
                  beneficiaryName: null,
                  bankAccountLast4: null,
                  bankIfsc: null,
                  requirements: [],
                  onboardingUrl: null,
                  updatedAt: null,
                }
              }
              prefill={{
                businessName: data.venue.venue_name || data.business.business_name || '',
                ownerName: data.business.owner_name || '',
                email: email || '',
                phone: data.venue.contact_phone || data.business.contact_phone || phone.phone || '',
                street: data.venue.address_line || '',
                city: data.venue.city || '',
                state: data.venue.state || '',
                postalCode: data.venue.pincode || '',
              }}
              optionalBadge
            />
          ) : (
            <div className="flex items-start gap-2 rounded-lg border border-border p-3">
              <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div>
                <p className="text-xs font-bold text-foreground">Razorpay UPI Intent &amp; Dynamic QR</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                  Save Step 1 (Turf name &amp; location) first to connect your Razorpay account for direct UPI settlements.
                </p>
              </div>
            </div>
          )}

          {data.policies.payment_policy !== 'pay_at_venue' && !onlinePaymentsEnabled ? (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.07] p-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              Your saved preference is {data.policies.payment_policy.replace(/_/g, ' ')}. Connect Razorpay above to enable UPI checkout, or players will pay at the venue until connected
              {paymentAccountStatus ? ` (KYC: ${paymentAccountStatus.replace(/_/g, ' ')})` : ''}.{' '}
              <button
                type="button"
                onClick={() => update('policies', { payment_policy: 'pay_at_venue' })}
                className="font-bold underline"
              >
                Use pay at venue for now
              </button>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        id="review-declarations"
        eyebrow="Confirm"
        title="Declarations"
        description="These declarations are required for every venue submission."
      >
        <div className="grid gap-2">
          {declarations.map((declaration) => (
            <Checkbox
              key={declaration.key}
              id={`declaration_${declaration.key}`}
              checked={Boolean(data.declarations?.[declaration.key])}
              onChange={(checked) => update('declarations', { [declaration.key]: checked })}
              invalid={submitAttempted && !data.declarations?.[declaration.key]}
            >
              {declaration.label}
            </Checkbox>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="font-display text-sm font-bold text-foreground">Save draft or submit for review</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Save draft keeps the venue private and lets you return later. Submit for review sends it to the BookTurfly team. It is
            not public until approved and entitled, and online payments remain off until the gateway and merchant KYC are
            active.
          </p>
          <p className="mt-2 text-[10px] font-semibold text-muted-foreground">
            {readiness.ok
              ? 'All required checks are complete. Use the Submit for review button below.'
              : readiness.message || 'Complete the remaining checks before submitting.'}
          </p>
        </div>
      </FormSection>
    </div>
  );
}
