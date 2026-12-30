'use client';

import * as React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CameraOff,
  Clock3,
  Info,
  MapPin,
  RefreshCcw,
  ScanLine,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import {
  submitCheckIn,
  type CheckInSubmitResult,
} from '@/app/owner/check-in-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { mapCheckInError, normalizeCheckInToken } from '@/lib/check-in/check-in';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { QrImage } from '@/components/booking/QrImage';
import { cn, formatDate, formatTime } from '@/lib/utils';

type BarcodeDetectorResult = { rawValue?: string };
type BarcodeDetectorLike = {
  detect(source: CanvasImageSource): Promise<BarcodeDetectorResult[]>;
};
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;
type CameraState = 'idle' | 'starting' | 'scanning' | 'unsupported' | 'unavailable';

export interface CheckInVenueOption {
  id: string;
  name: string;
}

function cameraErrorMessage(error: unknown): string {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission was denied. Allow camera access in your browser settings, or enter the pass code below.';
  }
  if (name === 'NotFoundError') {
    return 'No camera was found on this device. Enter the pass code below.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'The camera is busy in another app. Close it and try again, or enter the pass code below.';
  }
  return 'The camera could not start. Enter the pass code below.';
}

export function CheckInScanner({
  venues,
  selectedVenueId,
}: {
  venues: CheckInVenueOption[];
  selectedVenueId: string;
}) {
  const [token, setToken] = React.useState('');
  const [inputError, setInputError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<CheckInSubmitResult | null>(null);
  const [scanHint, setScanHint] = React.useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = React.useState<string | null>(null);
  const [cameraState, setCameraState] = React.useState<CameraState>('idle');
  const [pending, startTransition] = React.useTransition();

  const inputRef = React.useRef<HTMLInputElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = React.useRef(false);
  const lastScanRef = React.useRef<string | null>(null);
  const detectedHandlerRef = React.useRef<(raw: string) => boolean>(() => false);

  const stopCamera = React.useCallback(() => {
    activeRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // The stream is already being torn down.
      }
      video.srcObject = null;
    }
    setCameraState('idle');
  }, []);

  const submitToken = React.useCallback(
    (raw: string) => {
      const normalized = normalizeCheckInToken(raw);
      if (!normalized) {
        setInputError('Enter the full pass code (at least 16 characters).');
        setResult(null);
        return;
      }

      stopCamera();
      setInputError(null);
      setScanHint(null);

      const formData = new FormData();
      formData.set('venue_id', selectedVenueId);
      formData.set('token', normalized);

      startTransition(async () => {
        try {
          const next = await submitCheckIn({ status: 'idle' }, formData);
          setResult(next);
          if (next.status !== 'error') setToken('');
        } catch {
          setResult({
            status: 'error',
            code: 'network_error',
            message: mapCheckInError('network_error'),
          });
        }
      });
    },
    [selectedVenueId, startTransition, stopCamera]
  );

  const handleDetected = React.useCallback(
    (raw: string): boolean => {
      const normalized = normalizeCheckInToken(raw);
      if (!normalized) {
        if (lastScanRef.current !== raw) {
          lastScanRef.current = raw;
          setScanHint(
            'That QR is not a staff check-in pass. Open the booking in the owner console and use its check-in QR, or paste the check-in pass code below.'
          );
        }
        return false;
      }
      if (lastScanRef.current === normalized) return true;
      lastScanRef.current = normalized;
      setToken(normalized);
      submitToken(normalized);
      return true;
    },
    [submitToken]
  );
  detectedHandlerRef.current = handleDetected;

  const startCamera = React.useCallback(async () => {
    stopCamera();
    setCameraNotice(null);
    setScanHint(null);
    setResult(null);
    setInputError(null);
    lastScanRef.current = null;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('unsupported');
      setCameraNotice('Camera scanning is not available on this device. Enter the pass code below.');
      return;
    }

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
      .BarcodeDetector;
    if (!Detector) {
      setCameraState('unsupported');
      setCameraNotice(
        'This browser cannot scan QR codes with the camera. Enter the pass code below.'
      );
      return;
    }

    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraState('unavailable');
        setCameraNotice('The camera preview could not start. Enter the pass code below.');
        return;
      }

      video.srcObject = stream;
      await video.play();

      let detector: BarcodeDetectorLike;
      try {
        detector = new Detector({ formats: ['qr_code'] });
      } catch {
        detector = new Detector();
      }

      activeRef.current = true;
      setCameraState('scanning');
      let detectFailures = 0;

      const scan = async () => {
        if (!activeRef.current) return;
        const currentVideo = videoRef.current;
        if (currentVideo && currentVideo.readyState >= 2) {
          try {
            const codes = await detector.detect(currentVideo);
            detectFailures = 0;
            for (const code of codes) {
              if (typeof code.rawValue === 'string' && code.rawValue.trim()) {
                // Detection is entirely local. Frames are never uploaded.
                if (detectedHandlerRef.current(code.rawValue)) return;
              }
            }
          } catch {
            // One unreadable frame must not end an otherwise working scan, but
            // repeated failures mean this browser cannot use the detector.
            detectFailures += 1;
            if (detectFailures >= 5) {
              stopCamera();
              setCameraNotice(
                'Camera scanning is not working in this browser. Enter the pass code below.'
              );
              return;
            }
          }
        }
        if (activeRef.current) timerRef.current = setTimeout(scan, 350);
      };

      timerRef.current = setTimeout(scan, 250);
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      activeRef.current = false;
      setCameraState('unavailable');
      setCameraNotice(cameraErrorMessage(error));
    }
  }, [stopCamera]);

  React.useEffect(() => {
    return () => {
      activeRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      const stream = streamRef.current;
      streamRef.current = null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const reset = React.useCallback(() => {
    stopCamera();
    setResult(null);
    setToken('');
    setInputError(null);
    setScanHint(null);
    setCameraNotice(null);
    lastScanRef.current = null;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [stopCamera]);

  const cameraActive = cameraState === 'starting' || cameraState === 'scanning';
  const liveMessage = pending
    ? 'Checking pass…'
    : scanHint ?? (cameraState === 'scanning' ? 'Hold the pass QR inside the frame.' : '');

  return (
    <div className="space-y-4">
      <form
        method="get"
        action="/owner/check-in"
        className="rounded-2xl border border-border bg-card p-4"
      >
        <Label htmlFor="check-in-venue">Checking in at</Label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <select
            id="check-in-venue"
            name="venue"
            defaultValue={selectedVenueId}
            className="h-11 flex-1 rounded-xl border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15"
          >
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="outline" className="h-11">
            Switch venue
          </Button>
        </div>
      </form>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-foreground">Scan customer QR</h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Camera frames are processed on this device and never uploaded. Your browser will ask
              for permission when you start. Camera scanning needs a supported browser; manual
              entry always works.
            </p>
          </div>
          {cameraState !== 'unsupported' && (
            <Button
              type="button"
              variant={cameraActive ? 'outline' : 'default'}
              className="h-11"
              onClick={cameraActive ? stopCamera : startCamera}
              loading={cameraState === 'starting'}
              disabled={pending}
            >
              {cameraActive ? (
                <>
                  <CameraOff aria-hidden /> Stop camera
                </>
              ) : (
                <>
                  <Camera aria-hidden /> Scan QR with camera
                </>
              )}
            </Button>
          )}
        </div>

        <div
          className={cn(
            'mt-3 overflow-hidden rounded-xl border border-border bg-black',
            cameraActive ? 'block' : 'hidden'
          )}
        >
          <video
            ref={videoRef}
            className="aspect-square w-full object-cover sm:aspect-video"
            muted
            playsInline
            aria-label="Camera preview for QR scanning"
          />
        </div>

        {cameraNotice && (
          <p
            role="status"
            className="mt-3 rounded-xl border border-border bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground"
          >
            {cameraNotice}
          </p>
        )}

        <p
          aria-live="polite"
          className="mt-2 min-h-5 text-[11px] font-semibold text-muted-foreground"
        >
          {liveMessage}
        </p>
      </section>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitToken(token);
        }}
        className="rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <Label htmlFor="pass-token">Booking code or pass token</Label>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Scan the player&apos;s QR pass above, or enter their booking code (e.g. TRF-8942) or pass token here.
        </p>
        <Input
          id="pass-token"
          ref={inputRef}
          name="token"
          value={token}
          onChange={(event) => {
            setToken(event.target.value);
            if (inputError) setInputError(null);
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="text"
          placeholder="TRF-XXXXXX or pass token"
          className="mt-2 h-11 font-mono"
          aria-invalid={inputError ? true : undefined}
          aria-describedby={inputError ? 'pass-token-error' : undefined}
        />
        {inputError && (
          <p
            id="pass-token-error"
            role="alert"
            className="mt-1.5 text-[11px] font-semibold text-destructive"
          >
            {inputError}
          </p>
        )}
        <Button
          type="submit"
          className="mt-3 h-11 w-full sm:w-auto"
          loading={pending}
          disabled={!token.trim()}
        >
          <ScanLine aria-hidden /> Check in booking
        </Button>
      </form>

      <div aria-live="polite" aria-atomic="true" className="space-y-3">
        {result?.status === 'error' && !result.receipt && <ErrorCard result={result} />}
        {result?.receipt && <ResultCard result={result} onNext={reset} />}
      </div>
    </div>
  );
}

function ErrorCard({ result }: { result: CheckInSubmitResult }) {
  return (
    <section
      role="alert"
      aria-labelledby="check-in-error-title"
      className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <AlertCircle className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="check-in-error-title" className="font-display text-base font-bold text-foreground">
            Check-in not completed
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {result.message ?? mapCheckInError(result.code)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            The customer was not checked in. Try the pass again or enter the code manually.
          </p>
        </div>
      </div>
    </section>
  );
}

function ResultCard({
  result,
  onNext,
}: {
  result: CheckInSubmitResult;
  onNext: () => void;
}) {
  const receipt = result.receipt;
  if (!receipt) return null;

  const duplicate = result.status === 'duplicate' || receipt.duplicate;
  const wrongVenue = result.status === 'wrong_venue';
  const balanceDue = receipt.outstandingPaise > 0;
  const AlertIcon = wrongVenue ? AlertTriangle : Info;

  return (
    <section
      aria-labelledby="check-in-result-title"
      className={cn(
        'rounded-2xl border p-4 sm:p-5',
        wrongVenue
          ? 'border-amber-500/30 bg-amber-500/[0.06]'
          : duplicate
            ? 'border-lime-500/30 bg-lime-400/[0.06]'
            : 'border-primary/25 bg-primary/[0.05]'
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl',
            wrongVenue
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
              : duplicate
                ? 'bg-lime-400/15 text-lime-700 dark:text-lime-300'
                : 'bg-primary/15 text-primary'
          )}
        >
          {wrongVenue || duplicate ? (
            <AlertIcon className="size-5" aria-hidden />
          ) : (
            <CheckmarkDraw size={22} tone="primary" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="check-in-result-title" className="font-display text-lg font-bold text-foreground">
              {wrongVenue ? 'Recorded at another venue' : duplicate ? 'Already checked in' : 'Checked in'}
            </h2>
            <Badge variant={wrongVenue || duplicate ? 'warn' : 'default'}>
              {receipt.bookingStatus.replace(/_/g, ' ')}
            </Badge>
            {balanceDue && <Badge variant="warn">Balance due</Badge>}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {wrongVenue
              ? result.message
              : duplicate
                ? `Checked in at ${formatTime(receipt.checkedInAt)}. No second check-in was created.`
                : `Checked in at ${formatTime(receipt.checkedInAt)}. This cannot be undone from this screen.`}
          </p>
          {receipt.publicCode && (
            <p className="mt-1 font-mono text-[11px] font-bold text-primary">{receipt.publicCode}</p>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <Detail
          icon={<UserRound className="size-3.5" aria-hidden />}
          label="Customer"
          value={`${receipt.customerFirstName}${
            receipt.customerPhoneMasked ? ` · ${receipt.customerPhoneMasked}` : ''
          }`}
        />
        <Detail
          icon={<MapPin className="size-3.5" aria-hidden />}
          label="Resource"
          value={
            [receipt.courtName, receipt.sportSlug?.replace(/_/g, ' ')].filter(Boolean).join(' · ') ||
            'Court'
          }
        />
        <Detail
          icon={<Clock3 className="size-3.5" aria-hidden />}
          label="Time"
          value={`${formatDate(receipt.startsAt, {
            day: 'numeric',
            month: 'short',
          })} · ${formatTime(receipt.startsAt)} - ${formatTime(receipt.endsAt)}`}
        />
        <Detail
          icon={<ShieldCheck className="size-3.5" aria-hidden />}
          label="Payment"
          value={receipt.paid ? 'Fully paid' : 'Balance due'}
        />
      </dl>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-border bg-card p-3">
        <Amount label="Total" paise={receipt.totalAmountPaise} />
        <Amount label="Paid" paise={receipt.collectedPaise} />
        <Amount label="Balance" paise={receipt.outstandingPaise} warn={balanceDue} />
      </div>

      {balanceDue && (
        <BalanceUpiQrHelper
          outstandingPaise={receipt.outstandingPaise}
          bookingCode={receipt.publicCode || 'SLOT'}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" onClick={onNext} className="h-11">
          <RefreshCcw aria-hidden /> Scan next pass
        </Button>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        Check-in is irreversible. If this was the wrong booking, the venue owner must cancel it.
      </p>
    </section>
  );
}

function Detail({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">
        {icon} {label}
      </dt>
      <dd className="mt-0.5 font-bold text-foreground">{value}</dd>
    </div>
  );
}

function BalanceUpiQrHelper({
  outstandingPaise,
  bookingCode,
}: {
  outstandingPaise: number;
  bookingCode: string;
}) {
  const [vpa, setVpa] = React.useState('');
  const [showQr, setShowQr] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem('turfly.desk_upi_vpa.v1');
      if (saved) setVpa(saved);
    } catch {
      // Ignore storage access restrictions.
    }
  }, []);

  const handleVpaChange = (next: string) => {
    setVpa(next);
    try {
      if (next.trim()) window.localStorage.setItem('turfly.desk_upi_vpa.v1', next.trim());
      else window.localStorage.removeItem('turfly.desk_upi_vpa.v1');
    } catch {
      // Ignore storage write errors.
    }
  };

  const rupeesExact = (outstandingPaise / 100).toFixed(2);
  const cleanVpa = vpa.trim();
  const upiUri =
    cleanVpa && cleanVpa.includes('@')
      ? `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent('BookTurfly Venue')}&am=${encodeURIComponent(rupeesExact)}&cu=INR&tn=${encodeURIComponent(`Balance ${bookingCode}`)}`
      : null;

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-start gap-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Balance due {formatPaiseToRupees(outstandingPaise)}. Collect via amount-locked UPI QR or desk cash before play.
        </p>
        <button
          type="button"
          onClick={() => setShowQr((prev) => !prev)}
          className="inline-flex min-h-10 items-center rounded-lg border border-amber-600/35 bg-background px-3 text-[11px] font-bold text-foreground"
        >
          {showQr ? 'Hide UPI QR' : 'Show locked UPI QR'}
        </button>
      </div>

      {showQr ? (
        <div className="rounded-xl border border-border bg-card p-3">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Owner merchant UPI ID (saved on this device)
            </span>
            <input
              type="text"
              value={vpa}
              onChange={(event) => handleVpaChange(event.target.value)}
              placeholder="turfname@okhdfcbank or merchant@ybl"
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground sm:text-xs"
            />
          </label>
          {upiUri ? (
            <div className="mt-3 flex flex-col items-center rounded-xl border border-border bg-white p-3 text-center">
              <QrImage
                value={upiUri}
                label={`Amount-locked UPI QR for ${formatPaiseToRupees(outstandingPaise)}`}
                size={180}
              />
              <p className="mt-2 text-xs font-extrabold tabular-nums text-slate-900">
                Exact balance locked: {formatPaiseToRupees(outstandingPaise)}
              </p>
              <p className="text-[10px] text-slate-600">
                Player scans with GPay, PhonePe, or Paytm. Settled straight to {cleanVpa}.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Enter your venue&apos;s UPI ID once to generate an amount-locked balance QR for every partial-advance arrival.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Amount({ label, paise, warn }: { label: string; paise: number; warn?: boolean }) {
  return (
    <div>
      <p className="text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          'mt-0.5 text-sm font-black tabular-nums',
          warn ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'
        )}
      >
        {formatPaiseToRupees(paise)}
      </p>
    </div>
  );
}
