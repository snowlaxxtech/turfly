import { resolveSlotPrice, type PriceRuleInput } from './pricing';

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function doIntervalsOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && endA > startB;
}

export interface SlotGenCtx {
  date: string;
  weekday: number;
  nowUtcMs: number;
  tzOffsetMinutes: number;
  defaultPricePerHourPaise?: number;
}

export interface CourtConfig {
  id: string;
  name: string;
  open_time: string;
  close_time: string;
  is_closed?: boolean;
  default_duration_minutes: number;
  buffer_minutes: number;
  supported_sports: string[];
}

interface SoftReservation {
  court_id: string;
  start_time: string;
  end_time: string;
  kind: 'booking' | 'hold' | 'closure';
  label?: string;
}

export interface PromotionInput {
  id: string;
  court_id?: string | null;
  label: string;
  discount_percent: number;
  max_discount_paise?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  days_of_week?: number[] | null;
  priority?: number;
}

export interface GeneratedSlot {
  slot_id: string;
  court_id: string;
  court_name: string;
  date_str: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  original_price_paise?: number;
  promotion_label?: string;
  promotion_discount_paise?: number;
  status: 'available' | 'held' | 'booked' | 'blocked' | 'past';
  is_peak_hour: boolean;
}

export function generateCourtSlots(
  court: CourtConfig,
  ctx: SlotGenCtx,
  reservations: SoftReservation[],
  priceRules: PriceRuleInput[],
  promotions: PromotionInput[] = []
): GeneratedSlot[] {
  const slots: GeneratedSlot[] = [];
  if (court.is_closed) return slots;

  const open = timeToMinutes(court.open_time);
  let close = timeToMinutes(court.close_time);
  if (close <= open) {
    close += 24 * 60;
  }
  const duration = court.default_duration_minutes || 60;
  const step = duration + (court.buffer_minutes || 0);
  const weekday = new Date(`${ctx.date}T12:00:00Z`).getUTCDay();

  const normalizeInterval = (s: string, e: string): [number, number] => {
    const sMin = timeToMinutes(s);
    let eMin = timeToMinutes(e);
    if (eMin <= sMin) eMin += 24 * 60;
    return [sMin, eMin];
  };

  for (let m = open; m + duration <= close; m += step) {
    const start = minutesToTime(m);
    const end = minutesToTime(m + duration);
    const slotId = `${court.id}_${ctx.date}_${start}`;

    const localMidnightUtc = Date.UTC(
      Number(ctx.date.slice(0, 4)),
      Number(ctx.date.slice(5, 7)) - 1,
      Number(ctx.date.slice(8, 10))
    );
    const slotStartUtc = localMidnightUtc + (m - ctx.tzOffsetMinutes) * 60_000;

    const reservation = reservations.find((r) => {
      if (r.court_id !== court.id) return false;
      const [rStart, rEnd] = normalizeInterval(r.start_time, r.end_time);
      const rStartAdj = rStart < open ? rStart + 24 * 60 : rStart;
      const rEndAdj = rEnd <= rStartAdj ? rEnd + 24 * 60 : rEnd;
      return m < rEndAdj && m + duration > rStartAdj;
    });

    const price = resolveSlotPrice({
      dateStr: ctx.date,
      startTime: start,
      durationMinutes: duration,
      courtId: court.id,
      rules: priceRules,
      defaultPricePerHourPaise: ctx.defaultPricePerHourPaise,
    });

    let appliedPromo: PromotionInput | null = null;
    let promoDiscount = 0;
    for (const p of promotions) {
      if (p.court_id && p.court_id !== court.id) continue;
      if (p.start_date && ctx.date < p.start_date) continue;
      if (p.end_date && ctx.date > p.end_date) continue;
      if (p.days_of_week && p.days_of_week.length > 0 && !p.days_of_week.includes(weekday)) continue;
      if (p.start_time && start < p.start_time) continue;
      if (p.end_time && start >= p.end_time) continue;
      const discount = Math.min(
        Math.round((price.slot_amount_paise * p.discount_percent) / 100),
        p.max_discount_paise ?? price.slot_amount_paise
      );
      if (
        discount > promoDiscount ||
        (discount === promoDiscount && appliedPromo && (p.priority || 0) > (appliedPromo.priority || 0))
      ) {
        appliedPromo = p;
        promoDiscount = discount;
      }
    }
    const finalPrice = Math.max(0, price.slot_amount_paise - promoDiscount);

    let status: GeneratedSlot['status'] = 'available';
    if (slotStartUtc < ctx.nowUtcMs) status = 'past';
    else if (reservation?.kind === 'closure') status = 'blocked';
    else if (reservation?.kind === 'hold') status = 'held';
    else if (reservation) status = 'booked';

    slots.push({
      slot_id: slotId,
      court_id: court.id,
      court_name: court.name,
      date_str: ctx.date,
      start_time: start,
      end_time: end,
      duration_minutes: duration,
      price_paise: finalPrice,
      original_price_paise: promoDiscount > 0 ? price.slot_amount_paise : undefined,
      promotion_label: appliedPromo?.label,
      promotion_discount_paise: promoDiscount > 0 ? promoDiscount : undefined,
      status,
      is_peak_hour: price.is_peak_hour,
    });
  }
  return slots;
}

export function calculateCancellationRefund(
  startsAtMs: number,
  cancellationHours: number,
  refundPercentage: number,
  totalAmountPaise: number,
  nowMs: number
) {
  const hoursRemaining = (startsAtMs - nowMs) / 3_600_000;
  if (hoursRemaining >= cancellationHours) {
    return {
      eligible: true,
      refund_amount_paise: Math.round((totalAmountPaise * refundPercentage) / 100),
      hours_remaining: Math.max(0, hoursRemaining),
    };
  }
  return { eligible: false, refund_amount_paise: 0, hours_remaining: Math.max(0, hoursRemaining) };
}

export function generateBookingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
  return `TRF-${Array.from({ length: 6 }, pick).join('')}`;
}
