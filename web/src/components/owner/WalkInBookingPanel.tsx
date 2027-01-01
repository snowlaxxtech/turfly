'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronDown, Copy, Share2, UserPlus } from 'lucide-react';
import { createWalkInBooking } from '@/app/owner/venue-actions';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { Input } from '@/components/ui/input';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { sportName } from '@/lib/domain';
import { fetchSlots, type Slot } from '@/lib/client/slots';

export interface WalkInCourt {
  id: string;
  name: string;
  supported_sports: string[];
  default_duration_minutes: number;
}

export interface WalkInPreset {
  court_id: string;
  court_name: string;
  sport_slug: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  price_paise: number;
}

interface WalkInResult {
  ok?: boolean;
  error?: string;
  public_code?: string;
  booking_id?: string;
  amount_paise?: number;
  collected_paise?: number;
  collection_error?: string | null;
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const fieldClass = `h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 ${focusRing}`;

export function WalkInQuickAction() {
  function openForm() {
    const element = document.getElementById('walk-in-details') as HTMLDetailsElement | null;
    if (!element) return;
    element.open = true;
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <button
      type="button"
      onClick={openForm}
      className={`group flex min-h-20 items-center gap-3 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 ${focusRing}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/[0.07] text-primary">
        <UserPlus className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">Walk-in booking</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">Name, phone and a free slot</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </button>
  );
}

export function WalkInBookingPanel({
  venueId,
  venueName,
  today,
  courts,
  preset,
}: {
  venueId: string;
  venueName: string;
  today: string;
  courts: WalkInCourt[];
  preset: WalkInPreset | null;
}) {
  const [state, action, pending] = useActionState<WalkInResult | null, FormData>(
    createWalkInBooking,
    null
  );
  const [formKey, setFormKey] = React.useState(0);
  const [dismissedSuccessCode, setDismissedSuccessCode] = React.useState<string>('');
  const [date, setDate] = React.useState(preset?.date || today);
  const [courtId, setCourtId] = React.useState(preset?.court_id || courts[0]?.id || '');
  const activeCourt = courts.find((court) => court.id === courtId) || courts[0];
  const courtSports = React.useMemo(
    () =>
      activeCourt && activeCourt.supported_sports.length > 0
        ? activeCourt.supported_sports
        : [preset?.sport_slug || 'football-5'],
    [activeCourt, preset?.sport_slug]
  );
  const [sport, setSport] = React.useState(courtSports[0]);
  const [startTime, setStartTime] = React.useState(preset?.start_time || '');
  const [slots, setSlots] = React.useState<Slot[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [slotsError, setSlotsError] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [collectNow, setCollectNow] = React.useState(false);
  const [method, setMethod] = React.useState<'cash' | 'upi'>('cash');
  const [collectAmount, setCollectAmount] = React.useState(
    preset ? String(Math.max(0, preset.price_paise) / 100) : ''
  );
  const [amountTouched, setAmountTouched] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!courtSports.includes(sport)) {
      setSport(courtSports[0] || 'football-5');
    }
  }, [courtId, courtSports, sport]);

  const reloadSlots = React.useCallback(
    async (signal?: { cancelled: boolean }) => {
      if (!venueId || !courtId || !date) return;
      setLoading(true);
      setSlotsError('');
      try {
        const all = await fetchSlots([courtId], date, venueId);
        if (signal?.cancelled) return;
        const available = all.filter(
          (slot) => slot.court_id === courtId && slot.status === 'available'
        );
        setSlots(available);
        setStartTime((current) =>
          available.some((slot) => slot.start_time === current)
            ? current
            : available[0]?.start_time || ''
        );
      } catch {
        if (signal?.cancelled) return;
        setSlots([]);
        setSlotsError('Live slots could not load. Try another date or open the calendar.');
      } finally {
        if (!signal?.cancelled) setLoading(false);
      }
    },
    [venueId, courtId, date]
  );

  React.useEffect(() => {
    const signal = { cancelled: false };
    void reloadSlots(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [reloadSlots]);

  const selectedSlot = slots.find((slot) => slot.start_time === startTime) || null;
  const fallbackPrice =
    preset && courtId === preset.court_id && startTime === preset.start_time
      ? preset.price_paise
      : 0;
  const pricePaise = selectedSlot?.price_paise ?? fallbackPrice;
  const duration = selectedSlot?.duration_minutes ?? preset?.duration_minutes ?? 60;

  React.useEffect(() => {
    if (!amountTouched && pricePaise > 0) setCollectAmount(String(pricePaise / 100));
  }, [pricePaise, amountTouched]);

  async function copyCode() {
    if (!state?.public_code) return;
    try {
      await navigator.clipboard.writeText(state.public_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_500);
    } catch {
      setCopied(false);
    }
  }

  const digits = phone.replace(/\D/g, '');
  const whatsappNumber = digits.length === 10 ? `91${digits}` : digits;
  const shareHref =
    state?.public_code && whatsappNumber
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          `Booking ${state.public_code} at ${venueName} is confirmed. See you on the turf.`
        )}`
      : '';

  return (
    <details id="walk-in-details" className="group rounded-lg border border-border bg-card">
      <summary
        className={`flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 transition-colors hover:border-primary/40 [&::-webkit-details-marker]:hidden ${focusRing}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/[0.07] text-primary">
          <UserPlus className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Walk-in booking</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            {preset
              ? `${preset.court_name} at ${preset.start_time}, ${formatPaiseToRupees(preset.price_paise)}`
              : 'Pick the next free slot and take a name and phone'}
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>

      <div className="border-t border-border p-4">
        {state?.ok && state.public_code && dismissedSuccessCode !== state.public_code ? (
          <div className="space-y-3 rounded-lg border border-primary/25 bg-primary/[0.04] p-4">
            <div className="flex items-start gap-2.5">
              <CheckmarkDraw size={22} tone="primary" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Walk-in booked</p>
                <p className="mt-1 font-mono text-lg font-bold tracking-[0.16em] text-primary">
                  {state.public_code}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatPaiseToRupees(Number(state.amount_paise) || 0)} booking value
                  {state.collected_paise
                    ? `, ${formatPaiseToRupees(Number(state.collected_paise))} collected`
                    : ', not collected yet'}
                </p>
              </div>
            </div>
            {state.collection_error && (
              <p role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {state.collection_error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => void copyCode()}>
                {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy code'}
              </Button>
              {shareHref && (
                <Button asChild size="sm" variant="outline">
                  <a href={shareHref} target="_blank" rel="noopener noreferrer">
                    <Share2 /> Share on WhatsApp
                  </a>
                </Button>
              )}
              <Button asChild size="sm" variant="ghost">
                <a href={`/owner/venues/${venueId}/bookings?q=${encodeURIComponent(state.public_code)}`}>
                  Open bookings
                </a>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => {
                  setDismissedSuccessCode(state.public_code || '');
                  setPhone('');
                  setCollectNow(false);
                  setAmountTouched(false);
                  setFormKey((k) => k + 1);
                  void reloadSlots();
                }}
              >
                Book another walk-in
              </Button>
            </div>
          </div>
        ) : courts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
            Add a court before taking a walk-in booking.
          </p>
        ) : (
          <form key={formKey} action={action} className="space-y-3">
            <input type="hidden" name="venue_id" value={venueId} />
            <input type="hidden" name="court_id" value={courtId} />
            <input type="hidden" name="sport_slug" value={sport} />
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="start_time" value={startTime} />
            <input type="hidden" name="duration_minutes" value={duration} />
            <input type="hidden" name="collect_now" value={collectNow ? 'on' : ''} />

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Customer name
                </span>
                <Input name="customer_name" placeholder="Rahul Sharma" required autoComplete="off" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Mobile
                </span>
                <Input
                  name="customer_phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  placeholder="9876543210"
                  required
                  autoComplete="off"
                />
              </label>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Slot
                  </p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {loading ? 'Loading live slots...' : selectedSlot ? `${selectedSlot.start_time} to ${selectedSlot.end_time}` : 'No free slot selected'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {courts.find((court) => court.id === courtId)?.name || 'Court'} | {sport ? sportName(sport) : 'sport'}
                  </p>
                </div>
                <p className="text-right">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Price
                  </span>
                  <span className="mt-1 block font-display text-lg font-semibold tabular-nums text-foreground">
                    {pricePaise > 0 ? formatPaiseToRupees(pricePaise) : 'Set by venue'}
                  </span>
                </p>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Date
                  </span>
                  <input
                    type="date"
                    value={date}
                    min={today}
                    onChange={(event) => setDate(event.target.value)}
                    className={fieldClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Court
                  </span>
                  <select
                    value={courtId}
                    onChange={(event) => setCourtId(event.target.value)}
                    className={fieldClass}
                  >
                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Sport
                  </span>
                  <select
                    value={sport}
                    onChange={(event) => setSport(event.target.value)}
                    className={fieldClass}
                  >
                    {courtSports.map((s) => (
                      <option key={s} value={s}>
                        {sportName(s)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Free slot
                  </span>
                  <select
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                    className={fieldClass}
                    disabled={loading || slots.length === 0}
                  >
                    {slots.length === 0 && <option value="">No free slots</option>}
                    {slots.map((slot) => (
                      <option key={slot.slot_id} value={slot.start_time}>
                        {slot.start_time} ({formatPaiseToRupees(slot.price_paise)})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {slotsError && <p className="mt-2 text-[10px] font-semibold text-destructive">{slotsError}</p>}
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-3">
              <label className="flex min-h-11 items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={collectNow}
                  onChange={(event) => setCollectNow(event.target.checked)}
                  className="size-4 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                Collect payment now
              </label>
              {collectNow && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Method
                    </span>
                    <select
                      name="collect_method"
                      value={method}
                      onChange={(event) => setMethod(event.target.value as 'cash' | 'upi')}
                      className={fieldClass}
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Amount (Rs.)
                    </span>
                    <Input
                      name="collect_amount_rupees"
                      value={collectAmount}
                      onChange={(event) => {
                        setAmountTouched(true);
                        setCollectAmount(event.target.value);
                      }}
                      inputMode="decimal"
                      placeholder="0"
                    />
                  </label>
                </div>
              )}
            </div>

            {state?.error && (
              <p role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-destructive">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {state.error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" loading={pending} disabled={loading || !startTime || !sport}>
                {pending ? 'Booking...' : 'Create walk-in'}
              </Button>
              <span className="text-[10px] text-muted-foreground">
                Name and phone are required. The slot and price come from the database.
              </span>
            </div>
          </form>
        )}
      </div>
    </details>
  );
}
