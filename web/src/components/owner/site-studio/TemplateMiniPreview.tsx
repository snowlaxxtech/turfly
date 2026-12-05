'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SITE_FONT_PAIRS,
  SITE_PALETTES,
  SITE_TEMPLATES,
  type SiteTemplateId,
} from '@/lib/venue-site';

export function TemplateMiniPreview({
  templateId,
  selected,
  venueName,
  onSelect,
}: {
  templateId: SiteTemplateId;
  selected: boolean;
  venueName: string;
  onSelect: () => void;
}) {
  const template = SITE_TEMPLATES[templateId];
  const palette = SITE_PALETTES[template.defaultPalette];
  const colors = template.defaultMode === 'dark' ? palette.dark : palette.light;
  const font = SITE_FONT_PAIRS[template.defaultFontPair];
  const name = venueName.trim() || 'Your venue';
  const initial = name.slice(0, 1).toUpperCase();
  const hero = template.defaultHeroStyle;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'group min-h-11 w-full rounded-xl border p-2 text-left transition-[border-color,box-shadow,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        selected ? 'border-primary bg-primary/5 ring-1 ring-primary/25' : 'border-border bg-card hover:border-primary/40',
      )}
    >
      <div
        className="relative h-[86px] overflow-hidden rounded-lg"
        style={{ background: colors.background, color: colors.foreground }}
      >
        {hero === 'split' ? (
          <div className="flex h-full">
            <div className="flex flex-1 flex-col justify-end p-2">
              <span className="text-[8px] font-bold uppercase tracking-[0.16em] opacity-55">{template.name}</span>
              <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight" style={{ fontFamily: font.displayFamily }}>{name}</span>
              <span className="mt-1.5 h-1.5 w-8 rounded-full" style={{ background: template.defaultAccent }} />
            </div>
            <div className="m-1.5 w-[38%] rounded-md" style={{ background: colors.heroBackground }} />
          </div>
        ) : hero === 'centered' ? (
          <div className="grid h-full place-items-center p-2 text-center" style={{ background: colors.heroBackground, color: colors.heroForeground }}>
            <div>
              <span className="text-[8px] font-bold uppercase tracking-[0.16em] opacity-60">{template.name}</span>
              <p className="mt-1 text-[12px] font-black leading-tight" style={{ fontFamily: font.displayFamily }}>{name}</p>
              <span className="mx-auto mt-1.5 block h-1.5 w-8 rounded-full" style={{ background: template.defaultAccent }} />
            </div>
          </div>
        ) : hero === 'poster' ? (
          <div className="relative h-full p-2" style={{ background: colors.background }}>
            <span className="text-[8px] font-bold uppercase tracking-[0.16em] opacity-55">{template.name}</span>
            <p className="mt-0.5 line-clamp-2 text-[18px] font-black leading-[0.9]" style={{ fontFamily: font.displayFamily }}>{name}</p>
            <span className="absolute bottom-2 left-2 h-1.5 w-10 rounded-full" style={{ background: template.defaultAccent }} />
          </div>
        ) : hero === 'editorial' ? (
          <div className="h-full p-2" style={{ background: colors.background }}>
            <div className="flex items-center justify-between border-y border-current/15 py-0.5 opacity-60">
              <span className="text-[7px] font-bold uppercase tracking-[0.16em]">{template.name}</span>
              <span className="text-[7px]">{initial}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-center text-[13px] font-bold leading-tight" style={{ fontFamily: font.displayFamily }}>{name}</p>
            <div className="mx-auto mt-2 h-px w-16 bg-current/20" />
          </div>
        ) : hero === 'compact' ? (
          <div className="h-full p-2" style={{ background: colors.background }}>
            <div className="flex h-full items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[7px] font-bold uppercase tracking-[0.16em] opacity-55">{template.name}</span>
                <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-tight" style={{ fontFamily: font.displayFamily }}>{name}</p>
              </div>
              <div className="grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-black" style={{ background: colors.primary, color: colors.primaryForeground }}>
                {initial}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative h-full" style={{ background: colors.heroBackground, color: colors.heroForeground }}>
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 14px, currentColor 14px 15px)' }} />
            <div className="relative flex h-full flex-col justify-end p-2">
              <span className="text-[7px] font-bold uppercase tracking-[0.16em] opacity-70">{template.name}</span>
              <p className="mt-1 line-clamp-2 text-[13px] font-black leading-[0.95]" style={{ fontFamily: font.displayFamily }}>{name}</p>
              <span className="mt-1.5 h-1.5 w-8 rounded-full" style={{ background: template.defaultAccent }} />
            </div>
          </div>
        )}
        {selected ? (
          <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" aria-hidden />
          </span>
        ) : null}
      </div>
      <p className="mt-2 flex items-center justify-between gap-2 px-0.5">
        <span className="truncate text-[11px] font-bold text-foreground">{template.name}</span>
        <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {template.defaultMode}
        </span>
      </p>
      <p className="mt-0.5 line-clamp-2 px-0.5 text-[9px] leading-4 text-muted-foreground">{template.tagline}</p>
    </button>
  );
}
