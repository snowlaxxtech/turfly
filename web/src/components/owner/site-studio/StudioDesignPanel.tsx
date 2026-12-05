'use client';

import * as React from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  SITE_ACCENT_PRESETS,
  SITE_FONT_PAIR_IDS,
  SITE_FONT_PAIRS,
  SITE_HERO_STYLES,
  SITE_HERO_STYLE_IDS,
  SITE_PALETTES,
  SITE_PALETTE_IDS,
  SITE_RADIUS_STYLES,
  SITE_RADIUS_STYLE_IDS,
  SITE_TEMPLATES,
  SITE_TEMPLATE_IDS,
  contrastRatio,
  normalizeHexColor,
  resolveSiteTheme,
  type SiteConfig,
  type SiteTemplateId,
} from '@/lib/venue-site';
import {
  isVenueArchetypeId,
  VENUE_ACCENT_SWATCHES,
  VENUE_ARCHETYPES,
  VENUE_ARCHETYPE_IDS,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';
import { TemplateMiniPreview } from './TemplateMiniPreview';

export function StudioDesignPanel({
  config,
  venueName,
  onChange,
  onSwitchTemplate,
}: {
  config: SiteConfig;
  venueName: string;
  onChange: (next: SiteConfig) => void;
  onSwitchTemplate: (templateId: SiteTemplateId) => void;
}) {
  const resolved = resolveSiteTheme(config);
  const normalizedAccent = normalizeHexColor(config.accent);
  const accentWasAdjusted = Boolean(normalizedAccent) && normalizedAccent !== resolved.accent;
  const accentContrast = contrastRatio(resolved.accent, resolved.accentForeground);

  const activeArchetype: VenueArchetypeId | null = isVenueArchetypeId(config.archetypeId)
    ? config.archetypeId
    : null;

  return (
    <div className="space-y-7">
      <section aria-labelledby="studio-archetype-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="studio-archetype-title" className="font-display text-sm font-bold text-foreground">
              8 Structural Venue Archetypes
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Distinct UI design systems: Glassmorphism, Heritage Editorial, Neo-Brutalism, Swiss Minimal, Masonry Community, Match-Pass Maximalism, Resort Editorial, and App Sheet UI.
            </p>
          </div>
          {activeArchetype ? (
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-primary-foreground">
              {VENUE_ARCHETYPES[activeArchetype].name}
            </span>
          ) : null}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {VENUE_ARCHETYPE_IDS.map((archetypeId) => {
            const item = VENUE_ARCHETYPES[archetypeId];
            const selected = activeArchetype === archetypeId;
            return (
              <button
                key={archetypeId}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChange({
                    ...config,
                    archetypeId,
                    accent: item.defaultAccent.toLowerCase(),
                    mode: item.mode,
                  })
                }
                className={cn(
                  'flex flex-col justify-between rounded-xl border p-3 text-left transition-all',
                  selected
                    ? 'border-primary bg-primary/[0.08] ring-1 ring-primary'
                    : 'border-border bg-card hover:border-primary/40',
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-foreground">{item.name}</span>
                    <span
                      className="size-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: item.defaultAccent }}
                      aria-hidden
                    />
                  </div>
                  <p className="mt-0.5 text-[10px] font-semibold text-primary">{item.subtitle}</p>
                  <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{item.bestFor}</p>
                </div>
                <span className="mt-2 inline-block rounded bg-muted px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground">
                  {item.layoutTag}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Archetype accent:
          </span>
          {VENUE_ACCENT_SWATCHES.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              title={swatch.label}
              aria-label={swatch.label}
              onClick={() => onChange({ ...config, accent: swatch.hex.toLowerCase() })}
              className="grid size-8 place-items-center rounded-full border border-border transition-transform hover:scale-110"
            >
              <span className="size-5 rounded-full" style={{ backgroundColor: swatch.hex }} />
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="studio-template-title" className="border-t border-border pt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="studio-template-title" className="font-display text-sm font-bold text-foreground">
              Classic section presets
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Layout, section order and defaults change. Your copy and media stay.
            </p>
          </div>
          <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {SITE_TEMPLATES[config.templateId].name}
          </span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Website template">
          {SITE_TEMPLATE_IDS.map((templateId) => (
            <TemplateMiniPreview
              key={templateId}
              templateId={templateId}
              selected={config.templateId === templateId}
              venueName={venueName}
              onSelect={() => {
                onSwitchTemplate(templateId);
              }}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="studio-palette-title">
        <h2 id="studio-palette-title" className="font-display text-sm font-bold text-foreground">
          Palette and mode
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SITE_PALETTE_IDS.map((paletteId) => {
            const palette = SITE_PALETTES[paletteId];
            const colors = config.mode === 'dark' ? palette.dark : palette.light;
            const selected = config.palette === paletteId;
            return (
              <button
                key={paletteId}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onChange({ ...config, palette: paletteId, accent: colors.accent })
                }
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  selected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40',
                )}
              >
                <span className="flex shrink-0 overflow-hidden rounded-md border border-border">
                  <span className="size-6" style={{ background: colors.background }} />
                  <span className="size-6" style={{ background: colors.primary }} />
                  <span className="size-6" style={{ background: colors.accent }} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold text-foreground">{palette.name}</span>
                  <span className="mt-0.5 line-clamp-1 block text-[9px] text-muted-foreground">{palette.description}</span>
                </span>
                {selected ? <Check className="ml-auto size-3.5 shrink-0 text-primary" aria-hidden /> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="studio-mode">Default mode</Label>
            <div id="studio-mode" className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1">
              {(['light', 'dark'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={config.mode === mode}
                  onClick={() => onChange({ ...config, mode })}
                  className={cn(
                    'h-11 rounded-md text-[11px] font-bold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    config.mode === mode ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] text-muted-foreground">
              Visitors can switch light and dark. This is the default they see first.
            </p>
          </div>

          <div>
            <Label htmlFor="studio-accent">Accent colour</Label>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className="size-11 shrink-0 rounded-lg border border-border"
                style={{ background: resolved.accent }}
                aria-hidden
              />
              <Input
                id="studio-accent"
                value={config.accent}
                onChange={(event) => onChange({ ...config, accent: event.target.value })}
                onBlur={() => onChange({ ...config, accent: resolved.accent })}
                placeholder="#1e5b43"
                spellCheck={false}
              />
            </div>
            <p className="mt-1.5 flex items-start gap-1.5 text-[10px] leading-4 text-muted-foreground">
              {accentWasAdjusted ? (
                <>
                  <AlertCircle className="mt-0.5 size-3 shrink-0 text-amber-600" aria-hidden />
                  Adjusted to {resolved.accent} to keep readable contrast ({accentContrast.toFixed(1)}:1).
                </>
              ) : (
                <>Contrast with button text: {accentContrast.toFixed(1)}:1. Buttons stay above AA.</>
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SITE_ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange({ ...config, accent: preset.hex })}
                  aria-label={preset.name}
                  title={preset.name}
                  className="grid size-11 place-items-center rounded-lg border border-border bg-card transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span className="size-6 rounded-full border border-black/10" style={{ background: preset.hex }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="studio-type-title">
        <h2 id="studio-type-title" className="font-display text-sm font-bold text-foreground">
          Type and shape
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SITE_FONT_PAIR_IDS.map((fontId) => {
            const pair = SITE_FONT_PAIRS[fontId];
            const selected = config.fontPair === fontId;
            return (
              <button
                key={fontId}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...config, fontPair: fontId })}
                className={cn(
                  'min-h-11 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  selected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40',
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-xl" style={{ fontFamily: pair.displayFamily }}>
                    Aa
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    {pair.displayTransform === 'uppercase' ? 'Caps' : 'Sentence'}
                  </span>
                </span>
                <span className="mt-1 block text-[11px] font-bold text-foreground">{pair.name}</span>
                <span className="mt-0.5 line-clamp-2 block text-[9px] leading-4 text-muted-foreground">{pair.description}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Corner style</Label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {SITE_RADIUS_STYLE_IDS.map((radiusId) => {
                const radius = SITE_RADIUS_STYLES[radiusId];
                const selected = config.radiusStyle === radiusId;
                return (
                  <button
                    key={radiusId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...config, radiusStyle: radiusId })}
                    className={cn(
                      'min-h-11 border p-2 text-center text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      selected ? 'border-primary bg-primary/5 text-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/40',
                    )}
                    style={{ borderRadius: radius.medium }}
                  >
                    <span
                      className="mx-auto block h-5 w-10 border border-current/30"
                      style={{ borderRadius: radius.medium }}
                    />
                    <span className="mt-1 block">{radius.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor="studio-hero-style">Hero style</Label>
            <select
              id="studio-hero-style"
              value={config.heroStyle}
              onChange={(event) => onChange({ ...config, heroStyle: event.target.value as SiteConfig['heroStyle'] })}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              {SITE_HERO_STYLE_IDS.map((heroStyleId) => (
                <option key={heroStyleId} value={heroStyleId}>
                  {SITE_HERO_STYLES[heroStyleId].name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[10px] leading-4 text-muted-foreground">
              {SITE_HERO_STYLES[config.heroStyle].description}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
