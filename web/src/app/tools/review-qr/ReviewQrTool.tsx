'use client';

import * as React from 'react';
import QRCode from 'qrcode';
import { AlertCircle, Check, Copy, Download, ExternalLink, FileText, Loader2, QrCode, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resolveReviewQrTarget, type ReviewQrTarget } from '@/components/growth/review-target';
import { useToolLeadGate } from '@/components/tools/ToolLeadGateModal';
import { escapeHtml, openWatermarkedPdfPrint } from '@/components/tools/WatermarkedPdfSheet';

export default function ReviewQrTool() {
  const [input, setInput] = React.useState('');
  const [target, setTarget] = React.useState<ReviewQrTarget | null>(null);
  const [dataUrl, setDataUrl] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const { requireLeadThen, modal } = useToolLeadGate('review-qr');

  const reset = (value: string) => {
    setInput(value);
    setTarget(null);
    setDataUrl('');
    setError('');
    setCopied(false);
  };

  async function generate() {
    setError('');
    setCopied(false);
    const resolved = resolveReviewQrTarget(input);
    if (!resolved.ok) {
      setTarget(null);
      setDataUrl('');
      setError(resolved.error);
      return;
    }

    setBusy(true);
    try {
      const png = await QRCode.toDataURL(resolved.target.url, {
        errorCorrectionLevel: 'M',
        width: 1024,
        margin: 2,
        color: { dark: '#04120c', light: '#ffffff' },
      });
      setTarget(resolved.target);
      setDataUrl(png);
    } catch {
      setTarget(null);
      setDataUrl('');
      setError('The QR could not be generated in this browser. Copy the link and try again, or use a different browser.');
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!dataUrl) return;
    requireLeadThen(() => {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'bookturfly-google-review-qr.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 'download PNG');
  }

  function downloadPdfPoster() {
    if (!dataUrl || !target) return;
    requireLeadThen(() => {
      openWatermarkedPdfPrint({
        title: 'Scan to Rate Your Match on Google',
        subtitle: 'Place this QR standee at your turf counter, dugout, or gate.',
        bodyHtml: `
          <div class="qr-wrap">
            <p class="label" style="margin-bottom:8px;">Loved playing here? Leave a quick Google review</p>
            <img src="${dataUrl}" alt="Google Review QR" />
            <p class="muted" style="margin-top:12px;word-break:break-all;font-family:monospace;">${escapeHtml(target.url)}</p>
          </div>
          <div class="grid-3" style="margin-top:16px;">
            <div class="card"><p class="label">Step 1</p><p class="muted">Open your phone camera or Google Lens</p></div>
            <div class="card"><p class="label">Step 2</p><p class="muted">Scan the QR code above</p></div>
            <div class="card"><p class="label">Step 3</p><p class="muted">Share your 5-star match review</p></div>
          </div>
        `,
      });
    }, 'download PDF poster');
  }

  async function copyLink() {
    if (!target) return;
    requireLeadThen(async () => {
      try {
        await navigator.clipboard.writeText(target.url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setError('Copying was blocked by the browser. Select the link manually instead.');
      }
    }, 'copy review link');
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm min-[375px]:p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
          <QrCode className="size-4 text-primary" /> Paste your Google review target
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Use the review link from your Google Business Profile, or a Google Place ID. The QR points
          directly at Google  -  there is no BookTurfly redirect or click tracking.
        </p>

        <div className="mt-5">
          <Label htmlFor="review-target">Google review link or Place ID</Label>
          <Input
            id="review-target"
            value={input}
            onChange={(event) => reset(event.target.value)}
            placeholder="https://search.google.com/local/writereview?placeid=ChIJ…  or  ChIJ…"
            autoComplete="off"
            spellCheck={false}
            className="mt-1.5 font-mono text-[12px]"
            aria-describedby="review-target-help"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void generate();
              }
            }}
          />
          <p id="review-target-help" className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
            Accepted: HTTPS links on google.com, g.page, maps.app.goo.gl, search.google.com,
            share.google or goo.gl. Other links, HTTP links and custom URLs are rejected.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="button" onClick={() => void generate()} disabled={busy || !input.trim()} className="min-h-11 w-full sm:w-auto">
            {busy ? <Loader2 className="animate-spin" /> : <QrCode />}
            {busy ? 'Generating' : 'Generate QR'}
          </Button>
          {dataUrl && (
            <>
              <Button type="button" variant="outline" onClick={downloadPdfPoster} className="min-h-11 w-full sm:w-auto">
                <FileText /> Download PDF Poster
              </Button>
              <Button type="button" variant="outline" onClick={download} className="min-h-11 w-full sm:w-auto">
                <Download /> Download PNG
              </Button>
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[11px] font-semibold leading-relaxed text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {error}
          </p>
        )}

        <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">Where to find it</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[11px] leading-relaxed text-muted-foreground">
            <li>In Google Business Profile, open the &ldquo;Ask for reviews&rdquo; area and copy the review link.</li>
            <li>No link? Find your Place ID with Google&apos;s <a href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-2">Place ID Finder</a> and paste the ID here.</li>
            <li>Generate, download the PNG, then print or share it. Test the printed code with a phone camera.</li>
          </ol>
        </div>
      </div>

      <div className="space-y-4" aria-live="polite">
        <div className="rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
          <p className="text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">Printable review QR</p>
          {dataUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={dataUrl}
                alt="QR code for your Google review page"
                className="mx-auto mt-4 w-full max-w-[280px] rounded-2xl border border-border bg-white p-3"
              />
              <p className="mt-3 break-all font-mono text-[10px] leading-relaxed text-muted-foreground">{target?.url}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void copyLink()} className="min-h-11 sm:min-h-9">
                  {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy link'}
                </Button>
                {target && (
                  <a
                    href={target.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3.5 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary sm:min-h-9"
                  >
                    <ExternalLink className="size-3.5" /> Test link
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-border px-5 py-12">
              <QrCode className="mx-auto size-10 text-muted-foreground/40" />
              <p className="mt-3 text-xs font-semibold text-foreground">Your QR appears here</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Paste a link or Place ID and press Generate. Nothing leaves your browser.
              </p>
            </div>
          )}
          {target?.mode === 'place_id' && (
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              Built from your Place ID as Google&apos;s write-review URL. Google will show an error if the ID is wrong.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-display text-sm font-bold text-foreground">No upload, no account, no PII</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                The link or Place ID stays in this tab. BookTurfly does not receive, log or store it.
                Never gate reviews, offer rewards for reviews, or ask for positive-only feedback  - 
                follow Google&apos;s review policies.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-muted/40 p-4 text-[10px] leading-relaxed text-muted-foreground">
          Print tip: keep the white quiet zone around the QR, print at least 4 × 4 cm, and place it
          where players can scan comfortably. Test the final print with two phones.
        </div>
      </div>
      {modal}
    </div>
  );
}
