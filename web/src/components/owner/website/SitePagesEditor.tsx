'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { saveSitePages, type WebsiteActionState } from '@/app/owner/website-actions';
import { Button } from '@/components/ui/Button';
import {
  VENUE_SITE_PAGE_IDS,
  VENUE_SITE_PAGE_LABELS,
} from '@/lib/venue-site/pages';
import type { VenueSitePageId } from '@/lib/domain';

const PAGE_DESCRIPTIONS: Record<VenueSitePageId, string> = {
  about: 'The venue story, highlights and essentials.',
  facilities: 'Amenities such as parking, lights and changing rooms.',
  courts: 'Active courts, sports and opening hours.',
  pricing: 'The rate card and how prices are confirmed.',
  offers: 'Current offers with their valid-until dates.',
  gallery: 'Photos published by the venue.',
  location: 'Address, directions, hours and parking notes.',
  faq: 'Owner-written answers to common questions.',
  policies: 'Cancellation, refund, rain and payment policy.',
  terms: 'Venue booking rules, conduct and equipment terms.',
  privacy: 'How player booking contact details are handled.',
  contact: 'Phone, email, WhatsApp and address.',
};

export function SitePagesEditor({
  venueId,
  enabled,
}: {
  venueId: string;
  enabled: VenueSitePageId[];
}) {
  const [state, action, pending] = useActionState(
    async (_: WebsiteActionState | null, formData: FormData) => saveSitePages(null, formData),
    null,
  );
  const [selected, setSelected] = React.useState<VenueSitePageId[]>(enabled);
  const selectedSet = new Set(selected);

  const toggle = (id: VenueSitePageId, checked: boolean) => {
    setSelected((current) =>
      checked ? [...current.filter((entry) => entry !== id), id] : current.filter((entry) => entry !== id),
    );
  };

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <h2 className="font-display text-sm font-bold text-foreground">Website pages</h2>
        <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
          Home is always on. Enable the extra pages that have content. Each page is blocked when it is
          switched off.
        </p>
      </div>
      <input type="hidden" name="venue_id" value={venueId} />

      <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2">
        <div>
          <p className="text-xs font-semibold text-foreground">Home</p>
          <p className="text-[10px] text-muted-foreground">Main venue page with hero, availability and contact.</p>
        </div>
        <span className="rounded-full border border-border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          Always on
        </span>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {VENUE_SITE_PAGE_IDS.map((id) => {
          const checked = selectedSet.has(id);
          return (
            <li key={id}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-background px-3 py-2.5 transition-colors hover:border-primary/40">
                <input
                  type="checkbox"
                  name="enabled"
                  value={id}
                  checked={checked}
                  onChange={(event) => toggle(id, event.target.checked)}
                  className="mt-0.5 size-4 rounded border-border"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-foreground">
                    {VENUE_SITE_PAGE_LABELS[id]}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
                    {PAGE_DESCRIPTIONS[id]}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {state?.error ? <p className="text-[11px] font-semibold text-destructive">{state.error}</p> : null}
      {state?.ok ? <p className="text-[11px] font-bold text-primary">Page settings saved</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Save pages
      </Button>
    </form>
  );
}
