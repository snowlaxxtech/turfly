'use client';

import * as React from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CalendarDays, Clock, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import {
  buildConsecutiveSlotSelection,
  nearestAvailableSlots,
  selectedSlotIds,
  type SlotSelection,
} from '@/lib/booking/selection';
import { trackBookingEvent } from '@/lib/booking/client-analytics';
import { readSessionVisitAttribution } from '@/lib/analytics/booking-channels';
import { Button } from '@/components/ui/Button';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Stepper } from '@/components/ui/Stepper';
import { cn } from '@/lib/utils';
import { sportName } from '@/lib/domain';
import { validateEmailStrict, validateMeaningfulText, validatePhoneStrict } from '@/lib/validation/inputs';
import { DateRail } from '@/components/booking/DateRail';
import { SlotGrid, SlotLegend } from '@/components/booking/SlotGrid';
import { BookingSummaryCard, MobileBookingBar } from '@/components/booking/BookingSummaryCard';
import { BookingAuthGate } from '@/components/booking/BookingAuthGate';
import { PaymentPanel } from '@/components/booking/PaymentPanel';
import { SportIconTile } from '@/components/booking/SportIconTile';
import { OtpPanel } from '@/components/booking/OtpPanel';
import { ConfirmedPanel, ClosedPanel, PendingPanel } from '@/components/booking/BookingOutcome';
import { SquadSplitCard } from '@/components/booking/SquadSplitCard';
import { isUpiUri, isHttpUrl, openRazorpayCheckout, openCashfreeCheckout } from '@/components/booking/checkout';
import {
  clearPendingBooking,
  loadPendingBooking,
  loadRememberedDetails,
  savePendingBooking,
  saveRememberedDetails,
} from '@/components/booking/storage';
import {
  buildDateRange,
  dateKeyFromIso,
  dateLabel,
  emptyStateCopy,
  MAX_WEEK_OFFSET,
  slotRange,
  summarizeDay,
  summaryCopy,
  timeLabel,
  timeValueFromIso,
  toDateKey,
  weekOffsetForDate,
} from '@/components/booking/dates';
import type {
  BookingOptions,
  BookingStatusPayload,
  ConfirmedBooking,
  CourtOption,
  DayAvailability,
  PendingBooking,
  PaymentInfo,
  Slot,
} from '@/components/booking/types';
import { setBookingDockState } from './booking-dock-state';

type Step = 'court' | 'time' | 'details' | 'pay';
type Method = 'pay_at_venue' | 'online';
type FieldIssue = { field: 'name' | 'phone' | 'email'; message: string };

const STEP_LABELS: Record<Step, string> = {
  court: 'Court',
  time: '1. Choose time',
  details: '2. Your details',
  pay: '3. Pay & confirm',
};

const EMPTY_SLOTS: Slot[] = [];
const SLOT_DRAFT_KEY = 'turfly.slot_draft.v1';

interface SlotDraft {
  slug: string;
  courtId: string;
  sport: string;
  date: string;
  anchorId: string;
  endId: string;
}

function analyticsMethod(method: Method, onlineMethod: string | null) {
  if (method === 'pay_at_venue') return 'pay_at_venue' as const;
  if (onlineMethod === 'card' || onlineMethod === 'netbanking' || onlineMethod === 'wallet') {
    return onlineMethod;
  }
  return 'upi' as const;
}

function newIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function endTimeToMs(dateStr: string, endTime: string): number | null {
  const parsed = Date.parse(`${dateStr}T${endTime}:00+05:30`);
  return Number.isFinite(parsed) ? parsed : null;
}

function sanitizePhoneInput(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function confirmedFromStatus(payload: BookingStatusPayload, token: string): ConfirmedBooking {
  const timezone = payload.venue_timezone || 'Asia/Kolkata';
  return {
    code: payload.code,
    amountPaise: payload.amount_paise,
    balancePaise: payload.balance_paise ?? null,
    status: payload.status,
    paymentStatus: payload.payment_status,
    paymentMethod: payload.payment_method,
    dateStr: payload.starts_at ? dateKeyFromIso(payload.starts_at, timezone) : '',
    startTime: payload.starts_at ? timeValueFromIso(payload.starts_at, timezone) : '',
    endTime: payload.ends_at ? timeValueFromIso(payload.ends_at, timezone) : '',
    courtName: payload.court_name,
    venueName: payload.venue_name,
    mapsUrl: payload.maps_url,
    reviewUrl: payload.review_url,
    endsAtMs: payload.ends_at ? Date.parse(payload.ends_at) : null,
    lookupToken: token,
  };
}

export interface BookingWidgetProps {
  slug: string;
  venueName?: string;
  onlineEnabled?: boolean;
  courts: CourtOption[];
  cancellationHours: number;
  refundPercentage: number;
  user: { full_name: string; email: string; phone: string } | null;
  startingPricePaise?: number;
  standalone?: boolean;
}

export default function BookingWidget({
  slug,
  venueName,
  courts,
  cancellationHours,
  refundPercentage,
  user,
  standalone = false,
}: BookingWidgetProps) {
  const hasCourtOptions = courts.length > 1 || courts.some((court) => court.supported_sports.length > 1);
  const hasCourtStep = false;
  const stepKeys = React.useMemo<Step[]>(() => ['time', 'details', 'pay'], []);

  const [step, setStep] = React.useState<Step>('time');
  const [courtId, setCourtId] = React.useState(courts[0]?.id || '');
  const [sport, setSport] = React.useState(courts[0]?.supported_sports[0] || '');
  const [weekOffset, setWeekOffset] = React.useState(0);
  const [date, setDate] = React.useState(() => toDateKey(new Date()));
  const [availability, setAvailability] = React.useState<Record<string, DayAvailability>>({});
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [anchorId, setAnchorId] = React.useState('');
  const [endId, setEndId] = React.useState('');
  const [partialNote, setPartialNote] = React.useState('');
  const [chosen, setChosen] = React.useState<SlotSelection<Slot> | null>(null);
  const [chosenDate, setChosenDate] = React.useState('');
  const [conflict, setConflict] = React.useState<{ message: string; alternatives: Slot[] } | null>(null);

  const [options, setOptions] = React.useState<BookingOptions | null>(null);
  const [optionsLoading, setOptionsLoading] = React.useState(true);
  const [optionsError, setOptionsError] = React.useState('');
  const [optionsReloadKey, setOptionsReloadKey] = React.useState(0);

  const [name, setName] = React.useState(user?.full_name || '');
  const [phone, setPhone] = React.useState(user?.phone?.replace(/\D/g, '').slice(-10) || '');
  const [email, setEmail] = React.useState(user?.email || '');
  const [teamSize, setTeamSize] = React.useState(10);
  const [coupon, setCoupon] = React.useState('');
  const [method, setMethod] = React.useState<Method>('pay_at_venue');
  const [upiMode, setUpiMode] = React.useState<'qr' | 'app'>('qr');
  const [whatsappOptIn, setWhatsappOptIn] = React.useState(true);
  const [otpProof, setOtpProof] = React.useState('');
  const [otpPhone, setOtpPhone] = React.useState('');
  const [otpResetKey, setOtpResetKey] = React.useState(0);
  const [activeHold, setActiveHold] = React.useState<{
    holdId: string;
    expiresAt: string;
    amountPaise: number;
    signature: string;
  } | null>(null);
  const [holdingSlot, setHoldingSlot] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState('');
  const [fieldIssue, setFieldIssue] = React.useState<FieldIssue | null>(null);
  const [liveMessage, setLiveMessage] = React.useState('');

  const [pending, setPending] = React.useState<PendingBooking | null>(null);
  const [confirmed, setConfirmed] = React.useState<ConfirmedBooking | null>(null);
  const [closedStatus, setClosedStatus] = React.useState<'expired' | 'failed' | 'cancelled' | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [checkoutNote, setCheckoutNote] = React.useState('');

  const detailsRef = React.useRef<HTMLFormElement>(null);
  const didMountRef = React.useRef(false);
  const activeHoldRef = React.useRef<string | null>(null);
  const idempotencyRef = React.useRef<{ signature: string; key: string } | null>(null);
  const viewedDatesRef = React.useRef(new Set<string>());
  const eventsRef = React.useRef(new Set<string>());
  const primaryActionRef = React.useRef<() => void>(() => {});
  const selectionRefreshRef = React.useRef('');
  const dateRef = React.useRef('');

  dateRef.current = date;
  const days = React.useMemo(() => buildDateRange(weekOffset), [weekOffset]);
  const visibleKeys = React.useMemo(() => days.map((day) => day.key), [days]);
  const allSports = React.useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of courts) {
      for (const s of item.supported_sports) {
        if (!seen.has(s)) {
          seen.add(s);
          list.push(s);
        }
      }
    }
    return list;
  }, [courts]);
  const eligibleCourts = React.useMemo(() => {
    if (!sport) return courts;
    const filtered = courts.filter((item) => item.supported_sports.includes(sport));
    return filtered.length > 0 ? filtered : courts;
  }, [courts, sport]);
  const court = eligibleCourts.find((item) => item.id === courtId) || eligibleCourts[0] || courts[0];

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const applySportSelection = (requestedSport: string) => {
      const normalized = requestedSport.trim().toLowerCase();
      if (!normalized || !allSports.includes(normalized)) return;
      setSport(normalized);
      const matching = courts.find((c) => c.supported_sports.includes(normalized));
      if (matching && matching.id !== courtId) {
        releaseActiveHold();
        setCourtId(matching.id);
        setChosen(null);
        setAnchorId('');
        setEndId('');
        setConflict(null);
        setPartialNote('');
      }
    };

    const params = new URLSearchParams(window.location.search);
    const paramSport = params.get('sport');
    if (paramSport) applySportSelection(paramSport);

    const onSelectSport = (event: Event) => {
      const detail = (event as CustomEvent<{ sport?: string }>).detail;
      if (detail?.sport) applySportSelection(detail.sport);
    };
    window.addEventListener('turfly:select-sport', onSelectSport);
    return () => window.removeEventListener('turfly:select-sport', onSelectSport);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSports, courts]);
  const dayState = availability[date];
  const slots = dayState?.slots || EMPTY_SLOTS;
  const summary = summarizeDay(dayState);
  const loading = !dayState || dayState.loading;
  const loadError = dayState?.error || '';
  const fullDate = dateLabel(date, { weekday: 'long', day: 'numeric', month: 'long' });
  const emptyCopy = emptyStateCopy(summary);

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const displayVenueName = options?.venue.name || venueName || 'This venue';
  const onlineEnabled = options?.online_enabled === true;
  const payAtVenueEnabled = options?.pay_at_venue_enabled ?? true;
  const onlineMethod = options?.online_method ?? 'upi';
  const otpRequired = Boolean(options?.otp_required_for_online) && method === 'online';
  const paymentPolicy = options?.payment_policy || 'pay_at_venue';

  const liveSelection = React.useMemo(() => {
    if (!anchorId || !endId) return null;
    const result = buildConsecutiveSlotSelection(slots, anchorId, endId);
    return result.ok ? result.selection : null;
  }, [anchorId, endId, slots]);

  const activeSelection = step === 'time' ? liveSelection : chosen;
  const activeDate = step === 'time' ? date : chosenDate || date;
  const selectedIds = selectedSlotIds(activeSelection);
  const stepIndex = Math.max(0, stepKeys.indexOf(step));

  const primaryDisabled =
    courts.length === 0 ||
    holdingSlot ||
    (step === 'time' && !liveSelection) ||
    (step === 'pay' && (optionsLoading || Boolean(conflict) || (otpRequired && !otpProof)));

  const primaryLabel = (() => {
    if (step === 'court') return 'Next: Pick time';
    if (step === 'time') {
      if (liveSelection) {
        const hrs = liveSelection.duration_minutes / 60;
        const durationText =
          Number.isInteger(hrs) && hrs >= 1
            ? `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} selected`
            : `${liveSelection.duration_minutes} min selected`;
        return `${durationText} - Continue`;
      }
      return 'Continue';
    }
    if (step === 'details') return 'Continue to payment';
    return method === 'online' ? 'Pay and lock slot' : 'Reserve at venue';
  })();

  const helperText = 'We check the price and availability again when you confirm.';

  const fetchDay = React.useCallback(
    async (dayKey: string, signal?: AbortSignal): Promise<{ slots: Slot[]; error: string } | null> => {
      if (!courtId) return null;
      try {
        const response = await fetch(
          `/api/slots?slug=${encodeURIComponent(slug)}&court_id=${encodeURIComponent(courtId)}&date=${encodeURIComponent(dayKey)}`,
          { signal, headers: { accept: 'application/json' }, cache: 'no-store' }
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.error) {
          return {
            slots: [],
            error: data.error || 'Availability did not load for this date.',
          };
        }
        return { slots: (data.slots as Slot[]) || [], error: '' };
      } catch {
        if (signal?.aborted) return null;
        return { slots: [], error: 'Could not load availability. Retry in a moment.' };
      }
    },
    [courtId, slug]
  );

  const refreshDay = React.useCallback(
    async (dayKey: string): Promise<Slot[]> => {
      const result = await fetchDay(dayKey);
      if (!result) return [];
      setAvailability((current) => ({
        ...current,
        [dayKey]: { loading: false, error: result.error, slots: result.slots },
      }));
      return result.slots;
    },
    [fetchDay]
  );

  React.useEffect(() => {
    const controller = new AbortController();
    setOptionsLoading(true);
    fetch(`/api/bookings/options?slug=${encodeURIComponent(slug)}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
      cache: 'no-store',
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Payment options did not load.');
        return data as BookingOptions;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setOptions(data);
        setOptionsError('');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof Error && error.name === 'AbortError') return;
        setOptionsError('Payment options did not load. Pay at the venue is still available.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setOptionsLoading(false);
      });
    return () => controller.abort();
  }, [slug, optionsReloadKey]);

  React.useEffect(() => {
    if (!options) return;
    if (!options.pay_at_venue_enabled && options.online_enabled) setMethod('online');
    else if (!options.online_enabled) setMethod('pay_at_venue');
  }, [options]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    setUpiMode(isMobile ? 'app' : 'qr');
  }, []);

  const releaseActiveHold = React.useCallback((holdIdToRelease?: string | null) => {
    const targetId = holdIdToRelease ?? activeHoldRef.current;
    if (!targetId) return;
    if (activeHoldRef.current === targetId) activeHoldRef.current = null;
    setActiveHold((curr) => (curr?.holdId === targetId ? null : curr));
    try {
      void fetch(`/api/v1/booking-holds/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        keepalive: true,
      });
    } catch {
      // Best-effort release; DB 5-minute TTL reaps automatically.
    }
  }, []);

  React.useEffect(() => {
    activeHoldRef.current = activeHold?.holdId ?? null;
  }, [activeHold]);

  // Restore slot draft either from query params (survives subdomain -> bookturfly.in login)
  // or same-origin sessionStorage.
  const pendingDraftRestoreRef = React.useRef<SlotDraft | null>(null);
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    let draft: SlotDraft | null = null;
    try {
      const sp = new URLSearchParams(window.location.search);
      const qCourt = sp.get('bw_court');
      const qDate = sp.get('bw_date');
      const qStart = sp.get('bw_start');
      const qEnd = sp.get('bw_end');
      const qSport = sp.get('bw_sport');
      if (qCourt && qDate && qStart) {
        draft = {
          slug,
          courtId: qCourt,
          sport: qSport || '',
          date: qDate,
          anchorId: qStart,
          endId: qEnd || qStart,
        };
        sp.delete('bw_court');
        sp.delete('bw_sport');
        sp.delete('bw_date');
        sp.delete('bw_start');
        sp.delete('bw_end');
        const cleaned = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', cleaned);
      } else if (user) {
        const raw = window.sessionStorage.getItem(SLOT_DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SlotDraft;
          if (parsed.slug === slug) {
            draft = parsed;
            window.sessionStorage.removeItem(SLOT_DRAFT_KEY);
          }
        }
      }
    } catch {
      // Ignore storage or URL parse errors
    }

    if (!draft) return;
    if (draft.courtId && courts.some((c) => c.id === draft.courtId)) {
      setCourtId(draft.courtId);
    }
    if (draft.sport) setSport(draft.sport);
    if (draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
      setDate(draft.date);
      setWeekOffset(weekOffsetForDate(draft.date));
    }
    if (draft.anchorId) setAnchorId(draft.anchorId);
    if (draft.endId) setEndId(draft.endId);
    if (user) {
      pendingDraftRestoreRef.current = draft;
    }
  }, [courts, slug, user]);

  // Once restored day's slots finish loading for a newly signed-in user, advance right to details.
  React.useEffect(() => {
    const draft = pendingDraftRestoreRef.current;
    if (!draft || !user || step !== 'time') return;
    const loaded = availability[draft.date];
    if (!loaded || loaded.loading) return;
    pendingDraftRestoreRef.current = null;
    const result = buildConsecutiveSlotSelection(loaded.slots, draft.anchorId, draft.endId);
    if (result.ok) {
      setChosen(result.selection);
      setChosenDate(draft.date);
      setStep('details');
    }
  }, [availability, step, user]);

  function buildSlotDraftQuery(): string {
    const sp = new URLSearchParams();
    const targetDate = chosenDate || date;
    const targetAnchor = chosen?.start_slot_id || anchorId;
    const targetEnd = chosen?.end_slot_id || endId;
    if (courtId) sp.set('bw_court', courtId);
    if (sport) sp.set('bw_sport', sport);
    if (targetDate) sp.set('bw_date', targetDate);
    if (targetAnchor) sp.set('bw_start', targetAnchor);
    if (targetEnd) sp.set('bw_end', targetEnd);
    return sp.toString();
  }

  function persistSlotDraft() {
    try {
      const draft: SlotDraft = {
        slug,
        courtId,
        sport,
        date: chosenDate || date,
        anchorId: chosen?.start_slot_id || anchorId,
        endId: chosen?.end_slot_id || endId,
      };
      window.sessionStorage.setItem(SLOT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }

  React.useEffect(() => {
    if (user) return;
    const saved = loadRememberedDetails();
    if (!saved) return;
    setName((current) => current || saved.name);
    setPhone((current) => current || saved.phone);
    setEmail((current) => current || saved.email);
  }, [user]);

  React.useEffect(() => {
    const stored = loadPendingBooking(slug);
    if (!stored) return;
    setPending({
      code: stored.code,
      amountPaise: stored.amountPaise,
      balancePaise: stored.balancePaise ?? null,
      advancePaise: stored.advancePaise ?? null,
      expiresAt: stored.expiresAt,
      dateStr: stored.dateStr,
      startTime: stored.startTime,
      endTime: stored.endTime,
      courtName: stored.courtName,
      venueName: stored.venueName,
      lookupToken: stored.lookupToken,
      payment: stored.payment,
    });
  }, [slug]);

  React.useEffect(() => {
    if (!hasCourtStep && step === 'court') setStep('time');
  }, [hasCourtStep, step]);

  React.useEffect(() => {
    if (courts.length === 0) return;
    if (!courts.some((item) => item.id === courtId)) {
      setCourtId(courts[0].id);
      setSport(courts[0].supported_sports[0] || '');
    }
  }, [courts, courtId]);

  React.useEffect(() => {
    if (!court) return;
    if (!court.supported_sports.includes(sport)) {
      setSport(court.supported_sports[0] || '');
    }
  }, [court, sport]);

  React.useEffect(() => {
    if (!courtId) return;
    selectionRefreshRef.current = `${courtId}:${dateRef.current}:${refreshKey}`;
    const controller = new AbortController();
    setAvailability((current) => {
      const next = { ...current };
      for (const key of visibleKeys) {
        next[key] = { loading: true, error: '', slots: current[key]?.slots || [] };
      }
      return next;
    });
    for (const key of visibleKeys) {
      void fetchDay(key, controller.signal).then((result) => {
        if (!result || controller.signal.aborted) return;
        setAvailability((current) => ({
          ...current,
          [key]: { loading: false, error: result.error, slots: result.slots },
        }));
      });
    }
    return () => controller.abort();
  }, [courtId, fetchDay, refreshKey, visibleKeys]);

  React.useEffect(() => {
    if (!courtId) return;
    const key = `${courtId}:${date}:${refreshKey}`;
    if (selectionRefreshRef.current === key) return;
    if (!availability[date] || availability[date].loading) return;
    selectionRefreshRef.current = key;
    void refreshDay(date);
  }, [availability, courtId, date, refreshDay, refreshKey]);

  React.useEffect(() => {
    if (!courtId || pending || confirmed || closedStatus) return;
    if (step !== 'time' && step !== 'details' && step !== 'pay') return;
    let timer = 0;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible') await refreshDay(date);
      if (!stopped) timer = window.setTimeout(tick, 30_000);
    };
    timer = window.setTimeout(tick, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshDay(date);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [closedStatus, confirmed, courtId, date, pending, refreshDay, step]);

  React.useEffect(() => {
    if (!chosen || !chosenDate || step === 'time' || pending || confirmed || closedStatus) return;
    // When this player owns the active server hold for the chosen slot, their own
    // hold appears as `held` in `public_venue_day` - do NOT falsely flag it as stolen.
    if (activeHold && step === 'pay') return;
    const fresh = availability[chosenDate]?.slots;
    if (!fresh || fresh.length === 0) return;
    const stillAvailable = chosen.slots.every((snapshot) =>
      fresh.some((slot) => slot.slot_id === snapshot.slot_id && slot.status === 'available')
    );
    if (!stillAvailable && !conflict) {
      setConflict({
        message: 'That time was just taken. Pick another slot on this date.',
        alternatives: nearestAvailableSlots(fresh, chosen.start_time, 3),
      });
      setLiveMessage('That time was just taken. Pick another slot.');
      trackBookingEvent({ event: 'slot_conflict_shown', properties: { reason_code: 'slot_taken' } });
    }
  }, [activeHold, availability, chosen, chosenDate, closedStatus, confirmed, conflict, pending, step]);

  React.useEffect(() => {
    if (step !== 'time') return;
    if (!dayState || dayState.loading || dayState.error) return;
    const key = `${courtId}:${date}`;
    if (viewedDatesRef.current.has(key)) return;
    viewedDatesRef.current.add(key);
    trackBookingEvent({ event: 'slot_viewed', properties: { slots: dayState.slots.length } });
  }, [courtId, date, dayState, step]);

  React.useEffect(() => {
    if (otpProof && otpPhone !== cleanPhone) setOtpProof('');
  }, [cleanPhone, otpPhone, otpProof]);

  React.useEffect(() => {
    if (!pending?.lookupToken) return;
    let timer = 0;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible') {
        await refreshBookingStatus(pending.lookupToken);
      }
      if (!stopped) timer = window.setTimeout(tick, 5000);
    };
    timer = window.setTimeout(tick, 3000);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.lookupToken]);

  React.useEffect(() => {
    if (pending || confirmed || closedStatus || !chosen) return;
    const onLeave = () => {
      trackBookingEvent({ event: 'booking_abandoned', properties: { stage: step } });
    };
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, [chosen, closedStatus, confirmed, pending, step]);

  React.useEffect(() => {
    if (pending || confirmed || closedStatus || (step === 'details' && !user)) {
      setBookingDockState({ phase: 'hidden' });
      return;
    }
    const selection = step === 'time' ? liveSelection : chosen;
    if (!selection) {
      setBookingDockState({ phase: 'browse' });
      return;
    }
    const selectionDate = step === 'time' ? date : chosenDate || date;
    const ctaLabel = submitting
      ? 'Holding your slot...'
      : step === 'time'
        ? user
          ? 'Continue'
          : 'Sign in to book'
        : step === 'details'
          ? 'Continue to payment'
          : method === 'online'
            ? 'Pay online'
            : 'Reserve at venue';
    setBookingDockState({
      phase: 'selected',
      dateLabel: dateLabel(selectionDate, { weekday: 'short', day: 'numeric', month: 'short' }),
      timeLabel: `${timeLabel(selection.start_time)} to ${timeLabel(selection.end_time)}`,
      courtLabel: court?.name || '',
      priceLabel: formatPaiseToRupees(selection.total_paise),
      ctaLabel,
    });
  }, [chosen, chosenDate, closedStatus, confirmed, court?.name, date, liveSelection, method, pending, step, submitting, user]);

  React.useEffect(() => {
    const handler = () => primaryActionRef.current();
    window.addEventListener('turfly:booking-primary', handler);
    return () => window.removeEventListener('turfly:booking-primary', handler);
  }, []);

  React.useEffect(() => {
    const onSelectCourt = (event: Event) => {
      const courtTarget = (event as CustomEvent<{ courtId?: string }>).detail?.courtId;
      if (!courtTarget) return;
      const found = courts.find((item) => item.id === courtTarget);
      if (found) {
        releaseActiveHold();
        setCourtId(found.id);
        setSport(found.supported_sports[0] || '');
        setChosen(null);
        setAnchorId('');
        setEndId('');
        setConflict(null);
        setPartialNote('');
        setStep('time');
      }
      document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener('turfly:select-court', onSelectCourt);
    return () => window.removeEventListener('turfly:select-court', onSelectCourt);
  }, [courts, releaseActiveHold]);

  React.useEffect(() => {
    return () => setBookingDockState({ phase: 'browse' });
  }, []);

  React.useEffect(() => {
    // Never hijack scroll or paint a focus ring on initial page load; only move
    // focus after the user actually transitions steps or finishes a booking.
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const target = confirmed ? 'booking-confirmed-title' : pending || closedStatus ? 'booking-pending-title' : 'booking-step-title';
    const timer = window.setTimeout(() => document.getElementById(target)?.focus({ preventScroll: false }), 0);
    return () => window.clearTimeout(timer);
  }, [closedStatus, confirmed, pending, step]);

  React.useEffect(() => {
    if (confirmed || pending || closedStatus) return;
    setLiveMessage(`Step ${stepIndex + 1} of ${stepKeys.length}: ${STEP_LABELS[step]}`);
  }, [closedStatus, confirmed, pending, step, stepIndex, stepKeys.length]);

  async function refreshBookingStatus(token: string): Promise<'confirmed' | 'closed' | 'pending' | 'error'> {
    try {
      const response = await fetch(`/api/bookings/status?token=${encodeURIComponent(token)}`, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.booking) return 'error';
      const payload = data.booking as BookingStatusPayload;

      if (
        payload.awaiting_verification &&
        payload.status === 'confirmed' &&
        pending?.payment
      ) {
        setPending((current) =>
          current
            ? {
                ...current,
                amountPaise: payload.amount_paise,
                balancePaise: payload.balance_paise ?? current.balancePaise ?? null,
                expiresAt: payload.expires_at || current.expiresAt,
              }
            : current
        );
        return 'pending';
      }

      if (payload.status === 'confirmed' || payload.status === 'checked_in' || payload.status === 'completed') {
        const next = confirmedFromStatus(payload, token);
        activeHoldRef.current = null;
      setActiveHold(null);
      setConfirmed(next);
        setPending(null);
        setClosedStatus(null);
        clearPendingBooking();
        if (!eventsRef.current.has(`paid:${payload.code}`)) {
          eventsRef.current.add(`paid:${payload.code}`);
          const eventMethod = payload.payment_method === 'pay_at_venue' ? 'pay_at_venue' : 'upi';
          trackBookingEvent({
            event: 'payment_succeeded',
            properties: { method: eventMethod, amount_paise: payload.amount_paise },
          });
          trackBookingEvent({
            event: 'booking_confirmed',
            properties: { method: eventMethod, amount_paise: payload.amount_paise },
          });
        }
        return 'confirmed';
      }

      if (
        payload.status === 'expired' ||
        payload.status === 'cancelled_by_customer' ||
        payload.status === 'cancelled_by_venue' ||
        payload.status === 'no_show' ||
        payload.payment_status === 'failed'
      ) {
        setPending(null);
        setClosedStatus(
          payload.status === 'expired'
            ? 'expired'
            : payload.status === 'cancelled_by_customer' ||
                payload.status === 'cancelled_by_venue' ||
                payload.status === 'no_show'
              ? 'cancelled'
              : 'failed'
        );
        clearPendingBooking();
        setLiveMessage(
          payload.status === 'expired'
            ? 'Payment window expired. Choose another time.'
            : 'This booking is no longer active. Choose another time.'
        );
        if (!eventsRef.current.has(`failed:${payload.code}`)) {
          eventsRef.current.add(`failed:${payload.code}`);
          trackBookingEvent({
            event: 'payment_failed',
            properties: {
              method: 'upi',
              reason_code:
                payload.status === 'expired'
                  ? 'payment_expired'
                  : payload.payment_status === 'failed'
                    ? 'payment_failed'
                    : 'booking_cancelled',
            },
          });
        }
        return 'closed';
      }

      setPending((current) =>
        current
          ? {
              ...current,
              amountPaise: payload.amount_paise,
              expiresAt: payload.expires_at || current.expiresAt,
            }
          : current
      );
      return 'pending';
    } catch {
      return 'error';
    }
  }

  async function handleExpiry() {
    if (!pending) return;
    if (!eventsRef.current.has(`expired:${pending.code}`)) {
      eventsRef.current.add(`expired:${pending.code}`);
      trackBookingEvent({ event: 'hold_expired', properties: {} });
    }
    const result = await refreshBookingStatus(pending.lookupToken);
    if (result === 'pending' || result === 'error') {
      setPending(null);
      setClosedStatus('expired');
      clearPendingBooking();
      setLiveMessage('Payment window expired. Choose another time.');
    }
  }

  async function handleManualCheck() {
    if (!pending) return;
    setChecking(true);
    await refreshBookingStatus(pending.lookupToken);
    setChecking(false);
  }

  function startAnother() {
    releaseActiveHold();
    idempotencyRef.current = null;
    setPending(null);
    setConfirmed(null);
    setClosedStatus(null);
    clearPendingBooking();
    setChosen(null);
    setAnchorId('');
    setEndId('');
    setPartialNote('');
    setConflict(null);
    setFormError('');
    setFieldIssue(null);
    setCheckoutNote('');
    setChecking(false);
    setCoupon('');
    setOtpProof('');
    setOtpPhone('');
    setOtpResetKey((key) => key + 1);
    setMethod(options?.pay_at_venue_enabled === false && options?.online_enabled ? 'online' : 'pay_at_venue');
    setStep(hasCourtStep ? 'court' : 'time');
    setRefreshKey((key) => key + 1);
  }

  function selectCourt(id: string, supportedSports: string[]) {
    if (id === courtId) return;
    releaseActiveHold();
    setCourtId(id);
    setSport((prev) => (prev && supportedSports.includes(prev) ? prev : supportedSports[0] || ''));
    setChosen(null);
    setAnchorId('');
    setEndId('');
    setConflict(null);
    setPartialNote('');
  }

  function selectDate(key: string) {
    releaseActiveHold();
    setDate(key);
    setWeekOffset(weekOffsetForDate(key));
    setChosen(null);
    setAnchorId('');
    setEndId('');
    setConflict(null);
    setPartialNote('');
    setStep('time');
  }

  function changeWeek(next: number) {
    const clamped = Math.max(0, Math.min(MAX_WEEK_OFFSET, next));
    setWeekOffset(clamped);
    const nextDays = buildDateRange(clamped);
    if (!nextDays.some((day) => day.key === date)) {
      setDate(nextDays[0]?.key || date);
      setChosen(null);
      setAnchorId('');
      setEndId('');
      setConflict(null);
      setStep('time');
    }
  }

  function goToNextOpenDay() {
    const index = days.findIndex((day) => day.key === date);
    const later = index >= 0 ? days.slice(index + 1) : [];
    const candidate = later.find((day) => summarizeDay(availability[day.key]).status === 'open');
    setConflict(null);
    setPartialNote('');
    setChosen(null);
    setAnchorId('');
    setEndId('');
    setStep('time');
    if (candidate) {
      selectDate(candidate.key);
      return;
    }
    if (weekOffset < MAX_WEEK_OFFSET) changeWeek(weekOffset + 1);
  }

  function tapSlot(slot: Slot) {
    if (slot.status !== 'available') return;
    setConflict(null);
    if (!anchorId || !endId) {
      setAnchorId(slot.slot_id);
      setEndId(slot.slot_id);
      setPartialNote('Tap another slot to extend, or continue with this slot.');
      return;
    }
    if (slot.slot_id === anchorId) {
      setEndId(slot.slot_id);
      setPartialNote('Tap another slot to extend, or continue with this slot.');
      return;
    }
    const result = buildConsecutiveSlotSelection(slots, anchorId, slot.slot_id);
    if (result.ok) {
      if (result.selection.duration_minutes > 300) {
        setPartialNote('Selections are limited to 5 hours. Pick a shorter range.');
        return;
      }
      setEndId(slot.slot_id);
      setPartialNote('');
      return;
    }
    if (result.reason === 'not_consecutive') {
      setAnchorId(slot.slot_id);
      setEndId(slot.slot_id);
      setPartialNote('Selections must be consecutive. Started a new selection here.');
      return;
    }
    if (result.reason === 'unavailable') {
      setPartialNote('That range includes a taken slot. Pick a shorter range.');
    }
  }

  function clearSelection() {
    setAnchorId('');
    setEndId('');
    setChosen(null);
    setPartialNote('');
    setConflict(null);
  }

  function continueFromTime() {
    if (!liveSelection) {
      setPartialNote('Tap a start time first.');
      return;
    }
    const result = buildConsecutiveSlotSelection(
      slots,
      liveSelection.start_slot_id,
      liveSelection.end_slot_id
    );
    if (!result.ok) {
      setPartialNote('That time is no longer available. Pick another.');
      setRefreshKey((key) => key + 1);
      return;
    }
    if (result.selection.duration_minutes > 300) {
      setPartialNote('Selections are limited to 5 hours. Pick a shorter range.');
      return;
    }
    setChosen(result.selection);
    setChosenDate(date);
    setConflict(null);
    setPartialNote('');
    setFormError('');
    setFieldIssue(null);
    trackBookingEvent({
      event: 'slot_selected',
      properties: { duration_minutes: result.selection.duration_minutes },
    });
    setLiveMessage(
      `Selected ${result.selection.duration_minutes} minutes from ${timeLabel(result.selection.start_time)} to ${timeLabel(result.selection.end_time)}.`
    );

    const hasValidSavedContact =
      Boolean(user) &&
      validatePhoneStrict(phone, 'IN').valid &&
      !validateMeaningfulText(name, 'Name', 2, 120) &&
      (!email.trim() || validateEmailStrict(email).valid);

    if (hasValidSavedContact) {
      void acquireHoldAndAdvance(result.selection, date);
      return;
    }

    setStep('details');
  }

  function changeTime() {
    releaseActiveHold();
    if (chosen) {
      setAnchorId(chosen.start_slot_id);
      setEndId(chosen.end_slot_id);
    }
    setConflict(null);
    setFormError('');
    setStep('time');
  }

  function chooseAlternative(slot: Slot) {
    const result = buildConsecutiveSlotSelection([slot], slot.slot_id, slot.slot_id);
    if (!result.ok) return;
    setChosen(result.selection);
    setChosenDate(chosenDate || date);
    setAnchorId(slot.slot_id);
    setEndId(slot.slot_id);
    setConflict(null);
    setFormError('');
    setLiveMessage(`${timeLabel(slot.start_time)} selected instead.`);
    trackBookingEvent({
      event: 'slot_selected',
      properties: { duration_minutes: result.selection.duration_minutes },
    });
  }

  function validateDetails(): boolean {
    const phoneCheck = validatePhoneStrict(phone, 'IN');
    if (!phoneCheck.valid) {
      setFieldIssue({
        field: 'phone',
        message: phoneCheck.error || 'Enter an exact 10-digit Indian mobile number.',
      });
      window.setTimeout(() => document.getElementById('bw-phone')?.focus(), 0);
      return false;
    }
    const nameErr = validateMeaningfulText(name, 'Name', 2, 120);
    if (nameErr) {
      setFieldIssue({ field: 'name', message: nameErr });
      window.setTimeout(() => document.getElementById('bw-name')?.focus(), 0);
      return false;
    }
    if (email.trim()) {
      const emailCheck = validateEmailStrict(email);
      if (!emailCheck.valid) {
        setFieldIssue({
          field: 'email',
          message: emailCheck.error || 'Enter a valid email address with @, or leave it blank.',
        });
        window.setTimeout(() => document.getElementById('bw-email')?.focus(), 0);
        return false;
      }
    }
    setFieldIssue(null);
    return true;
  }

  async function acquireHoldAndAdvance(
    selection: SlotSelection<Slot>,
    selectionDate: string
  ) {
    if (holdingSlot) return;
    setFormError('');
    saveRememberedDetails({ name: name.trim(), phone: cleanPhone, email: email.trim() });
    trackBookingEvent({
      event: 'details_submitted',
      properties: { has_email: Boolean(email.trim()) },
    });

    // Lock a real 5-minute Postgres hold as the player enters payment so no other
    // captain can steal the slot while they scan QR or approve UPI.
    const holdSignature = `${selection.slots[0].court_id}|${sport}|${selectionDate}|${selection.start_time}|${selection.duration_minutes}`;
    if (
      activeHold &&
      activeHold.signature === holdSignature &&
      Date.parse(activeHold.expiresAt) > Date.now() + 15_000
    ) {
      setStep('pay');
      return;
    }

    setHoldingSlot(true);
    try {
      const res = await fetch('/api/v1/booking-holds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          court_id: selection.slots[0].court_id,
          sport_slug: sport,
          date: selectionDate,
          start_time: selection.start_time,
          duration_minutes: selection.duration_minutes,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { hold_id?: string; expires_at?: string; amount_paise?: number };
        error?: { code?: string; message?: string };
      };
      if (res.ok && json.data?.hold_id && json.data?.expires_at) {
        setActiveHold({
          holdId: json.data.hold_id,
          expiresAt: json.data.expires_at,
          amountPaise: Number(json.data.amount_paise ?? selection.total_paise),
          signature: holdSignature,
        });
        setConflict(null);
        setStep('pay');
        return;
      }
      if (res.status === 401 || json.error?.code === 'unauthorized') {
        setFormError('Your session expired. Sign in again to hold this slot.');
        setStep('details');
        return;
      }
      if (res.status === 409) {
        const code = json.error?.code || '';
        if (code === 'slot_not_available' || code === 'slot_unavailable') {
          const fresh = selectionDate ? await refreshDay(selectionDate) : [];
          setConflict({
            message: 'That slot was just taken. Pick another time.',
            alternatives: nearestAvailableSlots(fresh, selection.start_time, 3),
          });
          setStep('pay');
          return;
        }
        setFormError(
          code === 'outside_operating_hours'
            ? 'That time is outside the venue opening hours. Pick another slot.'
            : 'Could not hold that slot right now. Please pick another time.'
        );
        setStep('details');
        return;
      }
      // Transient hold failure: still allow advancing to pay, where POST /api/bookings will acquire the hold atomically.
      setActiveHold(null);
      setStep('pay');
    } catch {
      setActiveHold(null);
      setStep('pay');
    } finally {
      setHoldingSlot(false);
    }
  }

  async function handleDetailsSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (holdingSlot) return;
    setFormError('');
    if (!validateDetails()) return;
    if (!chosen || !chosenDate) {
      setStep('time');
      return;
    }
    await acquireHoldAndAdvance(chosen, chosenDate);
  }

  async function handleBookingError(status: number, data: Record<string, unknown>) {
    const code = String(data.code || '');
    const message = String(data.error || '');
    if (status === 401 || code === 'auth_required' || code === 'unauthorized') {
      setStep('details');
      setFormError(message || 'Please sign in with Google or email to book a slot.');
      setLiveMessage('Sign in required to complete booking.');
      return;
    }
    if (status === 409 && (code === 'slot_unavailable' || /slot/i.test(message))) {
      idempotencyRef.current = null;
      const fresh = chosenDate ? await refreshDay(chosenDate) : [];
      setConflict({
        message: 'That slot was just taken. Pick another time.',
        alternatives: nearestAvailableSlots(fresh, chosen?.start_time || null, 3),
      });
      setFormError('');
      trackBookingEvent({ event: 'slot_conflict_shown', properties: { reason_code: 'slot_taken' } });
      setLiveMessage('That slot was just taken. Pick another time.');
      return;
    }
    if (code === 'otp_required' || code === 'otp_invalid') {
      setOtpProof('');
      setOtpResetKey((key) => key + 1);
      setFormError(message || 'Verify your mobile number again.');
      return;
    }
    if (code === 'hold_expired') {
      idempotencyRef.current = null;
      setPending(null);
      setClosedStatus('expired');
      clearPendingBooking();
      setLiveMessage('Your hold expired. Choose another time.');
      return;
    }
    setFormError(message || 'Could not complete the booking. Try again.');
  }

  function buildConfirmed(
    booking: Record<string, unknown>,
    token: string | undefined
  ): ConfirmedBooking | null {
    if (!chosen || !chosenDate) return null;
    const publicCode = String(booking.public_code || '');
    if (!publicCode) return null;
    return {
      code: publicCode,
      amountPaise: Number(booking.amount_paise || chosen.total_paise),
      balancePaise:
        booking.balance_paise === undefined || booking.balance_paise === null
          ? null
          : Number(booking.balance_paise),
      status: String(booking.status || 'confirmed'),
      paymentStatus: String(booking.payment_status || 'pending'),
      paymentMethod: method === 'online' ? onlineMethod : 'pay_at_venue',
      dateStr: chosenDate,
      startTime: chosen.start_time,
      endTime: chosen.end_time,
      courtName: court?.name || '',
      venueName: displayVenueName,
      mapsUrl: options?.venue.maps_url || null,
      reviewUrl: options?.review_url || null,
      endsAtMs: endTimeToMs(chosenDate, chosen.end_time),
      lookupToken: token,
    };
  }

  function startProviderCheckout(booking: PendingBooking, payment: PaymentInfo, token: string) {
    if (payment.provider === 'razorpay_partner_upi') {
      setCheckoutNote('Complete your UPI payment using GPay, PhonePe, Paytm, or scan the QR below.');
      return;
    }
    if (payment.provider === 'mock') {
      setCheckoutNote('Test payment mode is active. No real money is taken. Confirm with the mock webhook.');
      return;
    }
    if (isUpiUri(payment.checkout_url) || isUpiUri(payment.upi_uri)) return;
    if (isHttpUrl(payment.checkout_url)) {
      setCheckoutNote('Opening secure checkout...');
      window.setTimeout(() => {
        if (payment.checkout_url) window.location.assign(payment.checkout_url);
      }, 400);
      return;
    }
    if (payment.provider === 'razorpay') {
      const keyId = typeof payment.config?.key_id === 'string' ? payment.config.key_id : '';
      if (!keyId) {
        setCheckoutNote('Online checkout is not configured correctly. Check the payment status or contact the venue.');
        return;
      }
      void openRazorpayCheckout({
        keyId,
        amountPaise: booking.amountPaise,
        currency: 'INR',
        name: displayVenueName,
        description: `Booking ${booking.code}`,
        orderId: payment.provider_order_id,
        prefill: {
          name: name.trim() || undefined,
          email: email.trim() || undefined,
          contact: cleanPhone ? `+91${cleanPhone}` : undefined,
        },
        onSuccess: () => {
          setCheckoutNote('Payment submitted. Confirming with the provider.');
          void refreshBookingStatus(token);
        },
        onDismiss: () => {
          setCheckoutNote('Checkout closed before completion. You can check the status or pay at the venue if offered.');
        },
      }).catch(() => {
        setCheckoutNote('Could not open the secure checkout. Use Check payment status or contact the venue.');
      });
      return;
    }
    if (payment.provider === 'cashfree') {
      const session =
        typeof payment.config?.payment_session_id === 'string'
          ? payment.config.payment_session_id
          : '';
      if (!session) {
        setCheckoutNote('Checkout could not open automatically. Use Check payment status.');
        return;
      }
      const mode = payment.config?.mode === 'sandbox' ? 'sandbox' : 'production';
      void openCashfreeCheckout(mode, session)
        .then((opened) => {
          if (!opened) setCheckoutNote('Checkout could not open. Use Check payment status.');
        })
        .catch(() => setCheckoutNote('Checkout could not open. Use Check payment status.'));
      return;
    }
    setCheckoutNote('Checkout could not open automatically. Use Check payment status or contact the venue.');
  }

  async function submitBooking() {
    if (!chosen || !chosenDate || submitting) return;
    if (optionsLoading) {
      setFormError('Payment options are still loading. Try again in a moment.');
      return;
    }
    if (!sport) {
      setFormError('Choose a sport before booking.');
      setStep(hasCourtStep ? 'court' : 'time');
      return;
    }
    if (conflict) {
      setFormError('Pick another time before paying.');
      return;
    }
    if (!validateDetails()) {
      setStep('details');
      return;
    }
    if (method === 'online' && otpRequired && !otpProof) {
      setFormError('Verify your mobile number to pay online.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    trackBookingEvent({
      event: 'checkout_started',
      properties: { method: analyticsMethod(method, onlineMethod) },
    });

    const visitAttribution = readSessionVisitAttribution();
    const holdSignature = `${chosen.slots[0].court_id}|${sport}|${chosenDate}|${chosen.start_time}|${chosen.duration_minutes}`;
    const validHoldId =
      activeHold &&
      activeHold.signature === holdSignature &&
      Date.parse(activeHold.expiresAt) > Date.now() + 5_000
        ? activeHold.holdId
        : undefined;
    const payload = {
      slug,
      court_id: chosen.slots[0].court_id,
      sport_slug: sport,
      date: chosenDate,
      start_time: chosen.start_time,
      duration_minutes: chosen.duration_minutes,
      customer_name: name.trim(),
      customer_phone: `+91${cleanPhone}`,
      customer_email: email.trim() || '',
      team_size: teamSize,
      coupon_code: coupon.trim() || undefined,
      hold_id: validHoldId,
      payment_method: method === 'online' ? onlineMethod : 'pay_at_venue',
      otp_proof: method === 'online' && otpRequired ? otpProof : undefined,
      attribution: visitAttribution || undefined,
    };

    const signature = JSON.stringify(payload);
    if (!idempotencyRef.current || idempotencyRef.current.signature !== signature) {
      idempotencyRef.current = { signature, key: newIdempotencyKey() };
    }
    const toastId = toast.loading('Holding your slot while we check availability.');

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyRef.current.key,
        },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        await handleBookingError(response.status, data);
        toast.error(String(data.error || 'Could not complete the booking.'), { id: toastId });
        return;
      }

      saveRememberedDetails({ name: name.trim(), phone: cleanPhone, email: email.trim() });
      const token = String(data.lookup_token || data.guest_token || '');
      const booking = (data.booking || {}) as Record<string, unknown>;
      const payment = data.payment as PaymentInfo | undefined;

      if (payment) {
        const pendingBooking: PendingBooking = {
          code: String(booking.public_code || ''),
          amountPaise: Number(booking.total_amount_paise || booking.amount_paise || chosen.total_paise),
          balancePaise:
            booking.balance_paise === undefined || booking.balance_paise === null
              ? null
              : Number(booking.balance_paise),
          advancePaise:
            booking.advance_paise === undefined || booking.advance_paise === null
              ? null
              : Number(booking.advance_paise),
          expiresAt: String(data.expires_at || booking.expires_at || '') || null,
          dateStr: chosenDate,
          startTime: chosen.start_time,
          endTime: chosen.end_time,
          courtName: court?.name || '',
          venueName: displayVenueName,
          lookupToken: token,
          payment,
        };
        if (!pendingBooking.code || !pendingBooking.lookupToken) {
          setFormError('Online payment started but the pass could not be saved. Contact the venue with your booking code.');
          return;
        }
        savePendingBooking({
          slug,
          code: pendingBooking.code,
          amountPaise: pendingBooking.amountPaise,
          balancePaise: pendingBooking.balancePaise,
          advancePaise: pendingBooking.advancePaise,
          expiresAt: pendingBooking.expiresAt,
          dateStr: pendingBooking.dateStr,
          startTime: pendingBooking.startTime,
          endTime: pendingBooking.endTime,
          courtName: pendingBooking.courtName,
          venueName: pendingBooking.venueName,
          lookupToken: pendingBooking.lookupToken,
          payment: pendingBooking.payment,
        });
        toast.info('Slot reserved. Redirecting to UPI checkout...', { id: toastId });
        const bookingId =
          typeof booking.id === 'string' && booking.id
            ? booking.id
            : typeof payment.config?.booking_id === 'string'
              ? payment.config.booking_id
              : '';
        if (
          bookingId &&
          (payment.provider === 'razorpay_partner_upi' || payment.provider === 'direct_merchant_upi')
        ) {
          // Hold has been converted into a booking; clear local hold ref and redirect
          // BEFORE calling setPending so BookingWidget never mounts a duplicate inline QR.
          activeHoldRef.current = null;
          setActiveHold(null);
          const checkoutMode = upiMode === 'qr' ? 'qr' : 'app';
          window.location.assign(
            `/checkout/${encodeURIComponent(bookingId)}?token=${encodeURIComponent(token)}&mode=${checkoutMode}&autostart=1`
          );
          return;
        }
        setPending(pendingBooking);
        startProviderCheckout(pendingBooking, payment, token);
        return;
      }

      const next = buildConfirmed(booking, token);
      if (!next) {
        setFormError('Booking confirmed but the pass could not be displayed. Contact the venue with your booking code.');
        return;
      }
      activeHoldRef.current = null;
      setActiveHold(null);
      setConfirmed(next);
      clearPendingBooking();
      trackBookingEvent({
        event: 'booking_confirmed',
        properties: {
          method: analyticsMethod(method, onlineMethod),
          amount_paise: next.amountPaise,
        },
      });
      toast.success('Booking confirmed. Your pass is ready.', { id: toastId });
    } catch {
      setFormError('Network error. Check your connection and try again.');
      toast.error('Network error. Check your connection and try again.', { id: toastId });
    } finally {
      setSubmitting(false);
    }
  }

  function handlePrimaryAction() {
    if (submitting) return;
    if (step === 'court') {
      setStep('time');
      return;
    }
    if (step === 'time') {
      continueFromTime();
      return;
    }
    if (step === 'details') {
      detailsRef.current?.requestSubmit();
      return;
    }
    if (step === 'pay') {
      if (optionsLoading) {
        setFormError('Payment options are still loading. Try again in a moment.');
        return;
      }
      if (conflict) {
        setFormError('Pick another time before paying.');
        return;
      }
      if (otpRequired && !otpProof) {
        setFormError('Verify your mobile number to pay online.');
        return;
      }
      void submitBooking();
    }
  }

  primaryActionRef.current = handlePrimaryAction;


  if (pending) {
    return (
      <section id="book" aria-labelledby="booking-title" className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <h2 id="booking-title" className="sr-only">Book a slot</h2>
        <p className="sr-only" role="status" aria-live="polite">{liveMessage}</p>
        <PendingPanel
          pending={pending}
          slug={slug}
          onCheck={handleManualCheck}
          onExpire={handleExpiry}
          onChooseAnother={startAnother}
          checking={checking}
          note={checkoutNote}
        />
      </section>
    );
  }

  if (confirmed) {
    return (
      <section id="book" aria-labelledby="booking-title" className={cn('rounded-lg border border-border bg-card p-4 sm:p-5', standalone && 'pb-28 lg:pb-5')}>
        <h2 id="booking-title" className="sr-only">Book a slot</h2>
        <p className="sr-only" role="status" aria-live="polite">{liveMessage}</p>
        <ConfirmedPanel booking={confirmed} slug={slug} onAnother={startAnother} />
      </section>
    );
  }

  if (closedStatus) {
    return (
      <section id="book" aria-labelledby="booking-title" className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <h2 id="booking-title" className="sr-only">Book a slot</h2>
        <p className="sr-only" role="status" aria-live="polite">{liveMessage}</p>
        <ClosedPanel status={closedStatus} onChooseAnother={startAnother} />
      </section>
    );
  }

  if (courts.length === 0) {
    return (
      <section id="book" aria-labelledby="booking-title" className="rounded-lg border border-border bg-card p-6">
        <h2 id="booking-title" className="font-display text-xl font-semibold text-foreground">Book a slot</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This venue has no bookable courts yet. Check back soon or contact the venue.
        </p>
      </section>
    );
  }

  const index = days.findIndex((day) => day.key === date);
  const laterDays = index >= 0 ? days.slice(index + 1) : [];
  const nextOpenDay = laterDays.find((day) => summarizeDay(availability[day.key]).status === 'open');
  const nextLoadingDay = laterDays.find((day) => summarizeDay(availability[day.key]).status === 'loading');
  const nextDayCandidate = nextOpenDay || nextLoadingDay;
  const nextActionLabel = nextDayCandidate
    ? `Try ${dateLabel(nextDayCandidate.key, { weekday: 'short', day: 'numeric', month: 'short' })}`
    : weekOffset < MAX_WEEK_OFFSET
      ? 'Check next week'
      : 'Pick another date';

  const otpNode = otpRequired ? (
    <OtpPanel
      key={otpResetKey}
      phone={`+91${cleanPhone}`}
      proofActive={Boolean(otpProof)}
      onVerified={(proof) => {
        setOtpProof(proof);
        setOtpPhone(cleanPhone);
        setFormError('');
      }}
      disabled={submitting}
    />
  ) : null;

  return (
    <section
      id="book"
      aria-labelledby="booking-title"
      className={cn(
        'w-full min-w-0 overflow-x-clip rounded-2xl border border-border bg-card pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0',
        standalone && 'pb-[calc(8rem+env(safe-area-inset-bottom))] lg:pb-0'
      )}
    >
      <div className="flex items-start justify-between gap-2.5 border-b border-border px-3.5 py-4 min-[375px]:px-4 sm:px-5 sm:py-5">
        <div className="min-w-0">
          <h2 id="booking-title" className="font-display text-xl font-semibold text-foreground">Book a slot</h2>
          <p className="mt-1 text-xs font-medium leading-5 text-muted-foreground">
            Tap an available green slot, add your name &amp; WhatsApp number, then confirm via UPI or Pay at Venue.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-primary">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden /> Live
        </span>
      </div>

      <div className="border-b border-border px-4 py-3 sm:px-5">
        <Stepper
          steps={stepKeys.map((key) => ({ label: STEP_LABELS[key] }))}
          current={stepIndex + 1}
          onStepClick={(number) => {
            const target = stepKeys[number - 1];
            if (!target) return;
            if (number - 1 <= stepIndex) {
              setConflict(null);
              setFormError('');
              setStep(target);
            }
          }}
        />
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
            style={{ width: `${((stepIndex + 1) / stepKeys.length) * 100}%` }}
          />
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{liveMessage}</p>

      <div className="grid min-w-0 gap-6 p-3.5 min-[375px]:p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div key={step} className="min-w-0 space-y-5 motion-safe:animate-fade-up">
          {step === 'court' && (
            <div className="space-y-5">
              <h3 id="booking-step-title" tabIndex={-1} className="font-display text-lg font-semibold text-foreground">
                {allSports.length > 1 ? 'Select sport & court' : 'Choose a court'}
              </h3>

              {allSports.length > 1 && (
                <fieldset>
                  <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Select sport
                  </legend>
                  <div className="grid grid-cols-2 gap-2.5">
                    {allSports.map((sportKey) => (
                      <SportIconTile
                        key={sportKey}
                        slug={sportKey}
                        label={sportName(sportKey)}
                        selected={sport === sportKey}
                        openCount={sport === sportKey && summary.status === 'open' ? summary.open : undefined}
                        onSelect={() => {
                          setSport(sportKey);
                          if (court && !court.supported_sports.includes(sportKey)) {
                            const matchingCourt = courts.find((c) => c.supported_sports.includes(sportKey));
                            if (matchingCourt) selectCourt(matchingCourt.id, matchingCourt.supported_sports);
                          }
                        }}
                      />
                    ))}
                  </div>
                </fieldset>
              )}

              {courts.length > 1 && (
                <fieldset>
                  <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Select court
                  </legend>
                  <div role="group" aria-label="Courts" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {courts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={courtId === item.id}
                        onClick={() => selectCourt(item.id, item.supported_sports)}
                        className={cn(
                          'min-h-12 rounded-xl border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                          courtId === item.id
                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                        )}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              <Button type="button" variant="premium" size="lg" className="w-full sm:w-auto" onClick={() => setStep('time')} disabled={!sport}>
                Next: Pick time <ArrowRight aria-hidden />
              </Button>
            </div>
          )}

          {step === 'time' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="booking-step-title" tabIndex={-1} className="font-display text-lg font-semibold text-foreground">
                  Book your slot
                </h3>
                {court && (
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    {court.name}{sport ? ` · ${sportName(sport)}` : ''}
                  </span>
                )}
              </div>

              {hasCourtOptions && (
                <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-3">
                  {allSports.length > 1 && (
                    <div>
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        Select sport
                      </p>
                      <div role="group" aria-label="Sports" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {allSports.map((sportKey) => (
                          <SportIconTile
                            key={sportKey}
                            slug={sportKey}
                            label={sportName(sportKey)}
                            selected={sport === sportKey}
                            openCount={sport === sportKey && summary.status === 'open' ? summary.open : undefined}
                            onSelect={() => {
                              setSport(sportKey);
                              if (court && !court.supported_sports.includes(sportKey)) {
                                const matchingCourt = courts.find((c) => c.supported_sports.includes(sportKey));
                                if (matchingCourt) selectCourt(matchingCourt.id, matchingCourt.supported_sports);
                              }
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {eligibleCourts.length > 1 && (
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                        Court / Pitch
                      </p>
                      <div role="group" aria-label="Courts" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {eligibleCourts.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={courtId === item.id}
                            onClick={() => selectCourt(item.id, item.supported_sports)}
                            className={cn(
                              'min-h-11 rounded-xl border px-3.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              courtId === item.id
                                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                            )}
                          >
                            {item.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <DateRail
                days={days}
                date={date}
                availability={availability}
                weekOffset={weekOffset}
                maxWeekOffset={MAX_WEEK_OFFSET}
                onPrev={() => changeWeek(weekOffset - 1)}
                onNext={() => changeWeek(weekOffset + 1)}
                onSelect={selectDate}
              />

              <div className="rounded-lg border border-border bg-background p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="truncate">{fullDate}</span>
                    </p>
                    <p role="status" className="mt-1 text-xs font-medium leading-5 text-muted-foreground">
                      {summaryCopy(summary)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRefreshKey((key) => key + 1)}
                    disabled={loading}
                    aria-label="Refresh availability"
                    className="grid size-11 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RefreshCw className={cn('size-4', loading && 'motion-safe:animate-spin')} aria-hidden />
                  </button>
                </div>
              </div>

              {loading && (
                <div aria-hidden className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, index) => (
                    <div key={index} className="h-[70px] animate-pulse rounded-md bg-muted" />
                  ))}
                </div>
              )}

              {!loading && loadError && (
                <div role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 p-4">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-destructive">Availability did not load</p>
                      <p className="mt-0.5 text-xs leading-5 text-destructive/90">{loadError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRefreshKey((key) => key + 1)}
                    className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border border-destructive/30 bg-background px-4 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 sm:w-auto"
                  >
                    <RefreshCw className="size-3.5" aria-hidden /> Try again
                  </button>
                </div>
              )}

              {!loading && !loadError && summary.status !== 'open' && (
                <div className="rounded-lg border border-dashed border-border bg-card px-4 py-7 text-center">
                  <CalendarDays className="mx-auto size-5 text-muted-foreground" aria-hidden />
                  <p className="mt-2 text-sm font-semibold text-foreground">{emptyCopy.title}</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{emptyCopy.body}</p>
                  <button
                    type="button"
                    onClick={goToNextOpenDay}
                    className="mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {nextActionLabel} <ArrowRight className="size-3.5" aria-hidden />
                  </button>
                </div>
              )}

              {!loading && !loadError && summary.status === 'open' && (
                <div className="space-y-4">
                  <SlotGrid slots={slots} selectedIds={selectedIds} onTap={tapSlot} />
                  <SlotLegend slots={slots} />
                </div>
              )}

              {liveSelection ? (
                <div role="status" className="rounded-md border border-primary/30 bg-primary/[0.04] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {liveSelection.duration_minutes} minutes, {timeLabel(liveSelection.start_time)} to{' '}
                        {timeLabel(liveSelection.end_time)}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                        {partialNote ||
                          (liveSelection.slots.length === 1
                            ? 'Tap the next slot to extend, or continue with this slot.'
                            : 'Tap a later slot to extend, or continue with this range.')}
                      </p>
                    </div>
                    <p className="shrink-0 font-display text-lg font-semibold tabular-nums text-foreground">
                      {formatPaiseToRupees(liveSelection.total_paise)}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <Button
                      type="button"
                      variant="premium"
                      size="lg"
                      className="min-h-11 flex-1 sm:flex-none"
                      onClick={continueFromTime}
                    >
                      {user ? 'Continue to details' : 'Sign in to book'} <ArrowRight aria-hidden />
                    </Button>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="min-h-11 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Clear selection
                    </button>
                  </div>
                  <div className="mt-3">
                    <SquadSplitCard
                      mode="preview"
                      venueName={displayVenueName || 'This turf'}
                      venueUrl={typeof window !== 'undefined' ? window.location.origin : `https://${slug}.bookturfly.in`}
                      totalPriceRupees={Math.round(liveSelection.total_paise / 100)}
                      courtName={court?.name || 'Court 1'}
                      formattedDate={dateLabel(date, { weekday: 'short', day: 'numeric', month: 'short' })}
                      slotTime={`${timeLabel(liveSelection.start_time)} to ${timeLabel(liveSelection.end_time)}`}
                      slotOptionsLabel={`${timeLabel(liveSelection.start_time)} on ${dateLabel(date, { weekday: 'short', day: 'numeric', month: 'short' })}`}
                      compact
                    />
                  </div>
                </div>
              ) : (
                partialNote && (
                  <p role="status" className="rounded-md border border-border bg-background p-3 text-[11px] font-medium text-muted-foreground">
                    {partialNote}
                  </p>
                )
              )}
            </div>
          )}

          {step === 'details' && chosen && !user && (
            <div id="booking-details" className="scroll-mt-24 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <h3 id="booking-step-title" tabIndex={-1} className="font-display text-lg font-semibold text-foreground">
                  Sign in to book
                </h3>
                <button
                  type="button"
                  onClick={changeTime}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" aria-hidden /> Back to calendar
                </button>
              </div>

              <SelectedSummary selection={chosen} dateStr={chosenDate} courtName={court?.name || ''} sport={sport} />

              <BookingAuthGate
                slug={slug}
                venueName={displayVenueName}
                draftQuery={buildSlotDraftQuery()}
                onBeforeAuth={persistSlotDraft}
              />
            </div>
          )}

          {step === 'details' && chosen && user && (
            <form
              ref={detailsRef}
              id="booking-details"
              noValidate
              onSubmit={handleDetailsSubmit}
              className="scroll-mt-24 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 id="booking-step-title" tabIndex={-1} className="font-display text-lg font-semibold text-foreground">
                    Your details
                  </h3>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
                    Signed in as {user.email || user.full_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={changeTime}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" aria-hidden /> Back to calendar
                </button>
              </div>

              <SelectedSummary selection={chosen} dateStr={chosenDate} courtName={court?.name || ''} sport={sport} />

              <p className="text-xs leading-5 text-muted-foreground">
                Cancel up to {cancellationHours} hours before the start for a {refundPercentage}% refund.
              </p>

              <fieldset className="space-y-3">
                <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Contact
                </legend>
                <div>
                  <label htmlFor="bw-phone" className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Mobile
                  </label>
                  <PhoneInput
                    id="bw-phone"
                    value={phone}
                    onChange={(event) => {
                      setPhone(sanitizePhoneInput(event.target.value));
                      setFieldIssue(null);
                      setFormError('');
                    }}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    aria-invalid={fieldIssue?.field === 'phone' ? true : undefined}
                    aria-describedby={fieldIssue?.field === 'phone' ? 'bw-phone-error' : undefined}
                    className={cn(
                      fieldIssue?.field === 'phone' &&
                        'border-destructive focus-within:border-destructive focus-within:ring-destructive/15'
                    )}
                  />
                  {fieldIssue?.field === 'phone' && (
                    <p id="bw-phone-error" role="alert" className="mt-1.5 text-[11px] font-semibold text-destructive">
                      {fieldIssue.message}
                    </p>
                  )}
                </div>

                <TextField
                  label="Full name"
                  id="bw-name"
                  value={name}
                  onChange={(value) => {
                    setName(value);
                    setFieldIssue(null);
                    setFormError('');
                  }}
                  placeholder="Arun Kumar"
                  autoComplete="name"
                  maxLength={120}
                  required
                  error={fieldIssue?.field === 'name' ? fieldIssue.message : undefined}
                />
                <TextField
                  label="Email (optional)"
                  id="bw-email"
                  value={email}
                  onChange={(value) => {
                    setEmail(value);
                    setFieldIssue(null);
                    setFormError('');
                  }}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={160}
                  placeholder="you@example.com"
                  error={fieldIssue?.field === 'email' ? fieldIssue.message : undefined}
                />
              </fieldset>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <fieldset>
                  <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Team size</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {[4, 6, 10, 12, 22].map((size) => (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={teamSize === size}
                        onClick={() => setTeamSize(size)}
                        className={cn(
                          'min-h-11 min-w-11 rounded-md border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                          teamSize === size
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                        )}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <TextField
                  label="Coupon code (optional)"
                  id="bw-coupon"
                  value={coupon}
                  onChange={setCoupon}
                  placeholder="WEEKDAY20"
                  autoComplete="off"
                  maxLength={24}
                />
              </div>

              {formError && (
                <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold leading-5 text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
                </div>
              )}

              <Button
                type="submit"
                variant="premium"
                size="lg"
                className="hidden w-full lg:inline-flex"
                loading={holdingSlot}
                disabled={holdingSlot}
              >
                {holdingSlot ? 'Holding your slot...' : (
                  <>
                    Continue to payment <ArrowRight className="size-4" aria-hidden />
                  </>
                )}
              </Button>
            </form>
          )}

          {step === 'pay' && chosen && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 id="booking-step-title" tabIndex={-1} className="font-display text-lg font-semibold text-foreground">
                  Pay and confirm
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('details')}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    Edit details
                  </button>
                  <button
                    type="button"
                    onClick={changeTime}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden /> Back to calendar
                  </button>
                </div>
              </div>

              <SelectedSummary selection={chosen} dateStr={chosenDate} courtName={court?.name || ''} sport={sport} />

              {conflict && (
                <div role="alert" className="rounded-lg border border-amber-600/30 bg-amber-500/[0.06] p-3.5">
                  <p className="text-sm font-semibold text-foreground">{conflict.message}</p>
                  {conflict.alternatives.length > 0 ? (
                    <>
                      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                        Nearest open times on this date:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {conflict.alternatives.map((slot) => (
                          <button
                            key={slot.slot_id}
                            type="button"
                            onClick={() => chooseAlternative(slot)}
                            className="min-h-11 rounded-md border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/50"
                          >
                            {timeLabel(slot.start_time)}, {formatPaiseToRupees(slot.price_paise)}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={changeTime}
                      className="mt-2 min-h-11 rounded-md border border-border bg-background px-3 text-xs font-semibold text-foreground"
                    >
                      Try another date
                    </button>
                  )}
                </div>
              )}

              <p className="text-xs leading-5 text-muted-foreground">
                Cancel up to {cancellationHours} hours before the start for a {refundPercentage}% refund.
              </p>

              {optionsError && (
                <div role="status" className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background p-3 text-[11px] font-medium text-muted-foreground">
                  {optionsError}
                  <button
                    type="button"
                    onClick={() => setOptionsReloadKey((key) => key + 1)}
                    className="min-h-11 rounded-md border border-border px-3 text-[11px] font-semibold text-foreground"
                  >
                    Retry
                  </button>
                </div>
              )}

              {optionsLoading ? (
                <div role="status" className="rounded-md border border-border bg-background p-4 text-[11px] font-medium text-muted-foreground">
                  Checking payment options.
                </div>
              ) : (
                <PaymentPanel
                  method={method}
                  onMethodChange={(next) => {
                    setMethod(next);
                    setFormError('');
                  }}
                  upiMode={upiMode}
                  onUpiModeChange={setUpiMode}
                  onlineEnabled={onlineEnabled}
                  payAtVenueEnabled={payAtVenueEnabled}
                  availableMethods={options?.methods || []}
                  paymentPolicy={paymentPolicy}
                  advancePercent={options?.advance_percent ?? null}
                  advanceGap={Boolean(options?.advance_gap)}
                  otpRequired={otpRequired}
                  otpReady={Boolean(otpProof)}
                  otpNode={otpNode}
                  formError={formError}
                  submitting={submitting}
                  conflict={Boolean(conflict)}
                  amountPaise={chosen.total_paise}
                  onlineFeePaise={options?.online_booking_fee_paise ?? 0}
                  venueName={displayVenueName}
                  holdExpiresAtIso={activeHold?.expiresAt ?? null}
                  holdId={activeHold?.holdId ?? null}
                  onHoldExtended={(newExpiresAt) =>
                    setActiveHold((curr) => (curr ? { ...curr, expiresAt: newExpiresAt } : curr))
                  }
                  whatsappOptIn={whatsappOptIn}
                  onWhatsappOptInChange={setWhatsappOptIn}
                  onPay={() => void submitBooking()}
                />
              )}
            </div>
          )}
        </div>

        <BookingSummaryCard
          venueName={displayVenueName}
          dateText={activeSelection ? dateLabel(activeDate, { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
          timeText={
            activeSelection
              ? `${timeLabel(activeSelection.start_time)} to ${timeLabel(activeSelection.end_time)}`
              : ''
          }
          courtName={court?.name || ''}
          sportName={sport ? sportName(sport) : ''}
          durationMinutes={activeSelection?.duration_minutes || 0}
          totalPaise={activeSelection?.total_paise || 0}
          primaryLabel={primaryLabel}
          onPrimary={handlePrimaryAction}
          primaryDisabled={primaryDisabled}
          loading={submitting || holdingSlot}
          helperText={helperText}
          priceNote={
            activeHold && step === 'pay'
              ? 'Your 5-minute server hold is active.'
              : 'The venue confirms the final amount when the slot is held.'
          }
          showAction={step === 'time'}
          standalone={standalone}
        />
      </div>

      {step !== 'court' && !(step === 'details' && !user) && (
        <MobileBookingBar
          venueName={displayVenueName}
          dateText={activeSelection ? dateLabel(activeDate, { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
          timeText={
            activeSelection
              ? `${timeLabel(activeSelection.start_time)} to ${timeLabel(activeSelection.end_time)}`
              : ''
          }
          courtName={court?.name || ''}
          durationMinutes={activeSelection?.duration_minutes || 0}
          totalPaise={activeSelection?.total_paise || 0}
          primaryLabel={holdingSlot ? 'Holding slot...' : primaryLabel}
          onPrimary={handlePrimaryAction}
          primaryDisabled={primaryDisabled}
          loading={submitting || holdingSlot}
          standalone={standalone}
        />
      )}
    </section>
  );
}

function SelectedSummary({
  selection,
  dateStr,
  courtName,
  sport,
}: {
  selection: SlotSelection<Slot>;
  dateStr: string;
  courtName: string;
  sport: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden />
            {dateLabel(dateStr, { weekday: 'short', day: 'numeric', month: 'short' })}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Clock className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="tabular-nums">{slotRange(selection)}</span>
          </p>
          <p className="mt-1 text-[11px] font-medium text-muted-foreground">
            {courtName}
            {sport ? `, ${sportName(sport)}` : ''}, {selection.duration_minutes} minutes
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-2xl font-semibold tabular-nums text-foreground">
            {formatPaiseToRupees(selection.total_paise)}
          </p>
          <p className="text-[10px] font-medium text-muted-foreground">{selection.slots.length} slot{selection.slots.length === 1 ? '' : 's'}</p>
        </div>
      </div>
    </div>
  );
}

function TextField({
  label,
  id,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
  error,
  inputMode,
  autoComplete,
  maxLength,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'h-12 w-full rounded-md border bg-background px-3 text-base text-foreground transition-colors placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 sm:h-11 sm:text-sm',
          error
            ? 'border-destructive focus:border-destructive focus:ring-destructive/15'
            : 'border-input focus:border-primary focus:ring-primary/15'
        )}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[11px] font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
