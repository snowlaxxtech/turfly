'use client';

import * as React from 'react';
import { Check, Copy, MessageCircle, QrCode, Share2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface ShareSheetProps {
  venueName: string;
  greeting?: string | null;
  className?: string;
  themeStyle?: React.CSSProperties;
}

function whatsappText(venueName: string, greeting: string | null | undefined, url: string): string {
  const message = (greeting || 'Book a slot at {venue}.').replace('{venue}', venueName);
  return `${message} ${url}`.trim();
}

export function ShareSheet({ venueName, greeting, className, themeStyle }: ShareSheetProps) {
  const [url, setUrl] = React.useState('');
  const [qr, setQr] = React.useState<string | null>(null);
  const [qrError, setQrError] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [canNativeShare, setCanNativeShare] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== 'undefined') setUrl(window.location.href);
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  React.useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setQrError(false);
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(url, {
          width: 480,
          margin: 2,
          color: { dark: '#0B241A', light: '#FFFFFF' },
        }),
      )
      .then((dataUrl) => {
        if (!cancelled) setQr(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  React.useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const text = url ? whatsappText(venueName, greeting, url) : venueName;

  async function copyLink() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(input);
      if (ok) setCopied(true);
    }
  }

  async function nativeShare() {
    if (!canNativeShare || !url) return;
    try {
      await navigator.share({ title: venueName, text: whatsappText(venueName, greeting, '').trim(), url });
    } catch {
      return;
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), className)}
          aria-label={`Share ${venueName}`}
        >
          <Share2 aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent
        style={themeStyle}
        className="[&>button]:grid [&>button]:size-11 [&>button]:place-items-center [&>button]:p-0"
      >
        <DialogHeader>
          <DialogTitle>Share {venueName}</DialogTitle>
          <DialogDescription>
            Send the booking link on WhatsApp, copy it, or show the QR at the counter.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'default' }), 'w-full')}
          >
            <MessageCircle aria-hidden /> WhatsApp
          </a>
          <button type="button" onClick={copyLink} className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? 'Link copied' : 'Copy link'}
          </button>
          {canNativeShare ? (
            <button type="button" onClick={nativeShare} className={cn(buttonVariants({ variant: 'outline' }), 'w-full sm:col-span-2')}>
              <Share2 aria-hidden /> More share options
            </button>
          ) : null}
        </div>

        <div className="mt-1 flex flex-col items-center gap-2 rounded-[var(--site-radius-md)] border border-border bg-background p-4 text-center">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <QrCode className="size-3.5" aria-hidden /> Scan to book
          </p>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code for ${venueName} booking link`} width={200} height={200} className="rounded-md bg-white p-1.5" />
          ) : qrError ? (
            <p className="py-6 text-xs text-muted-foreground">QR is not available. Copy the link instead.</p>
          ) : (
            <div className="size-[200px] animate-pulse rounded-md bg-muted" aria-hidden />
          )}
          <code className="max-w-full break-all rounded bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground">
            {url || 'Loading link'}
          </code>
        </div>
      </DialogContent>
    </Dialog>
  );
}
