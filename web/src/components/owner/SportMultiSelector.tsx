'use client';

import * as React from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';
import { FEATURED_SPORT_SLUGS, SPORTS, SPORT_LABELS } from '@/components/owner/onboarding/constants';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { isValidSportSlug, normalizeSportSlug, sportName } from '@/lib/domain';
import { cn } from '@/lib/utils';

export interface SportMultiSelectorProps {
  selectedSports: string[];
  onToggleSport: (slug: string) => void;
  onAddCustomSport: (slug: string) => void;
  pillHeightClass?: string;
}

/**
 * Reusable mobile-friendly sports selector with featured quick picks,
 * full-catalog search/expand, and a custom sport add-on input.
 */
export function SportMultiSelector({
  selectedSports,
  onToggleSport,
  onAddCustomSport,
  pillHeightClass = 'min-h-11 py-2',
}: SportMultiSelectorProps) {
  const [showAllSports, setShowAllSports] = React.useState(false);
  const [sportFilter, setSportFilter] = React.useState('');
  const [showCustomSportBox, setShowCustomSportBox] = React.useState(false);
  const [customSportInput, setCustomSportInput] = React.useState('');
  const [customSportError, setCustomSportError] = React.useState('');

  const builtInSlugs = React.useMemo(() => new Set<string>(SPORTS.map(([slug]) => slug)), []);
  const customSelectedSports = React.useMemo(
    () => selectedSports.filter((slug) => !builtInSlugs.has(slug)),
    [selectedSports, builtInSlugs],
  );
  const query = sportFilter.trim().toLowerCase();
  const visibleBuiltInSports = React.useMemo(() => {
    if (query) {
      return SPORTS.filter(
        ([slug, label]) => label.toLowerCase().includes(query) || slug.includes(query),
      );
    }
    if (showAllSports) return SPORTS;
    return SPORTS.filter(([slug]) => FEATURED_SPORT_SLUGS.has(slug) || selectedSports.includes(slug));
  }, [query, showAllSports, selectedSports]);

  const submitCustomSport = () => {
    const slug = normalizeSportSlug(customSportInput);
    if (!slug || !isValidSportSlug(slug)) {
      setCustomSportError('Enter a valid sport name using letters or numbers (e.g. Swimming Pool, Carrom).');
      return;
    }
    setCustomSportError('');
    onAddCustomSport(slug);
    setCustomSportInput('');
    setShowCustomSportBox(false);
  };

  return (
    <div className="space-y-2.5">
      {showAllSports || query ? (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={sportFilter}
            onChange={(event) => setSportFilter(event.target.value)}
            placeholder="Filter sports (e.g. swimming, padel, nets, yoga)..."
            className="h-10 pl-8 text-xs"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {visibleBuiltInSports.map(([slug, label]) => {
          const on = selectedSports.includes(slug);
          return (
            <button
              key={slug}
              type="button"
              onClick={() => onToggleSport(slug)}
              aria-pressed={on}
              className={cn(
                'rounded-full border px-3 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                pillHeightClass,
                on
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/40',
              )}
            >
              {label}
            </button>
          );
        })}

        {customSelectedSports.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => onToggleSport(slug)}
            aria-pressed={true}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary px-3 text-[11px] font-bold text-primary-foreground transition-colors',
              pillHeightClass,
            )}
          >
            {SPORT_LABELS[slug] || sportName(slug)}
            <X className="size-3 opacity-80" aria-hidden />
          </button>
        ))}

        <button
          type="button"
          onClick={() => setShowCustomSportBox((prev) => !prev)}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border border-dashed border-primary/50 bg-primary/[0.06] px-3 text-[11px] font-bold text-primary transition-colors hover:bg-primary/10',
            pillHeightClass,
          )}
        >
          <Plus className="size-3.5" aria-hidden /> Custom sport
        </button>
      </div>

      {!query ? (
        <button
          type="button"
          onClick={() => setShowAllSports((prev) => !prev)}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:text-primary"
        >
          <ChevronDown className={cn('size-3.5 transition-transform', showAllSports && 'rotate-180')} aria-hidden />
          {showAllSports ? 'Show fewer sports' : `Show all ${SPORTS.length} sports`}
        </button>
      ) : null}

      {showCustomSportBox ? (
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <p className="text-xs font-bold text-foreground">Add a sport not in the list</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Examples: Rifle Shooting, Snooker, Track Running, Carrom, Combat Sports.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input
              value={customSportInput}
              onChange={(event) => {
                setCustomSportInput(event.target.value);
                if (customSportError) setCustomSportError('');
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  submitCustomSport();
                }
              }}
              placeholder="Enter custom sport name"
              maxLength={40}
              className="h-11 flex-1 bg-background text-sm"
            />
            <div className="flex gap-2">
              <Button type="button" size="sm" className="h-11 px-4" onClick={submitCustomSport}>
                Add sport
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-11"
                onClick={() => {
                  setShowCustomSportBox(false);
                  setCustomSportError('');
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
          {customSportError ? (
            <p className="mt-1.5 text-[11px] font-semibold text-destructive">{customSportError}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
