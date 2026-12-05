import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  MOTION_TOKENS,
  RADIUS_TOKENS,
  SHADOW_TOKENS,
  SPACING_TOKENS,
  TYPE_SCALE_TOKENS,
  Z_INDEX_TOKENS,
} from '@/lib/design/tokens';
import { SITE_PALETTES } from '@/lib/venue-site/registry';
import { SITE_PALETTE_IDS, type SitePaletteColors } from '@/lib/venue-site/types';

function SpecimenSection({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border/80 py-10 first:border-t-0 sm:py-12" aria-labelledby={`${id}-title`}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-primary">{eyebrow}</p>
          <h2 id={`${id}-title`} className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em]">{title}</h2>
        </div>
        <Badge variant="outline">Preview only</Badge>
      </div>
      {children}
    </section>
  );
}

function PaletteHalf({ mode, colors }: { mode: 'light' | 'dark'; colors: SitePaletteColors }) {
  return (
    <div className="p-4" style={{ background: colors.background, color: colors.foreground }}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: colors.mutedForeground }}>{mode}</span>
        <span className="size-2.5 rounded-full" style={{ background: colors.accent }} aria-hidden />
      </div>
      <div className="mt-3 rounded-lg border p-2.5" style={{ background: colors.surface, color: colors.surfaceForeground, borderColor: colors.border }}>
        <p className="text-[10px] font-bold">Court 01 / 7:00 PM</p>
        <div className="mt-2 flex flex-wrap gap-1">
          <span className="rounded px-2 py-1 text-[9px] font-bold" style={{ background: colors.primary, color: colors.primaryForeground }}>Book</span>
          <span className="rounded px-2 py-1 text-[9px] font-bold" style={{ background: colors.accent, color: colors.accentForeground }}>Sample</span>
        </div>
      </div>
      <div className="mt-2 flex gap-1">
        {[colors.background, colors.surface, colors.primary, colors.accent, colors.border, colors.foreground].map((color, index) => (
          <span key={`${mode}-${index}`} className="h-2 flex-1 rounded-full border border-black/10" style={{ background: color }} title={color} />
        ))}
      </div>
    </div>
  );
}

export function DesignSpecimens() {
  return (
    <div data-design-system="v2" className="ds-v2 relative border-b border-border bg-background text-foreground">
      <header className="border-b border-border bg-card/65">
        <div className="container-wide flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-xs font-bold text-primary">Phase 1 / Token specimens</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Spacing, type, radius, shadow, layering, motion and the six venue palettes.</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">4pt spacing</Badge>
            <Badge variant="outline">Fluid type</Badge>
            <Badge variant="outline">Light / dark</Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="container-wide py-8 sm:py-10">
        <SpecimenSection id="spacing" eyebrow="01 / Spacing" title="A 4pt grid with named variables.">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SPACING_TOKENS.filter((token) => token.px > 0).map((token) => (
              <div key={token.name} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                <div className="grid h-12 w-24 shrink-0 place-items-center rounded-lg bg-primary/[0.07]">
                  <span className="rounded-sm bg-primary" style={{ width: `min(var(--${token.name}), 88px)`, height: `min(var(--${token.name}), 40px)` }} />
                </div>
                <div>
                  <code className="text-[11px] font-bold">--{token.name}</code>
                  <p className="text-[10px] text-muted-foreground">{token.px}px</p>
                </div>
              </div>
            ))}
          </div>
        </SpecimenSection>

        <SpecimenSection id="type" eyebrow="02 / Type scale" title="Fluid sizes without layout jumps.">
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:p-6">
            {TYPE_SCALE_TOKENS.map((token) => (
              <div key={token.name} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 pb-2 last:border-0 last:pb-0">
                <p className={`${token.className} font-display font-semibold tracking-[-0.03em]`}>The ground is ready.</p>
                <p className="shrink-0 text-[10px] font-semibold text-muted-foreground">--text-{token.name} / {token.note}</p>
              </div>
            ))}
          </div>
        </SpecimenSection>

        <SpecimenSection id="radius" eyebrow="03 / Radius" title="One radius token, six steps.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {RADIUS_TOKENS.map((token) => (
              <div key={token.name} className="rounded-xl border border-border bg-card p-3 text-center">
                <div className={`mx-auto size-12 border-2 border-primary/40 bg-primary/[0.08] ${token.className}`} />
                <p className="mt-2 text-[10px] font-bold">{token.name}</p>
                <p className="text-[9px] text-muted-foreground">{token.note}</p>
              </div>
            ))}
          </div>
        </SpecimenSection>

        <SpecimenSection id="shadow" eyebrow="04 / Shadow" title="Lift is earned, not decorative.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SHADOW_TOKENS.map((token) => (
              <div key={token.name} className={`rounded-xl border border-border bg-card p-5 ${token.className}`}>
                <p className="text-xs font-bold">--shadow-{token.name}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{token.note}</p>
              </div>
            ))}
          </div>
        </SpecimenSection>

        <SpecimenSection id="layers" eyebrow="05 / Z-index" title="A short, ordered stack.">
          <div className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {Z_INDEX_TOKENS.map((token) => (
                <div key={token.name} className="flex items-center justify-between border-b border-border/60 px-4 py-3 last:border-0">
                  <code className="text-[11px] font-bold">--{token.token}</code>
                  <span className="text-[11px] font-semibold text-muted-foreground">{token.value}</span>
                </div>
              ))}
            </div>
            <div className="relative h-48 overflow-hidden rounded-xl border border-border bg-muted/40">
              {Z_INDEX_TOKENS.filter((token) => token.value > 0).map((token, index) => (
                <div
                  key={token.name}
                  className="absolute rounded-lg border border-primary/30 bg-card px-3 py-2 text-[10px] font-bold shadow-card"
                  style={{ left: 16 + index * 24, top: 16 + index * 24, zIndex: token.value }}
                >
                  {token.name}
                </div>
              ))}
            </div>
          </div>
        </SpecimenSection>

        <SpecimenSection id="motion" eyebrow="06 / Motion" title="Purposeful, reduced-motion safe.">
          <div className="grid gap-3 sm:grid-cols-3">
            {MOTION_TOKENS.map((token) => (
              <div key={token.name} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <code className="text-[11px] font-bold">--{token.token}</code>
                  <span className="text-[10px] font-semibold text-muted-foreground">{token.value}</span>
                </div>
                <button
                  type="button"
                  className={`group mt-4 flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-background px-3 text-[11px] font-bold transition-transform ${token.className} ease-out-expo hover:-translate-y-1 motion-reduce:transition-none`}
                >
                  Hover to test
                  <span className="size-2 rounded-full bg-primary transition-transform duration-fast ease-out-expo group-hover:translate-x-1 motion-reduce:transition-none" />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-muted-foreground">The ease token is cubic-bezier(0.22, 1, 0.36, 1). Reduced motion collapses durations globally.</p>
        </SpecimenSection>

        <SpecimenSection id="palettes" eyebrow="07 / Venue palettes" title="Six palettes, each with a light and dark set.">
          <div className="grid gap-3 lg:grid-cols-2">
            {SITE_PALETTE_IDS.map((id) => {
              const palette = SITE_PALETTES[id];
              return (
                <article key={id} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                    <div>
                      <p className="text-xs font-bold">{palette.name}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{palette.description}</p>
                    </div>
                    <code className="shrink-0 text-[10px] font-bold text-muted-foreground">{id}</code>
                  </div>
                  <div className="grid grid-cols-2">
                    <PaletteHalf mode="light" colors={palette.light} />
                    <PaletteHalf mode="dark" colors={palette.dark} />
                  </div>
                </article>
              );
            })}
          </div>
        </SpecimenSection>
      </div>
    </div>
  );
}
