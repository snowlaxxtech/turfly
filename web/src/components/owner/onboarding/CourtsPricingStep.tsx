'use client';

import * as React from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import { DAYS, SPORTS, SPORT_LABELS } from './constants';
import { FieldLabel, FormSection, Select } from './field-kit';
import type { OnboardingData } from './types';

export interface CourtsPricingStepProps {
  data: OnboardingData;
  setData: React.Dispatch<React.SetStateAction<OnboardingData>>;
  update: (group: string, patch: Record<string, any>) => void;
  onlinePaymentsEnabled: boolean;
  paymentAccountStatus: string | null;
}

export function CourtsPricingStep({
  data,
  setData,
  update,
  onlinePaymentsEnabled,
  paymentAccountStatus,
}: CourtsPricingStepProps) {
  const toggleSport = (sport: string) => {
    setData((prev) => {
      const exists = prev.sports.includes(sport);
      return { ...prev, sports: exists ? prev.sports.filter((item) => item !== sport) : [...prev.sports, sport] };
    });
  };

  const updateCourt = (index: number, patch: Record<string, any>) => {
    setData((prev) => {
      const courts = prev.courts.map((court, courtIndex) => (courtIndex === index ? { ...court, ...patch } : court));
      const addedSports = Array.isArray(patch.supported_sports)
        ? patch.supported_sports
        : patch.sport
          ? [patch.sport]
          : [];
      const sports = Array.from(new Set([...prev.sports, ...addedSports]));
      return { ...prev, courts, sports };
    });
  };

  const toggleCourtSport = (index: number, sportKey: string) => {
    const court = data.courts[index];
    if (!court) return;
    const current: string[] =
      Array.isArray(court.supported_sports) && court.supported_sports.length > 0
        ? court.supported_sports
        : court.sport
          ? [court.sport]
          : [];
    const exists = current.includes(sportKey);
    if (exists && current.length <= 1) return; // Keep at least 1 sport per court
    const next = exists ? current.filter((s) => s !== sportKey) : [...current, sportKey];
    updateCourt(index, { supported_sports: next, sport: next[0] });
  };

  const updateHour = (index: number, patch: Record<string, any>) => {
    setData((prev) => ({
      ...prev,
      hours: prev.hours.map((hour, hourIndex) => (hourIndex === index ? { ...hour, ...patch } : hour)),
    }));
  };

  const [defaultOpen, setDefaultOpen] = React.useState(data.hours[0]?.open || '06:00');
  const [defaultClose, setDefaultClose] = React.useState(data.hours[0]?.close || '23:00');
  const [pricingTab, setPricingTab] = React.useState<'weekday' | 'weekend' | 'custom'>('weekday');
  const sportOptions = data.sports.length ? data.sports : SPORTS.map(([value]) => value);
  const paymentPolicy = data.policies.payment_policy || 'pay_at_venue';

  const paymentOptions = [
    {
      value: 'pay_at_venue',
      title: 'Pay at venue',
      description: 'Customers book now and pay at the counter. Always available.',
    },
    {
      value: 'full_online',
      title: 'Full online',
      description: 'Customers pay the full amount online. Requires an active gateway and merchant KYC.',
    },
    {
      value: 'advance_online',
      title: 'Advance online',
      description: 'Customers pay a percentage online and the balance at the venue. Requires an active gateway and merchant KYC.',
    },
  ];

  return (
    <div className="space-y-4">
      <FormSection
        id="operations-sports"
        eyebrow="What players can book"
        title="Sports and courts"
        description="Add each playing space once. A court can be indoor or outdoor and can have its own session length."
      >
        <div id="sports" tabIndex={-1} className="outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <FieldLabel required>Sports offered</FieldLabel>
          <div className="mt-2 flex flex-wrap gap-2">
            {SPORTS.map(([slug, label]) => {
              const on = data.sports.includes(slug);
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => toggleSport(slug)}
                  aria-pressed={on}
                  className={cn(
                    'min-h-11 rounded-full border px-3 py-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    on
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:border-primary/40',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLabel required>Bookable courts or grounds</FieldLabel>
            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  courts: [
                    ...prev.courts,
                    {
                      name: `Court ${prev.courts.length + 1}`,
                      sport: prev.sports[0] || 'football-5',
                      supported_sports: prev.sports.length ? [prev.sports[0]] : ['football-5'],
                      indoor: false,
                      duration: prev.pricing.duration,
                      buffer_minutes: 0,
                      is_active: true,
                    },
                  ],
                }))
              }
              disabled={data.courts.length >= 20}
              title={data.courts.length >= 20 ? 'Up to 20 courts are supported.' : 'Add another court'}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[11px] font-black text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-3.5" aria-hidden /> Add court
            </button>
          </div>

          <div className="mt-2 space-y-2">
            {data.courts.map((court, index) => (
              <div key={index} className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <FieldLabel htmlFor={`court_${index}_name`} required>
                    Name
                  </FieldLabel>
                  <Input
                    id={`court_${index}_name`}
                    value={court.name || ''}
                    onChange={(event) => updateCourt(index, { name: event.target.value })}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <FieldLabel hint="Select all sports playable on this court">
                    Sports supported on this court
                  </FieldLabel>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([
                        ...(Array.isArray(court.supported_sports) ? court.supported_sports : [court.sport]),
                        ...sportOptions,
                      ].filter(Boolean)),
                    ).map((sport) => {
                      const currentList: string[] =
                        Array.isArray(court.supported_sports) && court.supported_sports.length > 0
                          ? court.supported_sports
                          : court.sport
                            ? [court.sport]
                            : [];
                      const selected = currentList.includes(sport);
                      return (
                        <button
                          key={sport}
                          type="button"
                          onClick={() => toggleCourtSport(index, sport)}
                          aria-pressed={selected}
                          className={cn(
                            'min-h-9 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                          )}
                        >
                          {SPORT_LABELS[sport] || sport}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor={`court_${index}_duration`} hint="15-180">
                    Session minutes
                  </FieldLabel>
                  <Input
                    id={`court_${index}_duration`}
                    type="number"
                    min={15}
                    max={180}
                    step={15}
                    value={court.duration ?? 60}
                    onChange={(event) => updateCourt(index, { duration: Number(event.target.value) })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`court_${index}_buffer`} hint="0-60">
                    Buffer minutes
                  </FieldLabel>
                  <Input
                    id={`court_${index}_buffer`}
                    type="number"
                    min={0}
                    max={60}
                    step={5}
                    value={court.buffer_minutes ?? 0}
                    onChange={(event) => updateCourt(index, { buffer_minutes: Number(event.target.value) })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`court_${index}_indoor`}>Setting</FieldLabel>
                  <Select
                    id={`court_${index}_indoor`}
                    value={court.indoor ? 'yes' : 'no'}
                    onChange={(event) => updateCourt(index, { indoor: event.target.value === 'yes' })}
                  >
                    <option value="no">Outdoor</option>
                    <option value="yes">Indoor or covered</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor={`court_${index}_surface`} hint="Optional">
                    Surface
                  </FieldLabel>
                  <Input
                    id={`court_${index}_surface`}
                    value={court.surface || ''}
                    onChange={(event) => updateCourt(index, { surface: event.target.value })}
                    placeholder="Artificial grass"
                    maxLength={80}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`court_${index}_capacity`} hint="Optional">
                    Capacity
                  </FieldLabel>
                  <Input
                    id={`court_${index}_capacity`}
                    type="number"
                    min={1}
                    max={100}
                    value={court.capacity ?? ''}
                    onChange={(event) =>
                      updateCourt(index, { capacity: event.target.value ? Number(event.target.value) : undefined })
                    }
                    placeholder="10"
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={court.is_active !== false}
                      onChange={(event) => updateCourt(index, { is_active: event.target.checked })}
                      className="size-4 accent-primary"
                    />
                    Available for bookings
                  </label>
                  {data.courts.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="ml-auto h-11"
                      onClick={() =>
                        setData((prev) => ({ ...prev, courts: prev.courts.filter((_, courtIndex) => courtIndex !== index) }))
                      }
                      aria-label={`Remove court ${index + 1}`}
                    >
                      <Trash2 aria-hidden /> Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">At least one court is required. Up to 20 courts are supported.</p>
        </div>
      </FormSection>

      <FormSection
        id="operations-hours"
        eyebrow="When you are open"
        title="Weekly opening hours"
        description="Times use Asia/Kolkata. Pick a 1-tap turf preset (including cross-midnight 2 AM box cricket hours) or fine-tune per day."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          {[
            { label: '6 AM - 11 PM Standard', open: '06:00', close: '23:00' },
            { label: '6 AM - 2 AM Night Cricket', open: '06:00', close: '02:00' },
            { label: '5 AM - 12 AM Extended', open: '05:00', close: '00:00' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  hours: prev.hours.map((row) => ({
                    ...row,
                    open: preset.open,
                    close: preset.close,
                    closed: false,
                  })),
                }))
              }
              className="min-h-11 rounded-full border border-border bg-background px-3.5 text-[11px] font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mb-3 rounded-xl border border-border bg-background p-3.5">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <FieldLabel htmlFor="default_open_time">Default opening</FieldLabel>
              <Input
                id="default_open_time"
                type="time"
                value={defaultOpen}
                onChange={(event) => setDefaultOpen(event.target.value)}
                className="h-11"
              />
            </div>
            <div>
              <FieldLabel htmlFor="default_close_time">Default closing</FieldLabel>
              <Input
                id="default_close_time"
                type="time"
                value={defaultClose}
                onChange={(event) => setDefaultClose(event.target.value)}
                className="h-11"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  hours: prev.hours.map((row) => ({
                    ...row,
                    open: defaultOpen,
                    close: defaultClose,
                    closed: false,
                  })),
                }))
              }
            >
              Apply to all days
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Open days:
            </span>
            {data.hours.map((hour, index) => {
              const isOpen = !hour.closed;
              return (
                <button
                  key={index}
                  type="button"
                  aria-pressed={isOpen}
                  onClick={() => updateHour(index, { closed: !hour.closed })}
                  className={cn(
                    'min-h-10 rounded-full border px-3 text-[11px] font-bold transition-colors',
                    isOpen
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-muted/40 text-muted-foreground line-through'
                  )}
                >
                  {DAYS[hour.weekday] ?? `D${index + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        <details className="rounded-xl border border-border/80 bg-background/60 p-3">
          <summary className="cursor-pointer list-none text-xs font-bold text-primary">
            Customize individual day hours
          </summary>
          <div className="mt-3 space-y-2">
            {data.hours.map((hour, index) => (
              <div
                key={index}
                className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-3 sm:grid-cols-[3rem_1fr_1fr_auto] sm:items-center"
              >
                <span className="col-span-2 text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground sm:col-span-1">
                  {DAYS[hour.weekday] ?? `Day ${index + 1}`}
                </span>
                <div>
                  <FieldLabel htmlFor={`hours_${index}_open`} hint="Open">
                    Open
                  </FieldLabel>
                  <Input
                    id={`hours_${index}_open`}
                    type="time"
                    value={hour.open || '06:00'}
                    disabled={Boolean(hour.closed)}
                    title={hour.closed ? 'This day is marked closed.' : undefined}
                    onChange={(event) => updateHour(index, { open: event.target.value })}
                    className="h-11"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`hours_${index}_close`} hint="Close">
                    Close
                  </FieldLabel>
                  <Input
                    id={`hours_${index}_close`}
                    type="time"
                    value={hour.close || '23:00'}
                    disabled={Boolean(hour.closed)}
                    title={hour.closed ? 'This day is marked closed.' : undefined}
                    onChange={(event) => updateHour(index, { close: event.target.value })}
                    className="h-11"
                  />
                </div>
                <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-2 text-[11px] font-semibold text-muted-foreground sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={Boolean(hour.closed)}
                    onChange={(event) => updateHour(index, { closed: event.target.checked })}
                    className="size-4 accent-primary"
                  />
                  Closed
                </label>
              </div>
            ))}
          </div>
        </details>
      </FormSection>

      <FormSection
        id="operations-pricing"
        eyebrow="What it costs"
        title="Pricing and booking policies"
        description="Pick a quick Indian turf rate preset or enter your own weekday and weekend rates. Booking totals are always calculated on the server."
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Smart presets:
          </span>
          {[
            { label: 'Tier-2/3 Box Cricket (₹800 / ₹1,000)', weekday: 80000, weekend: 100000 },
            { label: 'Metro 5v5 Turf (₹1,200 / ₹1,500)', weekday: 120000, weekend: 150000 },
            { label: 'Prime 7v7 Arena (₹1,800 / ₹2,400)', weekday: 180000, weekend: 240000 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                update('pricing', {
                  weekday_paise: preset.weekday,
                  weekend_paise: preset.weekend,
                })
              }
              className="min-h-10 rounded-full border border-border bg-background px-3 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mb-3 inline-flex rounded-xl border border-border bg-background p-1">
          {(
            [
              { id: 'weekday', label: 'Weekday' },
              { id: 'weekend', label: 'Weekend' },
              { id: 'custom', label: 'Custom & Duration' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={pricingTab === tab.id}
              onClick={() => setPricingTab(tab.id)}
              className={cn(
                'min-h-10 rounded-lg px-3.5 text-xs font-bold transition-colors',
                pricingTab === tab.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className={cn(pricingTab !== 'weekday' && 'hidden sm:block')}>
            <FieldLabel htmlFor="pricing_weekday" required hint="Rs. per hour">
              Weekday price
            </FieldLabel>
            <Input
              id="pricing_weekday"
              type="number"
              min={50}
              value={Math.round((data.pricing.weekday_paise || 0) / 100)}
              onChange={(event) =>
                update('pricing', { weekday_paise: Math.round(Number(event.target.value || 0) * 100) })
              }
              inputMode="numeric"
            />
          </div>
          <div className={cn(pricingTab !== 'weekend' && 'hidden sm:block')}>
            <FieldLabel htmlFor="pricing_weekend" required hint="Rs. per hour">
              Weekend price
            </FieldLabel>
            <Input
              id="pricing_weekend"
              type="number"
              min={50}
              value={Math.round((data.pricing.weekend_paise || 0) / 100)}
              onChange={(event) =>
                update('pricing', { weekend_paise: Math.round(Number(event.target.value || 0) * 100) })
              }
              inputMode="numeric"
            />
          </div>
          <div className={cn(pricingTab !== 'custom' && 'hidden sm:block')}>
            <FieldLabel htmlFor="pricing_duration" hint="15-180">
              Default session (minutes)
            </FieldLabel>
            <Input
              id="pricing_duration"
              type="number"
              min={15}
              max={180}
              step={15}
              value={data.pricing.duration ?? 60}
              onChange={(event) => update('pricing', { duration: Number(event.target.value) })}
            />
          </div>
        </div>
        {pricingTab === 'custom' ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            You can add peak evening, morning, and holiday price bands anytime from your Pricing &amp; Offers grid after setup.
          </p>
        ) : null}
        <p className="mt-3 rounded-xl bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Players will see {formatPaiseToRupees(Number(data.pricing.weekday_paise) || 0)}/hour on weekdays and{' '}
          {formatPaiseToRupees(Number(data.pricing.weekend_paise) || 0)}/hour on weekends.
        </p>

        <fieldset className="mt-5">
          <legend className="text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">
            Payment mode preference
          </legend>
          <div className="mt-2 grid gap-2">
            {paymentOptions.map((option) => {
              const active = paymentPolicy === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                    active ? 'border-primary bg-primary/5' : 'border-border bg-background hover:border-primary/40',
                  )}
                >
                  <input
                    type="radio"
                    name="payment_policy"
                    value={option.value}
                    checked={active}
                    onChange={() => update('policies', { payment_policy: option.value })}
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-foreground">{option.title}</span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <p
            className={cn(
              'mt-2 flex items-start gap-2 rounded-xl p-3 text-[11px] leading-relaxed',
              onlinePaymentsEnabled
                ? 'bg-primary/5 text-primary'
                : 'border border-amber-500/25 bg-amber-500/[0.07] text-amber-800 dark:text-amber-300',
            )}
          >
            {onlinePaymentsEnabled ? null : <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
            <span>
              {onlinePaymentsEnabled
                ? 'Online checkout is active for this venue. The server still decides which methods are available per booking.'
                : `Online checkout is not active yet. Pay at venue remains available. Online needs platform gateway credentials and venue merchant KYC activation${
                    paymentAccountStatus ? ` (current KYC: ${paymentAccountStatus.replace(/_/g, ' ')})` : ''
                  }.`}
            </span>
          </p>
          {paymentPolicy === 'advance_online' ? (
            <div className="mt-3 max-w-sm rounded-xl border border-border bg-background p-3.5">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="policies_advance_percent" required>
                  Online advance percentage
                </FieldLabel>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-primary">
                  {data.policies.advance_percent ?? 35}%
                </span>
              </div>
              <input
                id="policies_advance_percent"
                type="range"
                min={0}
                max={100}
                step={5}
                value={data.policies.advance_percent ?? 35}
                onChange={(event) => update('policies', { advance_percent: Number(event.target.value) })}
                className="mt-2 h-2 w-full cursor-pointer accent-primary"
              />
              <div className="mt-1 flex justify-between text-[10px] font-semibold text-muted-foreground">
                <span>0% (Pay at venue)</span>
                <span>35% recommended</span>
                <span>100% full</span>
              </div>
            </div>
          ) : null}
        </fieldset>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="policies_cancellation_hours" hint="0-72 hours">
              Cancellation notice
            </FieldLabel>
            <Input
              id="policies_cancellation_hours"
              type="number"
              min={0}
              max={72}
              value={data.policies.cancellation_hours ?? 4}
              onChange={(event) => update('policies', { cancellation_hours: Number(event.target.value) })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="policies_refund_percentage" hint="0-100%">
              Refund percentage
            </FieldLabel>
            <Input
              id="policies_refund_percentage"
              type="number"
              min={0}
              max={100}
              value={data.policies.refund_percentage ?? 100}
              onChange={(event) => update('policies', { refund_percentage: Number(event.target.value) })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="policies_reschedule_hours" hint="0-72 hours">
              Reschedule notice
            </FieldLabel>
            <Input
              id="policies_reschedule_hours"
              type="number"
              min={0}
              max={72}
              value={data.policies.reschedule_hours ?? 4}
              onChange={(event) => update('policies', { reschedule_hours: Number(event.target.value) })}
            />
          </div>
          <div>
            <FieldLabel htmlFor="policies_rain_policy" hint="Optional">
              Rain or weather policy
            </FieldLabel>
            <Textarea
              id="policies_rain_policy"
              value={data.policies.rain_policy || ''}
              onChange={(event) => update('policies', { rain_policy: event.target.value })}
              placeholder="Full refund if the match is called off before start."
              maxLength={500}
              className="min-h-[72px] text-xs"
            />
          </div>
        </div>
        <p className="mt-3 rounded-xl bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Policy terms are snapshotted on every booking. Changing them later does not rewrite past bookings.
        </p>
      </FormSection>
    </div>
  );
}
