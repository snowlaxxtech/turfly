'use client';

import React, { useActionState } from 'react';
import { updatePriceRule, deletePriceRule } from '@/app/owner/venue-actions';
import { Loader2, Trash2 } from 'lucide-react';
import {
  TimeBlockPriceGrid,
  DEFAULT_DAY_GROUPS,
  DEFAULT_PRICE_BANDS,
  type PriceMatrixMap,
} from '@/components/owner/TimeBlockPriceGrid';

const cls = 'w-full px-3 py-2.5 rounded-xl border border-border bg-background text-base sm:text-sm';

export default function PriceRuleManager({ venueId, basePricePaise, rules, courts }: { venueId: string; basePricePaise: number; rules: any[]; courts: any[] }) {
  const [addState, addAction, adding] = useActionState(async (_: unknown, fd: FormData) => updatePriceRule(null, fd), null as any);
  const [gridCourtId, setGridCourtId] = React.useState<string>(courts[0]?.id || '');

  const activeCourtName = courts.find((c) => c.id === gridCourtId)?.name || 'All grounds';
  const initialPrices = React.useMemo<Partial<PriceMatrixMap>>(() => {
    const baseRupees = Math.max(100, Math.round((basePricePaise || 100000) / 100));
    const map: Partial<PriceMatrixMap> = {};
    for (const band of DEFAULT_PRICE_BANDS) {
      for (const day of DEFAULT_DAY_GROUPS) {
        const matched = rules.find((r) => {
          const sameCourt = !r.court_id || r.court_id === gridCourtId;
          const sameStart = typeof r.start_time === 'string' && r.start_time.slice(0, 5) === band.startTime;
          const hasDay =
            !Array.isArray(r.days_of_week) ||
            r.days_of_week.length === 0 ||
            day.weekdays.some((d) => r.days_of_week.includes(d));
          return sameCourt && sameStart && hasDay;
        });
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
      return { ok: Boolean(res?.ok), error: res?.error };
    },
    [venueId, gridCourtId]
  );

  return (
    <div className="space-y-6 max-w-3xl">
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
        <input type="hidden" name="venue_id" value={venueId} />
        {field('Rule name', 'name')}
        {fieldSelect('Type', 'rule_type', ['peak_hours', 'weekend', 'weekday', 'special_date', 'default'])}
        {field('Start time', 'start_time', 'time')}
        {field('End time', 'end_time', 'time')}
        {field('Special-date from', 'start_date', 'date')}
        {field('Special-date to', 'end_date', 'date')}
        {field('Price per hour (₹)', 'price_per_hour_rupees', 'number')}
        {fieldSelect('Court (optional)', 'court_id', ['', ...courts.map((c: any) => c.id)], courts.map((c: any) => ({ label: c.name, value: c.id })))}
        {addState?.error && <p className="sm:col-span-2 text-xs text-rose-600 font-semibold">{addState.error}</p>}
        {addState?.ok && <p className="sm:col-span-2 text-xs text-emerald-600 font-bold">Rule added</p>}
        <button type="submit" disabled={adding} className="sm:col-span-2 py-2.5 rounded-xl bg-primary text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50">
          {adding && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Add rule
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
