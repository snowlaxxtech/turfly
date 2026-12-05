'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ExternalLink, MessageCircle, QrCode, SkipForward, Ban, Copy, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  REVIEW_LANGUAGES,
  buildReviewMessage,
  maskPhone,
  resolveReviewUrl,
  reviewEligibilityLabel,
  reviewTemplate,
  type ReviewLanguage,
} from '@/lib/reviews';
import { recordReviewOpened, recordReviewStatus, saveReviewSettings } from '@/app/owner/review-actions';
import { getReviewEmailDeliveryState } from '@/app/owner/venue-actions';

interface EligiblePlayer {
  booking_id: string;
  customer_name: string;
  customer_phone: string;
  sport_slug: string | null;
  resource_name: string | null;
  starts_at: string;
  ends_at: string;
  google_review_url: string | null;
  preferred_language: ReviewLanguage;
}

export default function ReviewRequestsManager({
  venueId,
  settings,
  eligible,
  recent,
  reviewUrl: initialReviewUrl,
  qrDataUrl,
  moduleReady,
}: {
  venueId: string;
  settings: any | null;
  eligible: EligiblePlayer[];
  recent: any[];
  reviewUrl: string | null;
  qrDataUrl: string | null;
  moduleReady: boolean;
}) {
  const [language, setLanguage] = React.useState<ReviewLanguage>((settings?.default_language as ReviewLanguage) || 'en');
  const [template, setTemplate] = React.useState(() => (settings?.templates?.[settings?.default_language || 'en'] as string) || reviewTemplate('en'));
  const [queue, setQueue] = React.useState(eligible);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [lastUrl, setLastUrl] = React.useState('');
  const [lastMessage, setLastMessage] = React.useState('');
  const [sentCount, setSentCount] = React.useState(0);
  const [saveState, saveAction, saving] = useActionState(async (_: unknown, formData: FormData) => saveReviewSettings(null, formData), null as any);
  const [emailState, setEmailState] = React.useState<{ configured: boolean; implemented: boolean } | null>(null);

  React.useEffect(() => {
    setTemplate((settings?.templates?.[language] as string) || reviewTemplate(language));
  }, [language, settings]);

  React.useEffect(() => {
    let cancelled = false;
    getReviewEmailDeliveryState()
      .then((result) => {
        if (!cancelled) setEmailState({ configured: result.configured, implemented: result.implemented });
      })
      .catch(() => {
        if (!cancelled) setEmailState({ configured: false, implemented: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUrl = resolveReviewUrl({
    googleReviewUrl: settings?.google_review_url,
    placeId: settings?.place_id,
  }).url || initialReviewUrl;

  const preview = buildReviewMessage(language, {
    customerName: 'Rahul Sharma',
    venueName: 'Your venue',
    sport: 'football',
    resourceName: 'Turf 1',
    date: 'Today',
    reviewUrl: currentUrl || 'https://g.page/r/your-venue/review',
  }, template);

  async function send(player: EligiblePlayer) {
    setError('');
    setBusyId(player.booking_id);
    try {
      const result = await recordReviewOpened(venueId, player.booking_id, language);
      if (result.error) {
        setError(result.error);
        return;
      }
      setLastUrl(result.url || '');
      setLastMessage(result.message || '');
      setSentCount((count) => count + 1);
      setQueue((items) => items.filter((item) => item.booking_id !== player.booking_id));
      if (result.url) window.open(result.url, '_blank', 'noopener,noreferrer');
    } finally {
      setBusyId(null);
    }
  }

  async function status(player: EligiblePlayer, next: 'marked_sent' | 'skipped' | 'opted_out') {
    setError('');
    setBusyId(player.booking_id);
    try {
      const result = await recordReviewStatus(venueId, player.booking_id, next);
      if (result.error) {
        setError(result.error);
        return;
      }
      setQueue((items) => items.filter((item) => item.booking_id !== player.booking_id));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Ready now" value={queue.length} />
        <Stat label="Link opened" value={recent.filter((r) => r.status === 'link_opened').length} />
        <Stat label="This session" value={sentCount} />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-foreground">Email review requests</h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
              {emailState === null
                ? 'Checking whether an email provider is configured on the server...'
                : emailState.configured
                  ? 'An email provider is configured, but review-request email delivery is not implemented yet. Use the WhatsApp flow below.'
                  : 'Email delivery needs SMTP/email provider. No email review request can be sent until that server configuration exists.'}
            </p>
          </div>
          <span className="rounded-full border border-border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {emailState?.configured ? 'Provider configured' : 'Not configured'}
          </span>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-[11px] font-semibold text-muted-foreground">
          <input type="checkbox" disabled className="size-4 rounded border-input" />
          Send review requests by email (not available)
        </label>
      </div>

      {error && <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[11px] font-semibold text-destructive"><AlertCircle className="mr-1 inline size-3.5" /> {error}</p>}
      {lastUrl && (
        <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3 text-[11px] font-semibold text-foreground">
          WhatsApp link opened. If your browser blocked the tab, <a className="text-primary underline" href={lastUrl} target="_blank" rel="noopener noreferrer">open it here</a>.
          {lastMessage && <button type="button" onClick={() => navigator.clipboard.writeText(lastMessage)} className="ml-2 inline-flex items-center gap-1 text-primary"><Copy className="size-3" /> Copy message</button>}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-4">
        <h2 className="font-display text-sm font-bold text-foreground">Google review link & eligibility</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Only Google-owned HTTPS links are accepted. Requests are sent only after the slot ends and never to opted-out numbers.</p>
        <form action={saveAction as any} className="mt-3 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="venue_id" value={venueId} />
          <div className="sm:col-span-2 flex items-center gap-2">
            <input id="review-enabled" type="checkbox" name="enabled" defaultChecked={Boolean(settings?.enabled)} className="size-4 accent-emerald-600" />
            <Label htmlFor="review-enabled">Enable review requests for this venue</Label>
          </div>
          <div className="sm:col-span-2"><Label htmlFor="review-url">Google review link</Label><Input id="review-url" name="google_review_url" defaultValue={settings?.google_review_url || ''} placeholder="https://g.page/r/…/review" /></div>
          <div><Label htmlFor="place-id">Or Google Place ID</Label><Input id="place-id" name="place_id" defaultValue={settings?.place_id || ''} placeholder="ChIJ…" /></div>
          <div><Label htmlFor="review-language">Default language</Label><select id="review-language" name="default_language" value={language} onChange={(event) => setLanguage(event.target.value as ReviewLanguage)} className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm">{REVIEW_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></div>
          <div><Label htmlFor="delay-hours">Send delay (hours)</Label><Input id="delay-hours" name="delay_hours" type="number" min={0} max={720} defaultValue={settings?.delay_hours ?? 2} /></div>
          <div><Label htmlFor="window-days">Eligible window (days)</Label><Input id="window-days" name="window_days" type="number" min={1} max={90} defaultValue={settings?.window_days ?? 14} /></div>
          <div><Label htmlFor="cooldown-days">Customer cooldown (days)</Label><Input id="cooldown-days" name="cooldown_days" type="number" min={0} max={3650} defaultValue={settings?.cooldown_days ?? 60} /></div>
          <div className="sm:col-span-2"><Label htmlFor="review-template">Message template</Label><Textarea id="review-template" name="template_custom" value={template} onChange={(event) => setTemplate(event.target.value)} rows={6} className="font-mono text-[11px]" /><p className="mt-1 text-[10px] text-muted-foreground">Variables: {'{customer_first_name}'} {'{venue_name}'} {'{sport}'} {'{resource_name}'} {'{date}'} {'{review_link}'}</p></div>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!moduleReady} loading={saving}>Save review settings</Button>
            {currentUrl && <a href={currentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold"><ExternalLink className="size-3.5" /> Test link</a>}
            {saveState?.error && <span className="text-[11px] font-semibold text-destructive">{saveState.error}</span>}
            {saveState?.ok && <span className="text-[11px] font-bold text-primary">Settings saved</span>}
          </div>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-foreground">Ready players</h2>
            <Button type="button" size="sm" variant="outline" onClick={() => setQueue((items) => [...items.slice(1), ...items.slice(0, 1)])}><SkipForward /> Next player</Button>
          </div>
          {queue.length === 0 && <p className="rounded-2xl border border-dashed border-border py-12 text-center text-xs text-muted-foreground">No eligible players right now. Requests appear after a confirmed booking ends and the delay has passed.</p>}
          {queue.map((player) => (
            <div key={player.booking_id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-foreground">{player.customer_name}</p>
                  <p className="text-[11px] text-muted-foreground">{maskPhone(player.customer_phone)} · {player.sport_slug || 'sport'} · {player.resource_name || 'court'}</p>
                  <p className="text-[10px] text-muted-foreground">Played {new Date(player.ends_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</p>
                </div>
                <Badge>Ready</Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button type="button" size="sm" disabled={!currentUrl || busyId === player.booking_id} loading={busyId === player.booking_id} onClick={() => send(player)}><MessageCircle /> Send on WhatsApp</Button>
                <Button type="button" size="sm" variant="outline" disabled={busyId === player.booking_id} onClick={() => status(player, 'marked_sent')}><CheckCircle2 /> Mark sent</Button>
                <Button type="button" size="sm" variant="ghost" disabled={busyId === player.booking_id} onClick={() => status(player, 'skipped')}><SkipForward /> Skip</Button>
                <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busyId === player.booking_id} onClick={() => status(player, 'opted_out')}><Ban /> Don&apos;t ask again</Button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-display text-sm font-bold text-foreground">Message preview</h2>
            <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 font-sans text-[11px] leading-relaxed text-muted-foreground">{preview}</pre>
            <p className="mt-2 text-[10px] text-muted-foreground">Status is <strong>Link opened</strong> after the button is pressed. BookTurfly cannot verify that WhatsApp delivered or that a review was posted.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 text-center">
            <h2 className="flex items-center justify-center gap-2 font-display text-sm font-bold text-foreground"><QrCode className="size-4 text-primary" /> Review QR poster</h2>
            {qrDataUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt="Google review QR poster" className="mx-auto mt-3 w-44 rounded-xl border border-border bg-white p-2" />
                <a href={qrDataUrl} download={`turfly-review-${venueId}.png`} className="mt-3 inline-flex h-11 items-center rounded-xl border border-border px-3 text-[11px] font-bold">Download QR</a>
                <p className="mt-2 text-[10px] text-muted-foreground">Scan to open exactly the stored review link. No tracking redirect.</p>
              </>
            ) : <p className="mt-3 text-xs text-muted-foreground">Add a valid review link to generate a QR poster.</p>}
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-display text-sm font-bold text-foreground">Recent requests</h2>
            {recent.length === 0 ? <p className="mt-3 text-[11px] text-muted-foreground">No requests yet.</p> : (
              <ul className="mt-2 divide-y divide-border">
                {recent.slice(0, 8).map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-2 py-2 text-[11px]">
                    <span className="truncate font-semibold text-foreground">{request.customer_name}</span>
                    <Badge variant={request.status === 'link_opened' ? 'default' : 'secondary'}>{reviewEligibilityLabel(request.status)}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <a href={`/owner/venues/${venueId}/reviews`} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-primary">On-platform reviews <ExternalLink className="size-3" /></a>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}
