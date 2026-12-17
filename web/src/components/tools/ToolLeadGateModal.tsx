'use client';

import * as React from 'react';
import { Lock, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { pushDataLayerEvent } from '@/lib/analytics';

const STORAGE_KEY = 'bookturfly_tool_lead_verified_v1';

interface StoredLead {
  phone: string;
  turfName?: string;
  at: number;
}

function readStoredLead(): StoredLead | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLead;
    if (typeof parsed?.phone === 'string' && /^\+91[6-9]\d{9}$/.test(parsed.phone)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function useToolLeadGate(toolSlug: string, defaultTurfName = '') {
  const [open, setOpen] = React.useState(false);
  const [actionLabel, setActionLabel] = React.useState('download');
  const pendingActionRef = React.useRef<(() => void) | null>(null);
  const [verifiedLead, setVerifiedLead] = React.useState<StoredLead | null>(null);

  React.useEffect(() => {
    setVerifiedLead(readStoredLead());
  }, []);

  const requireLeadThen = React.useCallback(
    (action: () => void, label = 'download') => {
      pushDataLayerEvent('free_tool_used', { tool_slug: toolSlug, action: label });
      const existing = verifiedLead || readStoredLead();
      if (existing) {
        action();
        return;
      }
      pendingActionRef.current = action;
      setActionLabel(label);
      setOpen(true);
    },
    [toolSlug, verifiedLead]
  );

  const handleVerified = React.useCallback((lead: StoredLead) => {
    setVerifiedLead(lead);
    setOpen(false);
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    if (fn) fn();
  }, []);

  const handleClose = React.useCallback(() => {
    pendingActionRef.current = null;
    setOpen(false);
  }, []);

  const modal = (
    <ToolLeadGateModal
      open={open}
      toolSlug={toolSlug}
      actionLabel={actionLabel}
      defaultTurfName={defaultTurfName}
      onClose={handleClose}
      onVerified={handleVerified}
    />
  );

  return { requireLeadThen, isVerified: Boolean(verifiedLead), modal };
}

export function ToolLeadGateModal({
  open,
  toolSlug,
  actionLabel,
  defaultTurfName = '',
  onClose,
  onVerified,
}: {
  open: boolean;
  toolSlug: string;
  actionLabel: string;
  defaultTurfName?: string;
  onClose: () => void;
  onVerified: (lead: StoredLead) => void;
}) {
  const [phone, setPhone] = React.useState('');
  const [turfName, setTurfName] = React.useState(defaultTurfName);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (defaultTurfName && !turfName) setTurfName(defaultTurfName);
  }, [defaultTurfName, turfName]);

  if (!open) return null;

  const digits = phone.replace(/\D/g, '').slice(-10);
  const validPhone = /^[6-9]\d{9}$/.test(digits);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!validPhone) {
      setError('Enter a valid 10-digit Indian WhatsApp mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/tools/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolSlug,
          whatsappPhone: digits,
          turfName: turfName.trim(),
          actionKind: actionLabel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not save details. Please try again.');
        return;
      }
      const lead: StoredLead = {
        phone: `+91${digits}`,
        turfName: turfName.trim() || undefined,
        at: Date.now(),
      };
      try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(lead));
      } catch {
        // ignore storage quota
      }
      onVerified(lead);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-lead-gate-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4 print:hidden"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
              <Lock className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                Free Turf Owner Export
              </p>
              <h3 id="tool-lead-gate-title" className="font-display text-lg font-bold text-foreground">
                Enter WhatsApp number to {actionLabel}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
          Enter your 10-digit WhatsApp number once to export clean watermarked PDFs, QR posters, and WhatsApp cards across all free tools.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-xs font-semibold text-foreground">WhatsApp Mobile Number *</span>
            <div className="mt-1 flex items-center rounded-xl border border-input bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
              <span className="select-none border-r border-border px-3 text-xs font-bold text-muted-foreground">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                maxLength={10}
                value={digits}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="h-11 w-full bg-transparent px-3 text-base font-semibold tracking-wide text-foreground outline-none sm:text-sm"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-foreground">Turf Name (optional)</span>
            <input
              type="text"
              maxLength={100}
              value={turfName}
              onChange={(e) => setTurfName(e.target.value)}
              placeholder="e.g. Greenlane Turf"
              className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="premium" className="h-12 w-full" loading={submitting}>
            <MessageCircle className="size-4" aria-hidden />
            Continue &amp; {actionLabel}
          </Button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden />
            No spam. Used only to share your free turf launch checklist if requested.
          </p>
        </form>
      </div>
    </div>
  );
}
