'use client';

import React, { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { updatePriceRule, deletePriceRule } from '@/app/owner/venue-actions';
import { CalendarDays, Loader2, Trash2 } from 'lucide-react';
import {
  TimeBlockPriceGrid,
  DEFAULT_DAY_GROUPS,
  DEFAULT_PRICE_BANDS,
  type PriceMatrixMap,
} from '@/components/owner/TimeBlockPriceGrid';

const cls = 'w-full px-3 py-2.5 rounded-xl border border-border bg-background text-base sm:text-sm';

export default function PriceRuleManager({ venueId, basePricePaise, rules, courts }: { venueId: string; basePricePaise: number; rules: any[]; courts: any[] }) {
  const router = useRouter();
  const [addState, addAction, adding] = useActionState(async (_: unknown, fd: FormData) => {
    const res = await updatePriceRule(null, fd);
    if ((res as { ok?: boolean })?.ok) router.refresh();
    return res;
  }, null as any);
  const [gridCourtId, setGridCourtId] = React.useState<string>(courts[0]?.id || '');
  const [bulkDayMode, setBulkDayMode] = React.useState<'weekday' | 'weekend'>('weekday');
  const [bulkMorning, setBulkMorning] = React.useState(() => String(Math.max(400, Math.round((basePricePaise || 100000) / 100 * 0.7))));
  const [bulkAfternoon, setBulkAfternoon] = React.useState(() => String(Math.max(400, Math.round((basePricePaise || 100000) / 100 * 0.85))));
  const [bulkPrime, setBulkPrime] = React.useState(() => String(Math.max(500, Math.round((basePricePaise || 100000) / 100))));
  const [bulkSaving, setBulkSaving] = React.useState(false);
  const [bulkMsg, setBulkMsg] = React.useState('');

  const activeCourtName = courts.find((c) => c.id === gridCourtId)?.name || 'All grounds';
  const initialPrices = React.useMemo<Partial<PriceMatrixMap>>(() => {
    const baseRupees = Math.max(100, Math.round((basePricePaise || 100000) / 100));
    const map: Partial<PriceMatrixMap> = {};
    const recurringRules = rules.filter(
      (r) => r.is_active !== false && r.rule_type !== 'special_date' && !r.start_date && !r.end_date
    );
    for (const band of DEFAULT_PRICE_BANDS) {
      for (const day of DEFAULT_DAY_GROUPS) {
        let matched: any = null;
        let bestScore = -1;
        for (const r of recurringRules) {
          const sameCourt = !r.court_id || r.court_id === gridCourtId;
          const sameStart = typeof r.start_time === 'string' && r.start_time.slice(0, 5) === band.startTime;
          if (!sameCourt || !sameStart) continue;

          const ruleDays = Array.isArray(r.days_of_week) ? r.days_of_week : [];
          const hasDay = ruleDays.length === 0 || day.weekdays.some((d) => ruleDays.includes(d));
          if (!hasDay) continue;

          const exactDaySet =
            ruleDays.length === day.weekdays.length &&
            day.weekdays.every((d) => ruleDays.includes(d));
          let score = 0;
          if (r.court_id === gridCourtId) score += 1000;
          if (exactDaySet) score += 600;
          else if (ruleDays.length > 0) score += 200;
          score += Number(r.priority) || 0;
          if (score > bestScore) {
            bestScore = score;
            matched = r;
          }
        }
        map[`${band.id}:${day.id}`] = matched
          ? Math.round((Number(matched.price_per_hour_paise) || basePricePaise) / 100)
          : baseRupees;
      }
    }
    return map;
  }, [basePricePaise, rules, gridCourtId]);

  const handleSaveGridCell = React.useCallback(
    async ({
      band,
      dayGroup,
      priceRupees,
    }: {
      band: { id: string; label: string; startTime: string; endTime: string };
      dayGroup: { id: string; label: string; weekdays: number[] };
      priceRupees: number;
    }) => {
      const fd = new FormData();
      fd.set('venue_id', venueId);
      fd.set('name', `${dayGroup.label} ${band.label}`);
      fd.set(
        'rule_type',
        band.id === 'prime'
          ? 'peak_hours'
          : dayGroup.id === 'sat' || dayGroup.id === 'sun'
            ? 'weekend'
            : 'weekday'
      );
      fd.set('start_time', band.startTime);
      fd.set('end_time', band.endTime);
      fd.set('price_per_hour_rupees', String(priceRupees));
      if (gridCourtId) fd.set('court_id', gridCourtId);
      dayGroup.weekdays.forEach((day) => fd.append('days_of_week', String(day)));
      const res = (await updatePriceRule(null, fd)) as { ok?: boolean; error?: string } | null;
      if (res?.ok) router.refresh();
      return { ok: Boolean(res?.ok), error: res?.error };
    },
    [venueId, gridCourtId, router]
  );

  const handleApplyBulkBands = React.useCallback(async () => {
    setBulkSaving(true);
    setBulkMsg('');
    const days = bulkDayMode === 'weekend' ? [0, 6] : [1, 2, 3, 4, 5];
    const dayLabel = bulkDayMode === 'weekend' ? 'Weekend' : 'Weekday';
    const bands = [
      { label: 'Morning', start: '06:00', end: '12:00', price: Number(bulkMorning) || 0, type: bulkDayMode },
      { label: 'Afternoon', start: '12:00', end: '17:00', price: Number(bulkAfternoon) || 0, type: bulkDayMode },
      { label: 'Prime Evening', start: '17:00', end: '23:59', price: Number(bulkPrime) || 0, type: 'peak_hours' },
    ].filter((b) => b.price >= 100);

    try {
      for (const b of bands) {
        const fd = new FormData();
        fd.set('venue_id', venueId);
        fd.set('name', `${dayLabel} ${b.label}`);
        fd.set('rule_type', b.type);
        fd.set('start_time', b.start);
        fd.set('end_time', b.end);
        fd.set('price_per_hour_rupees', String(Math.round(b.price)));
        if (gridCourtId) fd.set('court_id', gridCourtId);
        days.forEach((d) => fd.append('days_of_week', String(d)));
        const res = (await updatePriceRule(null, fd)) as { ok?: boolean; error?: string } | null;
        if (!res?.ok) {
          setBulkMsg(res?.error || `Could not save ${b.label} band.`);
          return;
        }
      }
      setBulkMsg(`Saved ${dayLabel} Morning, Afternoon, and Prime Evening bands.`);
      router.refresh();
    } finally {
      setBulkSaving(false);
    }
  }, [bulkAfternoon, bulkDayMode, bulkMorning, bulkPrime, gridCourtId, router, venueId]);

  return (
    <div className="space-y-6 max-w-3xl">
      {/* 3-Click Bulk Pricing Bar */}
      <div className="rounded-2xl border border-primary/25 bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
              Quick 3-Click Bulk Pricing
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Set Morning, Afternoon, and Prime Evening rates for {activeCourtName} in one tap.
            </p>
          </div>
          <div className="grid grid-cols-2 rounded-xl border border-border bg-secondary p-1">
            <button
              type="button"
              onClick={() => setBulkDayMode('weekday')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                bulkDayMode === 'weekday' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Weekday (Mon-Fri)
            </button>
            <button
              type="button"
              onClick={() => setBulkDayMode('weekend')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                bulkDayMode === 'weekend' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Weekend (Sat-Sun)
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-semibold text-foreground">Morning (6 AM - 12 PM) ₹</span>
            <input
              type="number"
              min={100}
              step={50}
              value={bulkMorning}
              onChange={(e) => setBulkMorning(e.target.value)}
              className={`mt-1 ${cls}`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-foreground">Afternoon (12 PM - 5 PM) ₹</span>
            <input
              type="number"
              min={100}
              step={50}
              value={bulkAfternoon}
              onChange={(e) => setBulkAfternoon(e.target.value)}
              className={`mt-1 ${cls}`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-foreground">Prime Evening (5 PM - Close) ₹</span>
            <input
              type="number"
              min={100}
              step={50}
              value={bulkPrime}
              onChange={(e) => setBulkPrime(e.target.value)}
              className={`mt-1 ${cls}`}
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={bulkSaving}
            onClick={() => void handleApplyBulkBands()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {bulkSaving ? <Loader2 className="size-4 animate-spin" /> : null}
            Apply All 3 {bulkDayMode === 'weekend' ? 'Weekend' : 'Weekday'} Bands
          </button>
          {bulkMsg ? <p className="text-xs font-semibold text-primary">{bulkMsg}</p> : null}
        </div>
      </div>

      <div className="space-y-3">
        {courts.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            {courts.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setGridCourtId(c.id)}
                className={`min-h-11 rounded-full border px-4 text-xs font-bold transition-colors ${
                  gridCourtId === c.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        ) : null}

        <TimeBlockPriceGrid
          key={`${gridCourtId}-${rules.length}`}
          title={`Price grid · ${activeCourtName}`}
          includeLateNight
          initialPrices={initialPrices}
          onSaveCell={handleSaveGridCell}
        />
      </div>

      <div className="p-4 rounded-2xl bg-card border border-border text-xs text-muted-foreground">
        Base rate: <strong className="tabular-nums">₹{(basePricePaise / 100).toFixed(0)}/hr</strong> - used when no other rule matches. Higher-priority rules win.
      </div>

      <div className="space-y-2">
        {rules.map((rule) => (
          <div key={rule.id} className="p-4 rounded-2xl bg-card border border-border flex items-center justify-between gap-3">
            <div>
              <p className="font-extrabold text-xs text-foreground">{rule.name}</p>
              <p className="text-[10px] text-muted-foreground">
                {rule.rule_type}
                {rule.start_time ? ` · ${rule.start_time.slice(0, 5)}-${rule.end_time?.slice(0, 5)}` : ''}
                {rule.days_of_week ? ` · days ${rule.days_of_week.join(',')}` : ''}
                {rule.court_id ? ` · ${courts.find((c) => c.id === rule.court_id)?.name || 'court'}` : ' · all courts'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <strong className="text-sm tabular-nums text-foreground">₹{(rule.price_per_hour_paise / 100).toFixed(0)}</strong>
              <DeleteRule venueId={venueId} ruleId={rule.id} />
            </div>
          </div>
        ))}
        {rules.length === 0 && <p className="text-xs text-muted-foreground">No rules yet  -  players pay the base rate.</p>}
      </div>

      <form action={addAction as any} className="p-5 rounded-2xl bg-card border border-border grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div className="sm:col-span-2 flex items-start gap-2.5 pb-1">
          <CalendarDays className="size-4 text-primary shrink-0 mt-0.5" aria-hidden />
          <div>
            <p className="text-xs font-extrabold text-foreground">Custom &amp; Special Date Pricing</p>
            <p className="text-[11px] text-muted-foreground">
              Override regular rates for holidays, tournaments, or specific dates (highest priority). Leave Start/End time blank for an all-day rate.
            </p>
          </div>
        </div>
        <input type="hidden" name="venue_id" value={venueId} />
        {field('Rule name (e.g. Diwali Special)', 'name')}
        {fieldSelect('Type', 'rule_type', ['special_date', 'peak_hours', 'weekend', 'weekday', 'default'])}
        {field('Special-date from', 'start_date', 'date')}
        {field('Special-date to (optional)', 'end_date', 'date')}
        {field('Start time (optional)', 'start_time', 'time')}
        {field('End time (optional)', 'end_time', 'time')}
        {field('Price per hour (₹)', 'price_per_hour_rupees', 'number')}
        {fieldSelect('Court (optional)', 'court_id', ['', ...courts.map((c: any) => c.id)], [{ label: 'All courts', value: '' }, ...courts.map((c: any) => ({ label: c.name, value: c.id }))])}
        {addState?.error && <p className="sm:col-span-2 text-xs text-rose-600 font-semibold">{addState.error}</p>}
        {addState?.ok && <p className="sm:col-span-2 text-xs text-emerald-600 font-bold">Rule added</p>}
        <button type="submit" disabled={adding} className="sm:col-span-2 min-h-11 py-2.5 rounded-xl bg-primary text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50">
          {adding && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Add pricing rule
        </button>
      </form>
    </div>
  );
}

function DeleteRule({ venueId, ruleId }: { venueId: string; ruleId: string }) {
  const [, action, pending] = useActionState(async (_: unknown, fd: FormData) => deletePriceRule(null, fd), null as any);
  return (
    <form action={action as any}>
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="rule_id" value={ruleId} />
      <button type="submit" disabled={pending} aria-label="Delete rule" className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 disabled:opacity-40">
        {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
      </button>
    </form>
  );
}

function field(label: string, name: string, type = 'text') {
  return (
    <label className="block">
      <span className="text-[10px] font-black uppercase text-muted-foreground block mb-1">{label}</span>
      <input type={type} name={name} className={cls} />
    </label>
  );
}
function fieldSelect(label: string, name: string, values: string[], labelled?: { label: string; value: string }[]) {
  return (
    <label className="block">
      <span className="text-[10px] font-black uppercase text-muted-foreground block mb-1">{label}</span>
      <select name={name} className={cls}>
        {labelled
          ? labelled.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
          : values.map((v) => <option key={v} value={v}>{v.replace(/_/g, ' ')}</option>)}
      </select>
    </label>
  );
}
