'use client';

import { ChevronDown, ChevronUp, Lock, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SITE_SECTIONS,
  SITE_TEMPLATES,
  getSiteTemplate,
  moveSiteSection,
  type SiteConfig,
  type SiteSectionId,
} from '@/lib/venue-site';

const REQUIRED_SECTIONS: SiteSectionId[] = ['hero', 'live-availability', 'contact', 'footer'];

function contentMissing(sectionId: SiteSectionId, config: SiteConfig): boolean {
  if (sectionId === 'offers') return config.content.offers.length === 0;
  if (sectionId === 'events') return config.content.events.length === 0;
  if (sectionId === 'coaching') return !config.content.coaching;
  if (sectionId === 'faq') return config.content.faq.length === 0;
  return false;
}

export function StudioSectionsPanel({
  config,
  onChange,
}: {
  config: SiteConfig;
  onChange: (next: SiteConfig) => void;
}) {
  const middle = config.sectionOrder.filter((id) => id !== 'hero' && id !== 'footer');

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-foreground">Sections and order</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Turn sections on or off and move them up or down. Booking and contact stay available.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...config,
              sectionOrder: [...SITE_TEMPLATES[config.templateId].defaultSectionOrder],
            })
          }
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <RotateCcw className="size-3.5" aria-hidden /> Template order
        </button>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/50 px-3 py-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Hero</span>
          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            <Lock className="size-3" aria-hidden /> Always on
          </span>
        </div>
        <ul className="divide-y divide-border">
          {middle.map((sectionId, index) => {
            const section = SITE_SECTIONS[sectionId];
            const enabled = config.sectionToggles[sectionId];
            const required = REQUIRED_SECTIONS.includes(sectionId);
            const missing = contentMissing(sectionId, config);
            return (
              <li key={sectionId} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={required}
                    onClick={() =>
                      onChange({
                        ...config,
                        sectionToggles: { ...config.sectionToggles, [sectionId]: !enabled },
                      })
                    }
                    className="grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
                    aria-label={`${enabled ? 'Hide' : 'Show'} ${section.label}`}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-11 items-center rounded-full border px-0.5 transition-colors',
                        enabled ? 'border-primary bg-primary' : 'border-border bg-muted',
                      )}
                    >
                      <span
                        className={cn(
                          'block size-4 rounded-full bg-background shadow transition-transform',
                          enabled ? 'translate-x-5' : 'translate-x-0',
                        )}
                      />
                    </span>
                  </button>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                      {section.label}
                      {required ? <Lock className="size-3 text-muted-foreground" aria-hidden /> : null}
                    </span>
                    <span className="block truncate text-[9px] text-muted-foreground">
                      {required
                        ? 'Required for a public booking page'
                        : missing
                          ? 'Add content before this appears'
                          : section.contentDependent
                            ? 'Shown when content exists'
                            : `Anchor ${section.anchor}`}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, sectionOrder: moveSiteSection(config.sectionOrder, sectionId, 'up') })}
                    disabled={index === 0}
                    className="grid size-11 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                    aria-label={`Move ${section.label} up`}
                  >
                    <ChevronUp className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, sectionOrder: moveSiteSection(config.sectionOrder, sectionId, 'down') })}
                    disabled={index === middle.length - 1}
                    className="grid size-11 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
                    aria-label={`Move ${section.label} down`}
                  >
                    <ChevronDown className="size-4" aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between border-t border-border bg-muted/50 px-3 py-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Footer</span>
          <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Powered by BookTurfly</span>
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
        Template order for {getSiteTemplate(config.templateId).name} is a starting point. Your current order is kept
        until you choose it.
      </p>
    </div>
  );
}
