'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Loader2 } from 'lucide-react';
import { updateVenueSportsAndCourts } from '@/app/owner/venue-actions';
import { SportMultiSelector } from '@/components/owner/SportMultiSelector';
import { SPORT_LABELS } from '@/components/owner/onboarding/constants';
import { sportName } from '@/lib/domain';
import { cn } from '@/lib/utils';

export interface EditableVenueCourt {
  id: string;
  name: string;
  supported_sports: string[];
}

export function VenueSportsCard({
  venueId,
  initialSports,
  courts: initialCourts,
}: {
  venueId: string;
  initialSports: string[];
  courts: EditableVenueCourt[];
}) {
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => updateVenueSportsAndCourts(null, fd),
    null as { ok?: boolean; error?: string } | null,
  );

  const [courts, setCourts] = React.useState<EditableVenueCourt[]>(initialCourts);
  const [venueSports, setVenueSports] = React.useState<string[]>(() =>
    Array.from(
      new Set([
        ...(initialSports || []),
        ...initialCourts.flatMap((court) => court.supported_sports || []),
      ].filter(Boolean)),
    ),
  );

  const toggleVenueSport = (slug: string) => {
    setVenueSports((prev) => {
      const exists = prev.includes(slug);
      if (exists && prev.length <= 1) return prev;
      return exists ? prev.filter((item) => item !== slug) : [...prev, slug];
    });
  };

  const addCustomSport = (slug: string) => {
    setVenueSports((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
  };

  const toggleCourtSport = (courtId: string, slug: string) => {
    setCourts((prev) =>
      prev.map((court) => {
        if (court.id !== courtId) return court;
        const current = court.supported_sports || [];
        const exists = current.includes(slug);
        if (exists && current.length <= 1) return court;
        const next = exists ? current.filter((item) => item !== slug) : [...current, slug];
        return { ...court, supported_sports: next };
      }),
    );
    setVenueSports((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
  };

  const courtSportOptions = venueSports.length > 0 ? venueSports : ['football-5'];
  const payload = JSON.stringify({
    sports: venueSports,
    courts: courts.map((court) => ({ id: court.id, supported_sports: court.supported_sports })),
  });

  return (
    <form action={action as any} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="payload" value={payload} />

      <div>
        <h2 className="font-display text-sm font-black text-foreground">Sports &amp; Court Playable Games</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Add swimming pool, padel, cricket nets, or any custom sport and assign which courts support them.
        </p>
      </div>

      {state?.error && <p className="text-xs font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-xs font-bold text-primary">Sports &amp; court assignments saved</p>}

      <SportMultiSelector
        selectedSports={venueSports}
        onToggleSport={toggleVenueSport}
        onAddCustomSport={addCustomSport}
        pillHeightClass="min-h-10 py-1.5"
      />

      {courts.length > 0 ? (
        <div className="space-y-2.5 border-t border-border pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Per-court sports
          </p>
          {courts.map((court) => {
            const courtOptions = Array.from(
              new Set([...(court.supported_sports || []), ...courtSportOptions].filter(Boolean)),
            );
            return (
              <div key={court.id} className="rounded-xl border border-border bg-background p-3">
                <p className="text-xs font-bold text-foreground">{court.name}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {courtOptions.map((slug) => {
                    const active = court.supported_sports.includes(slug);
                    return (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => toggleCourtSport(court.id, slug)}
                        aria-pressed={active}
                        className={cn(
                          'min-h-9 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                        )}
                      >
                        {SPORT_LABELS[slug] || sportName(slug)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 text-xs font-black text-white disabled:opacity-50"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />} Save sports
      </button>
    </form>
  );
}
