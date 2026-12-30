'use client';

import * as React from 'react';
import { Check, Clock, Copy, Download, Loader2, QrCode, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { QrImage } from '@/components/booking/QrImage';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export interface InitialCheckoutPayment {
  id: string;
  provider: 'PHONEPE' | 'PAYTM' | 'RAZORPAY' | 'UPI_QR';
  qrString?: string | null;
  imageUrl?: string | null;
  upiIntentUrl?: string | null;
  checkoutUrl?: string | null;
  payeeVpa?: string | null;
  payeeName?: string | null;
  closeBy?: number | null;
  razorpayOrder?: {
    order_id: string;
    public_token: string;
    amount_paise: number;
    currency: string;
    venue_name: string;
  } | null;
}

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
  activeProvider?: 'PHONEPE' | 'PAYTM' | 'RAZORPAY' | 'UPI_QR';
  initialPayment?: InitialCheckoutPayment | null;
  autoStart?: boolean;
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

interface PhonePeCheckoutGlobal {
  transact: (options: {
    tokenUrl: string;
    type?: 'IFRAME' | 'REDIRECT';
    callback?: (response: 'USER_CANCEL' | 'CONCLUDED' | string) => void;
  }) => void;
  closePage?: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
    PhonePeCheckout?: PhonePeCheckoutGlobal;
  }
}

const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function applyExistingCspNonce(script: HTMLScriptElement) {
  const nonced = document.querySelector<HTMLScriptElement>('script[nonce]');
  if (nonced?.nonce) {
    script.nonce = nonced.nonce;
  }
}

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
    applyExistingCspNonce(script);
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
  activeProvider,
  initialPayment = null,
  autoStart = false,
  onPaid,
}: RazorpayUpiCheckoutProps) {
  const [mode, setMode] = React.useState<Mode>(initialMode ?? 'qr');
  const [modeResolved, setModeResolved] = React.useState(Boolean(initialMode));
  const autoQrAttemptedRef = React.useRef(Boolean(initialPayment));
  const autoStartAttemptedRef = React.useRef(false);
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
  >(initialPayment ? 'created' : 'idle');
  const [fallbackNotice, setFallbackNotice] = React.useState('');
  const [trackingId, setTrackingId] = React.useState<string | null>(
    initialPayment?.razorpayOrder?.order_id || initialPayment?.id || null
  );
  const [intentUri, setIntentUri] = React.useState<string | null>(initialPayment?.upiIntentUrl || null);
  const [qrImageUrl, setQrImageUrl] = React.useState<string | null>(initialPayment?.imageUrl || null);
  const [qrImgState, setQrImgState] = React.useState<'idle' | 'loading' | 'loaded' | 'error'>(
    initialPayment?.imageUrl ? 'loading' : 'idle'
  );
  const [qrString, setQrString] = React.useState<string | null>(initialPayment?.qrString || null);
  const [phonepeCheckoutUrl, setPhonepeCheckoutUrl] = React.useState<string | null>(
    initialPayment?.checkoutUrl || null
  );
  const [razorpayCheckoutOrder, setRazorpayCheckoutOrder] = React.useState<{
    order_id: string;
    public_token: string;
    amount_paise?: number;
    currency?: string;
    venue_name?: string;
  } | null>(initialPayment?.razorpayOrder || null);
  const [qrProvider, setQrProvider] = React.useState<string | null>(
    initialPayment?.provider || activeProvider || null
  );
  const [qrId, setQrId] = React.useState<string | null>(initialPayment?.id || null);
  const [closeByEpoch, setCloseByEpoch] = React.useState<number | null>(
    typeof initialPayment?.closeBy === 'number' ? initialPayment.closeBy : null
  );
  const [remainingSec, setRemainingSec] = React.useState<number>(0);
  const [utrInput, setUtrInput] = React.useState('');
  const [utrSubmitting, setUtrSubmitting] = React.useState(false);
  const [utrSaved, setUtrSaved] = React.useState(false);
  const [utrError, setUtrError] = React.useState('');
  const [copiedVpa, setCopiedVpa] = React.useState(false);
  const payeeVpa = initialPayment?.payeeVpa || null;
  const payeeName = initialPayment?.payeeName || null;

  // Eagerly preload Razorpay checkout.js so opening the modal takes zero extra network round-trip.
  React.useEffect(() => {
    if (activeProvider !== 'PHONEPE' && activeProvider !== 'PAYTM' && activeProvider !== 'UPI_QR') {
      void loadRazorpayCheckoutScript();
    }
  }, [activeProvider]);

  // Strip one-shot `autostart=1` from browser history so tapping Back from PhonePe PayPage
  // returns calmly to `/checkout/[bookingId]` instead of triggering a redirect loop.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('autostart')) {
        url.searchParams.delete('autostart');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Non-fatal
    }
  }, []);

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

  const openPhonePePayPage = React.useCallback(
    async (tokenUrl: string, _orderRef: string | null) => {
      // Navigate top-level to PhonePe's hosted PayPage for both UPI Intent and Dynamic QR.
      // PhonePe's PayPage sends frame-ancestors/X-Frame-Options restrictions unless every
      // wildcard subdomain is whitelisted, so top-level redirect guarantees reliable QR & UPI rendering
      // and redirects straight back to `/checkout/[bookingId]` on completion.
      window.location.assign(tokenUrl);
    },
    []
  );

  const verifyRazorpayPaymentServerSide = React.useCallback(
    async (orderId: string, paymentId?: string) => {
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
          onPaidRef.current?.(data.payment_id || paymentId || orderId);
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
    },
    [bookingId, merchantId]
  );

  const openRazorpayCheckoutModal = React.useCallback(
    async (checkoutData: {
      order_id: string;
      public_token: string;
      amount_paise?: number;
      currency?: string;
      venue_name?: string;
    }): Promise<boolean> => {
      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || typeof window.Razorpay !== 'function') {
        return false;
      }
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
      return true;
    },
    [amountPaise, customerEmail, customerPhone, description, verifyRazorpayPaymentServerSide]
  );

  const startDirectGatewayIntent = React.useCallback(async (): Promise<boolean> => {
    const detectedOS: 'IOS' | 'ANDROID' =
      typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? 'IOS'
        : 'ANDROID';
    const directRes = await fetch('/api/payments/dynamic-qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantId,
        bookingId,
        lookupToken: lookupToken || undefined,
        amount: amountPaise,
        description,
        closeByMinutes: 5,
        internalOrderId: receiptId,
        preferredMode: 'intent',
        deviceOS: detectedOS,
      }),
    });
    const directData = await directRes.json().catch(() => ({}));
    if (
      directRes.ok &&
      (directData.upi_intent_url ||
        directData.checkout_url ||
        directData.qr_string ||
        directData.image_url)
    ) {
      setQrId(directData.id || null);
      setQrImageUrl(directData.image_url || null);
      setQrImgState(directData.image_url ? 'loading' : 'idle');
      setQrString(directData.qr_string || null);
      setPhonepeCheckoutUrl(directData.checkout_url || null);
      setQrProvider(directData.provider || null);
      setCloseByEpoch(typeof directData.close_by === 'number' ? directData.close_by : null);
      setTrackingId(directData.id || null);
      setStatus('created');
      if (typeof directData.upi_intent_url === 'string' && directData.upi_intent_url.startsWith('upi://')) {
        setIntentUri(directData.upi_intent_url);
        window.location.href = directData.upi_intent_url;
      } else if (typeof directData.checkout_url === 'string' && directData.checkout_url.startsWith('https://')) {
        await openPhonePePayPage(directData.checkout_url, directData.id || null);
      } else {
        setMode('qr');
      }
      return true;
    }
    if (directData.fallback_to_pay_at_venue) {
      setFallbackNotice(
        directData.error ||
          'Direct UPI is temporarily paused for this venue. Your slot has been switched to Pay at Venue.'
      );
      setStatus('pay_at_venue_fallback');
      if (directData.booking_confirmed_pay_at_venue) {
        onPaidRef.current?.('pay_at_venue_fallback');
      }
      return true;
    }
    if (directData.error) {
      setError(directData.error);
    }
    return false;
  }, [amountPaise, bookingId, description, lookupToken, merchantId, openPhonePePayPage, receiptId]);

  /**
   * Primary UPI flow:
   * - When PhonePe PG / direct gateway is active, routes in 1 direct call without touching Razorpay.
   * - When Razorpay is active, launches Razorpay Standard Checkout (`checkout.js`) or cleanly
   *   fails over to verified PhonePe PG if Razorpay returns `use_direct_gateway`.
   */
  const startDirectUpiQr = React.useCallback(async () => {
    if (!bookingId) return false;
    if (intentUri && intentUri.startsWith('upi://')) {
      setStatus('created');
      return true;
    }
    const res = await fetch('/api/payments/upi-qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        booking_id: bookingId,
        lookup_token: lookupToken || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.payment?.upi_uri) {
      setError(data?.error || 'Could not generate UPI payment link.');
      return false;
    }
    setQrId(data.payment.id || null);
    setTrackingId(data.payment.id || null);
    setQrString(data.payment.upi_uri);
    setIntentUri(data.payment.upi_uri);
    setQrProvider('UPI_QR');
    if (data.payment.expires_at) {
      const exp = Math.floor(Date.parse(data.payment.expires_at) / 1000);
      if (Number.isFinite(exp)) setCloseByEpoch(exp);
    }
    setStatus('created');
    return true;
  }, [bookingId, intentUri, lookupToken]);

  const handleDownloadQrPng = React.useCallback(async () => {
    const value = qrString || intentUri;
    if (!value) return;
    try {
      const mod = await import('qrcode');
      const dataUrl = await mod.default.toDataURL(value, {
        width: 512,
        margin: 3,
        color: { dark: '#04120c', light: '#ffffff' },
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `bookturfly-upi-${receiptId || 'qr'}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setError('Could not save QR image. Take a screenshot instead.');
    }
  }, [intentUri, qrString, receiptId]);

  const handleCopyVpa = React.useCallback(async () => {
    if (!payeeVpa) return;
    try {
      await navigator.clipboard.writeText(payeeVpa);
      setCopiedVpa(true);
      window.setTimeout(() => setCopiedVpa(false), 2000);
    } catch {
      /* ignore */
    }
  }, [payeeVpa]);

  const handleSubmitUtr = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!bookingId) return;
      const cleaned = utrInput.trim().replace(/\s+/g, '');
      if (!/^[A-Za-z0-9]{8,35}$/.test(cleaned)) {
        setUtrError('Enter the 12-digit UTR / UPI reference number from your UPI app.');
        return;
      }
      setUtrSubmitting(true);
      setUtrError('');
      try {
        const res = await fetch('/api/payments/upi-qr/submit-utr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            booking_id: bookingId,
            payment_id: qrId || undefined,
            lookup_token: lookupToken || undefined,
            utr: cleaned,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setUtrError(data?.error || 'Could not save UTR. Please try again.');
          return;
        }
        setUtrSaved(true);
        if (data?.already_verified) {
          setStatus('captured');
          onPaidRef.current?.(qrId || bookingId);
        }
      } catch {
        setUtrError('Network error while saving UTR. Please retry.');
      } finally {
        setUtrSubmitting(false);
      }
    },
    [bookingId, lookupToken, qrId, utrInput]
  );

  const startUpiCheckout = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeProvider === 'UPI_QR' || qrProvider === 'UPI_QR') {
        const ok = await startDirectUpiQr();
        if (ok && intentUri && intentUri.startsWith('upi://')) {
          window.location.href = intentUri;
        }
        return;
      }

      if (activeProvider === 'PHONEPE' || activeProvider === 'PAYTM') {
        const ok = await startDirectGatewayIntent();
        if (!ok) {
          setError((prev) => prev || 'Could not start PhonePe UPI checkout. Please try again.');
        }
        return;
      }

      if (razorpayCheckoutOrder) {
        const opened = await openRazorpayCheckoutModal(razorpayCheckoutOrder);
        if (opened) return;
      }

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

      if (checkoutRes.ok && checkoutData.use_direct_gateway) {
        await startDirectGatewayIntent();
        return;
      }

      if (
        checkoutRes.ok &&
        typeof checkoutData.order_id === 'string' &&
        typeof checkoutData.public_token === 'string'
      ) {
        setRazorpayCheckoutOrder(checkoutData);
        const opened = await openRazorpayCheckoutModal(checkoutData);
        if (opened) return;
      }

      // If Razorpay returned an explicit config/mode error (and did not fail over to PhonePe), surface cleanly
      if (!checkoutRes.ok && typeof checkoutData.error === 'string') {
        const rawErr = checkoutData.error;
        if (rawErr.toLowerCase().includes('mismatch in app mode and request mode')) {
          setError(
            'Online Razorpay checkout is temporarily misaligned for this turf (OAuth mode mismatch). Please contact the venue or switch to PhonePe / Pay at Venue.'
          );
          return;
        }
      }

      const ok = await startDirectGatewayIntent();
      if (ok) return;

      setError(checkoutData.error || 'Could not start UPI payment.');
    } catch {
      setError('Network error while starting UPI payment.');
    } finally {
      setLoading(false);
    }
  }, [
    activeProvider,
    amountPaise,
    bookingId,
    intentUri,
    lookupToken,
    merchantId,
    openRazorpayCheckoutModal,
    qrProvider,
    razorpayCheckoutOrder,
    receiptId,
    startDirectGatewayIntent,
    startDirectUpiQr,
  ]);

  const generateDynamicQr = React.useCallback(
    async (openPayPageIfHosted = false) => {
      if (inFlightQrRef.current) return;
      inFlightQrRef.current = true;
      setLoading(true);
      setError('');
      try {
        if (activeProvider === 'UPI_QR' || qrProvider === 'UPI_QR') {
          await startDirectUpiQr();
          return;
        }

        const res = await fetch('/api/payments/dynamic-qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantId,
            bookingId,
            lookupToken: lookupToken || undefined,
            amount: amountPaise,
            description,
            closeByMinutes: 5,
            internalOrderId: receiptId,
            preferredMode: 'qr',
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

          // When S2S `/v1/payments/qr_codes` is not enabled on a Razorpay sub-merchant,
          // automatically prepare Razorpay Standard Checkout (`checkout.js` includes scannable UPI QR)
          // or fail over to PhonePe PG without showing a scary error banner.
          if (activeProvider !== 'PHONEPE' && activeProvider !== 'PAYTM') {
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

            if (checkoutRes.ok && checkoutData.use_direct_gateway) {
              const retryRes = await fetch('/api/payments/dynamic-qr', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  merchantId,
                  bookingId,
                  lookupToken: lookupToken || undefined,
                  amount: amountPaise,
                  description,
                  closeByMinutes: 5,
                  internalOrderId: receiptId,
                  preferredMode: 'qr',
                }),
              });
              const retryData = await retryRes.json().catch(() => ({}));
              if (retryRes.ok) {
                setQrId(retryData.id || null);
                setQrImageUrl(retryData.image_url || null);
                setQrImgState(retryData.image_url ? 'loading' : 'idle');
                setQrString(retryData.qr_string || null);
                setPhonepeCheckoutUrl(retryData.checkout_url || null);
                setQrProvider(retryData.provider || null);
                setCloseByEpoch(typeof retryData.close_by === 'number' ? retryData.close_by : null);
                setTrackingId(retryData.id || null);
                setStatus('created');
                if (
                  openPayPageIfHosted &&
                  !retryData.qr_string &&
                  !retryData.image_url &&
                  typeof retryData.checkout_url === 'string' &&
                  retryData.checkout_url.startsWith('https://')
                ) {
                  await openPhonePePayPage(retryData.checkout_url, retryData.id || null);
                }
                return;
              }
            }

            if (
              checkoutRes.ok &&
              typeof checkoutData.order_id === 'string' &&
              typeof checkoutData.public_token === 'string'
            ) {
              setRazorpayCheckoutOrder(checkoutData);
              setQrProvider('RAZORPAY');
              setTrackingId(checkoutData.order_id);
              setStatus('created');
              if (openPayPageIfHosted) {
                await openRazorpayCheckoutModal(checkoutData);
              }
              return;
            }
          }

          setError(data.error || 'Could not generate Dynamic UPI QR.');
          return;
        }
        setQrId(data.id || null);
        setQrImageUrl(data.image_url || null);
        setQrImgState(data.image_url ? 'loading' : 'idle');
        setQrString(data.qr_string || null);
        setPhonepeCheckoutUrl(data.checkout_url || null);
        setQrProvider(data.provider || null);
        if (typeof data.upi_intent_url === 'string' && data.upi_intent_url.startsWith('upi://')) {
          setIntentUri(data.upi_intent_url);
        }
        setCloseByEpoch(typeof data.close_by === 'number' ? data.close_by : null);
        setTrackingId(data.id || null);
        setStatus('created');

        if (
          openPayPageIfHosted &&
          !data.qr_string &&
          !data.image_url &&
          typeof data.checkout_url === 'string' &&
          data.checkout_url.startsWith('https://')
        ) {
          await openPhonePePayPage(data.checkout_url, data.id || null);
        }
      } catch {
        setError('Network error while generating Dynamic UPI QR.');
      } finally {
        inFlightQrRef.current = false;
        setLoading(false);
      }
    },
    [
      activeProvider,
      amountPaise,
      bookingId,
      description,
      lookupToken,
      merchantId,
      openPhonePePayPage,
      openRazorpayCheckoutModal,
      qrProvider,
      startDirectUpiQr,
      receiptId,
    ]
  );

  // Auto-launch payment immediately on first arrival from BookingWidget (`?autostart=1`)
  // so players don't have to click a duplicate button on `/checkout/[bookingId]`.
  React.useEffect(() => {
    if (!autoStart || !modeResolved || autoStartAttemptedRef.current) return;
    autoStartAttemptedRef.current = true;
    if (mode === 'intent') {
      if (intentUri && intentUri.startsWith('upi://')) {
        window.location.href = intentUri;
        return;
      }
      if (phonepeCheckoutUrl && phonepeCheckoutUrl.startsWith('https://')) {
        void openPhonePePayPage(phonepeCheckoutUrl, trackingId);
        return;
      }
      if (razorpayCheckoutOrder) {
        void openRazorpayCheckoutModal(razorpayCheckoutOrder);
        return;
      }
      void startUpiCheckout();
    } else {
      autoQrAttemptedRef.current = true;
      if (qrString || qrImageUrl) return;
      if (phonepeCheckoutUrl && phonepeCheckoutUrl.startsWith('https://')) {
        void openPhonePePayPage(phonepeCheckoutUrl, trackingId);
        return;
      }
      if (razorpayCheckoutOrder) {
        void openRazorpayCheckoutModal(razorpayCheckoutOrder);
        return;
      }
      void generateDynamicQr(true);
    }
  }, [
    autoStart,
    generateDynamicQr,
    intentUri,
    mode,
    modeResolved,
    openPhonePePayPage,
    openRazorpayCheckoutModal,
    phonepeCheckoutUrl,
    qrImageUrl,
    qrString,
    razorpayCheckoutOrder,
    startUpiCheckout,
    trackingId,
  ]);

  // Auto-generate QR code immediately when QR mode is active (default on desktop).
  React.useEffect(() => {
    if (!modeResolved || mode !== 'qr') return;
    if (qrImageUrl || qrString || phonepeCheckoutUrl || razorpayCheckoutOrder || loading || status !== 'idle') return;
    if (autoQrAttemptedRef.current) return;
    autoQrAttemptedRef.current = true;
    void generateDynamicQr(false);
  }, [
    generateDynamicQr,
    loading,
    mode,
    modeResolved,
    phonepeCheckoutUrl,
    qrImageUrl,
    qrString,
    razorpayCheckoutOrder,
    status,
  ]);

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');

  if (status === 'pay_at_venue_fallback') {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-center">
        <CheckmarkDraw size={34} tone="amber" className="mx-auto" />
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
        <CheckmarkDraw size={36} tone="primary" className="mx-auto" />
        <p className="mt-2 font-display text-lg font-bold text-foreground">Payment confirmed</p>
        <p className="mt-1 text-xs text-muted-foreground">
          <NumberOdometer value={formatPaiseToRupees(amountPaise)} /> settled directly to the turf&apos;s verified account.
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
            <NumberOdometer value={formatPaiseToRupees(amountPaise)} />
          </p>
        </div>
        <div role="tablist" className="grid w-full grid-cols-2 rounded-xl border border-border bg-card p-1 sm:inline-flex sm:w-auto sm:shrink-0">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'qr'}
            onClick={() => {
              setMode('qr');
              if (!qrImageUrl && !qrString && !phonepeCheckoutUrl && !razorpayCheckoutOrder && !loading) {
                void generateDynamicQr(false);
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
          Verifying payment status with bank gateway...
        </div>
      ) : null}

      {mode === 'intent' ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Pay via PhonePe, GPay, Paytm, or BHIM UPI. Money settles directly to the turf&apos;s bank account.
          </p>
          <Button
            type="button"
            variant="premium"
            className="h-12 w-full"
            onClick={startUpiCheckout}
            loading={loading || verifying}
          >
            <Smartphone className="size-4" aria-hidden /> Pay {formatPaiseToRupees(amountPaise)} via UPI
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden />
            {qrProvider === 'PHONEPE'
              ? 'Secured by PhonePe PG · UPI Intent & Dynamic QR · 0% BookTurfly fee'
              : 'Verified Direct UPI · 0% BookTurfly fee'}
          </p>
          {intentUri || phonepeCheckoutUrl ? (
            <div className="rounded-xl border border-border bg-background p-3 text-xs">
              <p className="font-semibold text-foreground">Waiting for UPI payment confirmation...</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {intentUri ? (
                  <a
                    href={intentUri}
                    className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-primary/5 px-3 font-bold text-primary"
                  >
                    Re-open UPI app
                  </a>
                ) : phonepeCheckoutUrl ? (
                  <button
                    type="button"
                    onClick={() => void openPhonePePayPage(phonepeCheckoutUrl, trackingId)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-primary/5 px-3 font-bold text-primary"
                  >
                    Re-open PhonePe UPI PayPage
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setMode('qr');
                    if (phonepeCheckoutUrl) {
                      void openPhonePePayPage(phonepeCheckoutUrl, trackingId);
                    } else {
                      void generateDynamicQr(true);
                    }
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
                          ? 'PhonePe PG Dynamic UPI QR'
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
          ) : phonepeCheckoutUrl ? (
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <QrCode className="size-6" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">PhonePe PG Dynamic UPI QR Ready</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scan Dynamic QR with any UPI app (PhonePe, GPay, Paytm, BHIM) inside the secure PhonePe PayPage.
                </p>
              </div>
              <Button
                type="button"
                variant="premium"
                className="h-12 w-full"
                onClick={() => void openPhonePePayPage(phonepeCheckoutUrl, trackingId)}
              >
                <QrCode className="size-4" aria-hidden /> Open Scannable UPI QR ({formatPaiseToRupees(amountPaise)})
              </Button>
              <div className="flex items-center justify-center gap-2 text-xs font-bold tabular-nums text-foreground">
                <Clock className="size-4 text-primary" aria-hidden />
                Expires in {mm}:{ss}
              </div>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden />
                Waiting for UPI payment confirmation...
              </p>
              {qrId ? (
                <p className="font-mono text-[10px] text-muted-foreground">Order ref: {qrId}</p>
              ) : null}
            </div>
          ) : razorpayCheckoutOrder ? (
            <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <QrCode className="size-6" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Razorpay Dynamic UPI QR Ready</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scan Dynamic QR with any UPI app (GPay, PhonePe, Paytm, BHIM) inside Razorpay UPI Checkout.
                </p>
              </div>
              <Button
                type="button"
                variant="premium"
                className="h-12 w-full"
                onClick={() => void openRazorpayCheckoutModal(razorpayCheckoutOrder)}
              >
                <QrCode className="size-4" aria-hidden /> Open Scannable UPI QR ({formatPaiseToRupees(amountPaise)})
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden />
                Waiting for UPI payment confirmation...
              </p>
            </div>
          ) : loading ? (
            <div className="mx-auto flex w-full max-w-[340px] flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-white p-6 text-center shadow-xs sm:max-w-[380px] min-h-[290px]">
              <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
              <div>
                <p className="text-xs font-bold text-zinc-900">Generating Dynamic UPI QR...</p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Locking {formatPaiseToRupees(amountPaise)} single-use QR with the bank gateway.
                </p>
              </div>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Generates a fixed-amount single-use Dynamic UPI QR code.
              </p>
              <Button
                type="button"
                variant="premium"
                className="h-12 w-full"
                onClick={() => void generateDynamicQr(true)}
                loading={loading}
              >
                <QrCode className="size-4" aria-hidden /> Generate UPI QR ({formatPaiseToRupees(amountPaise)})
              </Button>
            </>
          )}
        </div>
      )}

      {(activeProvider === 'UPI_QR' || qrProvider === 'UPI_QR') && (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                0% Fee Direct UPI
              </p>
              <p className="text-xs font-semibold text-foreground">
                {payeeName ? `Pay ${payeeName}` : 'Pay directly to venue UPI'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(qrString || intentUri) && (
                <button
                  type="button"
                  onClick={() => void handleDownloadQrPng()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary/40"
                >
                  <Download className="size-3.5" aria-hidden /> Save QR
                </button>
              )}
              {payeeVpa && (
                <button
                  type="button"
                  onClick={() => void handleCopyVpa()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3 font-mono text-xs font-semibold text-foreground hover:border-primary/40"
                >
                  {copiedVpa ? <Check className="size-3.5 text-primary" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copiedVpa ? 'Copied' : payeeVpa}
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Using GPay, PhonePe, or Paytm on the same phone? Tap <strong>Save QR</strong> above and choose{' '}
            <strong>Scan from Gallery</strong> inside your UPI app (works for both personal &amp; merchant UPI IDs).
          </p>

          {utrSaved ? (
            <div className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs font-semibold text-primary">
              UTR submitted! The turf owner will confirm your booking shortly.
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitUtr(e)} className="space-y-2 border-t border-border pt-3">
              <label htmlFor="upi-utr-input" className="block text-[11px] font-bold uppercase tracking-[0.1em] text-foreground">
                Already paid? Enter 12-digit UTR / UPI Ref No.
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="upi-utr-input"
                  type="text"
                  inputMode="numeric"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="e.g. 435612987654"
                  maxLength={35}
                  className="min-h-11 flex-1 rounded-xl border border-border bg-background px-3 font-mono text-base font-semibold text-foreground sm:text-sm"
                />
                <Button type="submit" loading={utrSubmitting} className="min-h-11 shrink-0">
                  Submit UTR
                </Button>
              </div>
              {utrError && <p className="text-xs font-semibold text-destructive">{utrError}</p>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
