'use client';

import * as React from 'react';
import { CheckCircle2, Clock, Loader2, QrCode, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { QrImage } from '@/components/booking/QrImage';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export interface RazorpayUpiCheckoutProps {
  merchantId: string;
  bookingId?: string;
  lookupToken?: string | null;
  receiptId: string;
  amountPaise: number;
  description?: string;
  customerEmail?: string;
  customerPhone?: string;
  initialMode?: 'intent' | 'qr';
  onPaid?: (paymentId: string) => void;
}

type Mode = 'intent' | 'qr';

interface RazorpayCheckoutResponse {
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: string, handler: (response: Record<string, any>) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof window.Razorpay === 'function') return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_CHECKOUT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof window.Razorpay === 'function'), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export function RazorpayUpiCheckout({
  merchantId,
  bookingId,
  lookupToken,
  receiptId,
  amountPaise,
  description = 'BookTurfly slot booking',
  customerEmail,
  customerPhone,
  initialMode,
  onPaid,
}: RazorpayUpiCheckoutProps) {
  const [mode, setMode] = React.useState<Mode>(initialMode ?? 'qr');
  const [modeResolved, setModeResolved] = React.useState(Boolean(initialMode));
  const autoQrAttemptedRef = React.useRef(false);
  const inFlightQrRef = React.useRef(false);
  const onPaidRef = React.useRef(onPaid);
  React.useEffect(() => {
    onPaidRef.current = onPaid;
  }, [onPaid]);
  const [loading, setLoading] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState('');
  const [status, setStatus] = React.useState<
    'idle' | 'created' | 'authorized' | 'captured' | 'failed' | 'closed' | 'pay_at_venue_fallback'
  >('idle');
  const [fallbackNotice, setFallbackNotice] = React.useState('');
  const [trackingId, setTrackingId] = React.useState<string | null>(null);
  const [intentUri, setIntentUri] = React.useState<string | null>(null);
  const [qrImageUrl, setQrImageUrl] = React.useState<string | null>(null);
  const [qrImgState, setQrImgState] = React.useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [qrString, setQrString] = React.useState<string | null>(null);
  const [qrProvider, setQrProvider] = React.useState<string | null>(null);
  const [qrId, setQrId] = React.useState<string | null>(null);
  const [closeByEpoch, setCloseByEpoch] = React.useState<number | null>(null);
  const [remainingSec, setRemainingSec] = React.useState<number>(0);

  // Default to UPI App on mobile (auto-detect installed UPI app) and QR Code on desktop.
  React.useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
      setModeResolved(true);
      return;
    }
    if (typeof window === 'undefined') return;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    setMode(isMobile ? 'intent' : 'qr');
    setModeResolved(true);
  }, [initialMode]);

  // Live countdown timer for Dynamic UPI QR
  React.useEffect(() => {
    if (!closeByEpoch || status === 'captured' || status === 'closed') return;
    const tick = () => {
      const left = Math.max(0, closeByEpoch - Math.floor(Date.now() / 1000));
      setRemainingSec(left);
      if (left === 0 && status === 'created') setStatus('closed');
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [closeByEpoch, status]);

  // Poll /api/payments/:paymentId/status every 3s while payment is in flight,
  // plus immediately on visibilitychange/focus when returning from GPay/PhonePe/Paytm.
  React.useEffect(() => {
    if (!trackingId || status !== 'created') return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/payments/${encodeURIComponent(trackingId)}/status`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.status === 'captured') {
          setStatus('captured');
          onPaid?.(data.payment_id || trackingId);
        } else if (data.status === 'failed' || data.status === 'closed' || data.status === 'expired') {
          setStatus(data.status === 'failed' ? 'failed' : 'closed');
        }
      } catch {
        // Keep polling transiently
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void poll();
      }
    };
    const onFocus = () => {
      void poll();
    };
    const id = window.setInterval(poll, 3000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [trackingId, status, onPaid]);

  async function verifyRazorpayPaymentServerSide(orderId: string, paymentId?: string) {
    setVerifying(true);
    setError('');
    try {
      const res = await fetch('/api/payments/razorpay-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          bookingId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        setStatus('captured');
        onPaid?.(data.payment_id || paymentId || orderId);
        return;
      }
      // Keep polling via orderId in case Razorpay capture finishes asynchronously
      setTrackingId(paymentId || orderId);
      setStatus('created');
    } catch {
      setTrackingId(paymentId || orderId);
      setStatus('created');
    } finally {
      setVerifying(false);
    }
  }

  /**
   * Primary UPI flow:
   * 1. Attempts Razorpay Technology Partner Standard Checkout (`checkout.js` with
   *    sub-merchant `public_token` + Bearer-created `order_id`), UPI-first.
   * 2. Falls back cleanly to S2S UPI Intent or Dynamic UPI QR if `public_token`
   *    or `checkout.js` is unavailable.
   */
  async function startUpiCheckout() {
    setLoading(true);
    setError('');
    try {
      const checkoutRes = await fetch('/api/payments/razorpay-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          bookingId,
          lookupToken: lookupToken || undefined,
          amount: amountPaise,
          receiptId,
        }),
      });
      const checkoutData = await checkoutRes.json().catch(() => ({}));

      if (
        checkoutRes.ok &&
        typeof checkoutData.order_id === 'string' &&
        typeof checkoutData.public_token === 'string'
      ) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (scriptReady && typeof window.Razorpay === 'function') {
          setTrackingId(checkoutData.order_id);
          setStatus('created');
          const rzp = new window.Razorpay({
            key: checkoutData.public_token,
            amount: checkoutData.amount_paise ?? amountPaise,
            currency: checkoutData.currency || 'INR',
            order_id: checkoutData.order_id,
            name: checkoutData.venue_name || 'BookTurfly',
            description,
            prefill: {
              ...(customerEmail ? { email: customerEmail } : {}),
              ...(customerPhone ? { contact: customerPhone } : {}),
            },
            config: {
              display: {
                blocks: {
                  upi: {
                    name: 'Pay with UPI (GPay, PhonePe, Paytm)',
                    instruments: [{ method: 'upi' }],
                  },
                },
                sequence: ['block.upi'],
                preferences: { show_default_blocks: true },
              },
            },
            theme: { color: '#14533C' },
            handler: (response: RazorpayCheckoutResponse) => {
              void verifyRazorpayPaymentServerSide(
                response.razorpay_order_id || checkoutData.order_id,
                response.razorpay_payment_id
              );
            },
            modal: {
              ondismiss: () => {
                // Keep orderId polling active in case player completed UPI in external app
                setTrackingId(checkoutData.order_id);
              },
            },
          });
          rzp.on('payment.failed', (evt: Record<string, any>) => {
            const desc = evt?.error?.description;
            setError(typeof desc === 'string' ? desc : 'Payment was declined. You can retry with UPI.');
          });
          rzp.open();
          return;
        }
      }

      // Fallback 1: Direct merchant gateway (PhonePe Business / Dynamic QR with UPI intent URI)
      const directRes = await fetch('/api/payments/dynamic-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          bookingId,
          lookupToken: lookupToken || undefined,
          amount: amountPaise,
          description,
          closeByMinutes: 15,
          internalOrderId: receiptId,
        }),
      });
      const directData = await directRes.json().catch(() => ({}));
      if (directRes.ok && (directData.upi_intent_url || directData.qr_string || directData.image_url)) {
        setQrId(directData.id || null);
        setQrImageUrl(directData.image_url || null);
        setQrImgState(directData.image_url ? 'loading' : 'idle');
        setQrString(directData.qr_string || null);
        setQrProvider(directData.provider || null);
        setCloseByEpoch(typeof directData.close_by === 'number' ? directData.close_by : null);
        setTrackingId(directData.id || null);
        setStatus('created');
        if (typeof directData.upi_intent_url === 'string' && directData.upi_intent_url.startsWith('upi://')) {
          setIntentUri(directData.upi_intent_url);
          window.location.href = directData.upi_intent_url;
        } else {
          setMode('qr');
        }
        return;
      }
      if (directData.fallback_to_pay_at_venue) {
        setFallbackNotice(
          directData.error ||
            'Direct UPI is temporarily paused for this venue. Your slot has been switched to Pay at Venue.'
        );
        setStatus('pay_at_venue_fallback');
        if (directData.booking_confirmed_pay_at_venue) {
          onPaid?.('pay_at_venue_fallback');
        }
        return;
      }

      // Fallback 2: S2S Razorpay UPI Intent
      const res = await fetch('/api/payments/upi-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          bookingId,
          lookupToken: lookupToken || undefined,
          amount: amountPaise,
          currency: 'INR',
          receiptId,
          customerEmail,
          customerPhone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || checkoutData.error || 'Could not start UPI payment.');
        return;
      }
      setIntentUri(data.upi_intent_uri || null);
      setTrackingId(data.razorpay_payment_id || data.order_id || null);
      setStatus('created');
      if (typeof data.upi_intent_uri === 'string' && data.upi_intent_uri.startsWith('upi://')) {
        window.location.href = data.upi_intent_uri;
      }
    } catch {
      setError('Network error while starting UPI payment.');
    } finally {
      setLoading(false);
    }
  }

  const generateDynamicQr = React.useCallback(async () => {
    if (inFlightQrRef.current) return;
    inFlightQrRef.current = true;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/payments/dynamic-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          bookingId,
          lookupToken: lookupToken || undefined,
          amount: amountPaise,
          description,
          closeByMinutes: 15,
          internalOrderId: receiptId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fallback_to_pay_at_venue) {
          setFallbackNotice(
            data.error ||
              'Direct UPI is temporarily paused for this venue. Your slot has been switched to Pay at Venue.'
          );
          setStatus('pay_at_venue_fallback');
          if (data.booking_confirmed_pay_at_venue) {
            onPaidRef.current?.('pay_at_venue_fallback');
          }
          return;
        }
        setError(data.error || 'Could not generate Dynamic UPI QR.');
        return;
      }
      setQrId(data.id || null);
      setQrImageUrl(data.image_url || null);
      setQrImgState(data.image_url ? 'loading' : 'idle');
      setQrString(data.qr_string || null);
      setQrProvider(data.provider || null);
      if (typeof data.upi_intent_url === 'string' && data.upi_intent_url.startsWith('upi://')) {
        setIntentUri(data.upi_intent_url);
      }
      setCloseByEpoch(typeof data.close_by === 'number' ? data.close_by : null);
      setTrackingId(data.id || null);
      setStatus('created');
    } catch {
      setError('Network error while generating Dynamic UPI QR.');
    } finally {
      inFlightQrRef.current = false;
      setLoading(false);
    }
  }, [amountPaise, bookingId, description, lookupToken, merchantId, receiptId]);

  // Auto-generate QR code immediately when QR mode is active (default on desktop).
  React.useEffect(() => {
    if (!modeResolved || mode !== 'qr') return;
    if (qrImageUrl || qrString || loading || status !== 'idle') return;
    if (autoQrAttemptedRef.current) return;
    autoQrAttemptedRef.current = true;
    void generateDynamicQr();
  }, [generateDynamicQr, loading, mode, modeResolved, qrImageUrl, qrString, status]);

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');

  if (status === 'pay_at_venue_fallback') {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-center">
        <CheckCircle2 className="mx-auto size-8 text-primary" aria-hidden />
        <p className="mt-2 font-display text-lg font-bold text-foreground">Switched to Pay at Venue</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {fallbackNotice ||
            'Online UPI is temporarily paused for this venue. Pay directly at the turf counter when you arrive.'}
        </p>
      </div>
    );
  }

  if (status === 'captured') {
    return (
      <div className="rounded-2xl border border-primary/35 bg-primary/[0.06] p-5 text-center">
        <CheckCircle2 className="mx-auto size-8 text-primary" aria-hidden />
        <p className="mt-2 font-display text-lg font-bold text-foreground">Payment confirmed</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatPaiseToRupees(amountPaise)} settled directly to the turf&apos;s verified account.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 overflow-hidden rounded-2xl border border-border bg-background/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            Direct UPI checkout
          </p>
          <p className="font-display text-xl font-bold tabular-nums text-foreground">
            {formatPaiseToRupees(amountPaise)}
          </p>
        </div>
        <div role="tablist" className="grid w-full grid-cols-2 rounded-xl border border-border bg-card p-1 sm:inline-flex sm:w-auto sm:shrink-0">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'qr'}
            onClick={() => {
              setMode('qr');
              if (!qrImageUrl && !qrString && !loading) {
                void generateDynamicQr();
              }
            }}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors sm:min-h-10 ${
              mode === 'qr' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <QrCode className="size-3.5" aria-hidden /> QR Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'intent'}
            onClick={() => setMode('intent')}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors sm:min-h-10 ${
              mode === 'intent' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Smartphone className="size-3.5" aria-hidden /> Pay by UPI App
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      {verifying ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.06] p-3 text-xs font-semibold text-primary">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Verifying payment directly with Razorpay...
        </div>
      ) : null}

      {mode === 'intent' ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Pay via GPay, PhonePe, Paytm, BHIM, or cards. Money goes directly to the turf&apos;s bank account.
          </p>
          <Button
            type="button"
            variant="premium"
            className="h-12 w-full"
            onClick={startUpiCheckout}
            loading={loading || verifying}
          >
            <Smartphone className="size-4" aria-hidden /> Pay {formatPaiseToRupees(amountPaise)} Now
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden />
            Secured by Razorpay · 0% BookTurfly fee
          </p>
          {intentUri ? (
            <div className="rounded-xl border border-border bg-background p-3 text-xs">
              <p className="font-semibold text-foreground">Waiting for payment confirmation...</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a
                  href={intentUri}
                  className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-primary/5 px-3 font-bold text-primary"
                >
                  Re-open UPI app
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMode('qr');
                    void generateDynamicQr();
                  }}
                  className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-semibold text-muted-foreground hover:text-foreground"
                >
                  Show QR instead
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3 text-center">
          {qrImageUrl || qrString ? (
            <>
              <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-2xl border border-border bg-white p-3 shadow-sm sm:max-w-[380px]">
                {qrString ? (
                  <div className="flex flex-col items-center gap-2 py-2">
                    <QrImage value={qrString} label="Dynamic UPI QR code" size={260} />
                    {qrProvider ? (
                      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                        {qrProvider === 'PHONEPE'
                          ? 'PhonePe Business Direct UPI'
                          : qrProvider === 'PAYTM'
                            ? 'Paytm for Business Direct UPI'
                            : 'Verified UPI QR'}
                      </span>
                    ) : null}
                  </div>
                ) : qrImageUrl ? (
                  <div className="relative flex min-h-[300px] flex-col items-center justify-center">
                    {qrImgState === 'loading' ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-white text-zinc-600">
                        <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
                        <span className="text-xs font-semibold">Loading scannable UPI QR...</span>
                      </div>
                    ) : null}
                    {qrImgState === 'error' ? (
                      <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
                        <p className="text-xs font-semibold text-zinc-800">
                          Could not preview the QR image here.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <a
                            href={qrImageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-bold text-primary-foreground"
                          >
                            Open QR image
                          </a>
                          <button
                            type="button"
                            onClick={() => setMode('intent')}
                            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-zinc-300 px-3.5 text-xs font-semibold text-zinc-800"
                          >
                            Pay by UPI App
                          </button>
                        </div>
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        ref={(el) => {
                          if (el && el.complete && el.naturalWidth > 0 && qrImgState !== 'loaded') {
                            setQrImgState('loaded');
                          }
                        }}
                        src={qrImageUrl}
                        alt="Dynamic UPI QR code"
                        fetchPriority="high"
                        decoding="async"
                        onLoad={() => setQrImgState('loaded')}
                        onError={() => setQrImgState('error')}
                        className={`mx-auto h-auto max-h-[520px] w-full object-contain transition-opacity duration-200 ${
                          qrImgState === 'loaded' ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    )}
                  </div>
                ) : null}
              </div>
              {intentUri ? (
                <a
                  href={intentUri}
                  className="inline-flex min-h-11 w-full max-w-[320px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-95"
                >
                  <Smartphone className="size-4" aria-hidden /> Open UPI App to Pay{' '}
                  {formatPaiseToRupees(amountPaise)}
                </a>
              ) : null}
              <div className="flex items-center justify-center gap-2 text-xs font-bold tabular-nums text-foreground">
                <Clock className="size-4 text-primary" aria-hidden />
                Expires in {mm}:{ss}
              </div>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden />
                Waiting for UPI scan confirmation...
              </p>
              {qrId ? (
                <p className="font-mono text-[10px] text-muted-foreground">QR ref: {qrId}</p>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Generates a fixed-amount single-use UPI QR code valid for 15 minutes.
              </p>
              <Button
                type="button"
                variant="premium"
                className="h-12 w-full"
                onClick={generateDynamicQr}
                loading={loading}
              >
                <QrCode className="size-4" aria-hidden /> Generate UPI QR ({formatPaiseToRupees(amountPaise)})
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
