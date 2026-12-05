import { timeToMinutes } from './slots';

export interface PriceRuleInput {
  court_id?: string | null;
  name: string;
  rule_type: 'default' | 'weekday' | 'weekend' | 'peak_hours' | 'special_date';
  days_of_week?: number[] | null;
  start_time?: string | null;
  end_time?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  price_per_hour_paise: number;
  priority: number;
  is_active: boolean;
}

/**
 * Mirrors the SQL precedence logic in `resolve_booking_price`:
 * court-specific > venue-wide; special_date > peak_hours > weekend/weekday;
 * then explicit priority; id ties broken by (court_id IS NULL, priority DESC, name).
 */
export function resolveSlotPrice(input: {
  dateStr: string;
  startTime: string;
  durationMinutes: number;
  courtId: string;
  rules: PriceRuleInput[];
  defaultPricePerHourPaise?: number;
}): {
  slot_amount_paise: number;
  applied_rule_name: string;
  applied_rule_id: string | null;
  is_peak_hour: boolean;
} {
  const { dateStr, startTime, durationMinutes, courtId, rules, defaultPricePerHourPaise = 0 } = input;
  const day = new Date(`${dateStr}T12:00:00Z`).getUTCDay();

  const applicable = rules.filter((r) => {
    if (!r.is_active) return false;
    if (r.court_id && r.court_id !== courtId) return false;
    if (r.start_date && dateStr < r.start_date) return false;
    if (r.end_date && dateStr > r.end_date) return false;
    if (r.days_of_week && r.days_of_week.length > 0 && !r.days_of_week.includes(day)) return false;
    if (r.start_time && timeToMinutes(r.start_time) > timeToMinutes(startTime)) return false;
    if (r.end_time && timeToMinutes(r.end_time) <= timeToMinutes(startTime)) return false;
    return true;
  });

  if (applicable.length === 0) {
    return {
      slot_amount_paise: Math.round((defaultPricePerHourPaise * durationMinutes) / 60),
      applied_rule_name: 'Venue Default',
      applied_rule_id: 'venue_default',
      is_peak_hour: false,
    };
  }

  let best: PriceRuleInput | null = null;
  let bestScore = -1;
  for (const r of applicable) {
    let score = 0;
    if (r.court_id === courtId) score += 1000;
    if (r.rule_type === 'special_date') score += 500;
    else if (r.rule_type === 'peak_hours') score += 300;
    else if (r.rule_type === 'weekend' || r.rule_type === 'weekday') score += 100;
    score += r.priority || 0;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  if (!best) {
    return {
      slot_amount_paise: Math.round((defaultPricePerHourPaise * durationMinutes) / 60),
      applied_rule_name: 'Venue Default',
      applied_rule_id: 'venue_default',
      is_peak_hour: false,
    };
  }

  return {
    slot_amount_paise: Math.round((best.price_per_hour_paise * durationMinutes) / 60),
    applied_rule_name: best.name,
    applied_rule_id: best.name,
    is_peak_hour: best.rule_type === 'peak_hours' || Boolean(best.start_time && best.start_time >= '17:00'),
  };
}

export function formatPaiseToRupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
}
