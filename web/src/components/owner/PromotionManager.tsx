'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { createPromotion, togglePromotion, deletePromotion } from '@/app/owner/venue-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { Trash2 } from 'lucide-react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function PromotionManager({ venueId, courts, promotions, basePricePaise }: { venueId: string; courts: any[]; promotions: any[]; basePricePaise: number }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => createPromotion(null, fd), null as any);
  const [preview, setPreview] = React.useState(25);
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-4">
        <h2 className="font-display text-sm font-bold text-foreground">Fill your empty slots</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Create a time-boxed offer. Players see the struck-through rate and the promotional amount; checkout applies the same discount server-side.</p>
        <form action={action as any} className="mt-3 space-y-3">
          <input type="hidden" name="venue_id" value={venueId} />
          <div className="grid gap-2 sm:grid-cols-3">
            <div><Label>Offer label</Label><Input name="label" placeholder="Tuesday happy hour" required /></div>
            <div><Label>Court</Label><select name="court_id" className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"><option value="">All courts</option>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><Label>Discount %</Label><Input name="discount_percent" type="number" min={1} max={90} defaultValue={25} required onChange={(e) => setPreview(Number(e.target.value))} /></div>
            <div><Label>Max discount ₹</Label><Input name="max_discount_rupees" type="number" min={0} placeholder="Optional cap" /></div>
            <div><Label>Start date</Label><Input name="start_date" type="date" /></div>
            <div><Label>End date</Label><Input name="end_date" type="date" /></div>
            <div><Label>Start time</Label><Input name="start_time" type="time" /></div>
            <div><Label>End time</Label><Input name="end_time" type="time" /></div>
            <div><Label>Days</Label><div className="flex flex-wrap gap-1 pt-1">{DAYS.map((d, i) => <label key={d} className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground"><input type="checkbox" name="days" value={i} className="accent-emerald-600" />{d.slice(0,1)}</label>)}</div></div>
          </div>
          <div className="rounded-xl bg-primary/[0.06] px-3 py-2 text-[11px] font-bold text-foreground">
            Preview: {formatPaiseToRupees(basePricePaise)} → {formatPaiseToRupees(Math.max(0, basePricePaise - Math.round(basePricePaise * preview / 100)))} per hour
            <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-primary">-{preview}%</span>
          </div>
          {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
          {state?.ok && <p className="text-[11px] font-bold text-primary">Promotion created</p>}
          <Button type="submit" size="sm" loading={pending}>Publish offer</Button>
        </form>
      </div>

      <div className="space-y-2">
        {promotions.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-4">
            <div>
              <p className="text-xs font-bold text-foreground">{p.label} <Badge variant={p.is_active ? 'default' : 'secondary'} className="ml-1">{p.is_active ? 'active' : 'paused'}</Badge></p>
              <p className="text-[10px] text-muted-foreground">{p.discount_percent}% off{p.max_discount_paise ? ` · cap ${formatPaiseToRupees(Number(p.max_discount_paise))}` : ''}{p.start_time ? ` · ${p.start_time.slice(0,5)}-${p.end_time?.slice(0,5)}` : ' · all day'}{p.start_date ? ` · ${p.start_date} → ${p.end_date || 'open'}` : ''}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <form action={async (fd) => { await togglePromotion(null, fd); }}>
                <input type="hidden" name="promotion_id" value={p.id} />
                <input type="hidden" name="venue_id" value={venueId} />
                <input type="hidden" name="active" value={String(p.is_active)} />
                <Button type="submit" size="sm" variant="outline" className="h-11 text-[10px]">{p.is_active ? 'Pause' : 'Activate'}</Button>
              </form>
              <form action={async (fd) => { await deletePromotion(null, fd); }}>
                <input type="hidden" name="promotion_id" value={p.id} />
                <input type="hidden" name="venue_id" value={venueId} />
                <Button type="submit" size="icon-sm" variant="ghost" className="text-destructive" aria-label="Delete promotion"><Trash2 /></Button>
              </form>
            </div>
          </div>
        ))}
        {promotions.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No promotions yet. Offers apply only to available, unbooked slots.</p>}
      </div>
    </div>
  );
}
