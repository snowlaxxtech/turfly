'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Copy, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { createPrebuiltTurfAction, type PrebuiltVenueActionState } from './actions';

export default function PrebuiltTurfPage() {
  const [state, action, pending] = React.useActionState<PrebuiltVenueActionState | null, FormData>(
    createPrebuiltTurfAction,
    null
  );
  const [copied, setCopied] = React.useState(false);

  async function copyUrl() {
    if (!state?.claimUrl) return;
    try {
      await navigator.clipboard.writeText(state.claimUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            href="/platform-admin/venues"
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to Venues
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground">
            Create Pre-Built Turf &amp; Claim Link
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Spin up a live unclaimed turf website with courts, hours, and pricing, then send the owner a 1-click claim URL.
          </p>
        </div>
      </div>

      {state?.ok && state.claimUrl ? (
        <div className="space-y-3 rounded-2xl border border-primary/35 bg-primary/[0.06] p-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="size-4" aria-hidden /> Pre-Built Turf Live &amp; Ready to Claim
          </p>
          <p className="text-xs text-muted-foreground">
            Send this 7-day single-use ownership transfer link to the turf owner{state.emailSent ? ' (invitation email sent)' : ''}:
          </p>
          <code className="block break-all rounded-xl border border-border bg-card px-3 py-2.5 font-mono text-xs text-foreground">
            {state.claimUrl}
          </code>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyUrl}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? 'Copied Claim Link' : 'Copy Claim Link'}
            </button>
            {state.slug ? (
              <a
                href={`/t/${state.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground"
              >
                <ExternalLink className="size-3.5" /> Preview Turf Site
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <form action={action} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Turf Name *</span>
            <input name="name" required placeholder="e.g. Greenlane Arena" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Subdomain Slug *</span>
            <input name="slug" required placeholder="e.g. greenlane-arena" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">City *</span>
            <input name="city" required placeholder="e.g. Thane" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Locality / Area</span>
            <input name="locality" placeholder="e.g. Ghodbunder Road" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Owner WhatsApp Phone</span>
            <input name="phone" placeholder="+919876543210" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Owner Email (auto-sends invite)</span>
            <input name="invited_email" type="email" placeholder="owner@turf.in" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Primary Sport</span>
            <select name="sport" defaultValue="box-cricket" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm">
              <option value="box-cricket">Box Cricket</option>
              <option value="football-5">Football 5v5</option>
              <option value="football-7">Football 7v7</option>
              <option value="pickleball">Pickleball</option>
              <option value="badminton">Badminton</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-foreground">Courts</span>
              <input name="court_count" type="number" min={1} max={6} defaultValue={2} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-foreground">Rate (₹/hr)</span>
              <input name="price_rupees" type="number" min={200} step={100} defaultValue={1000} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
            </label>
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-semibold text-foreground">Cover Photo URL (optional)</span>
          <input name="cover_image" type="url" placeholder="https://media.bookturfly.in/..." className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
        </label>

        {state?.error ? (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Create Pre-Built Turf &amp; Generate Claim Link
        </button>
      </form>
    </div>
  );
}
