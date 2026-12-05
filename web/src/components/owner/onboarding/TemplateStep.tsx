'use client';

import * as React from 'react';
import { Check, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormSection } from './field-kit';
import { PreviewSheetButton } from './PreviewSurfaces';
import type { OnboardingData } from './types';
import {
  ONBOARDING_TEMPLATES,
  applyTemplateToBranding,
  getOnboardingTemplate,
  templateIdFromData,
  templateSwatchColors,
} from './template-catalogue';

export interface TemplateStepProps {
  data: OnboardingData;
  update: (group: string, patch: Record<string, any>) => void;
  domain: string;
}

export function TemplateStep({ data, update, domain }: TemplateStepProps) {
  const selectedId = templateIdFromData(data);
  const selected = getOnboardingTemplate(selectedId);

  return (
    <div className="space-y-4">
      <FormSection
        id="template-picker"
        eyebrow="Website look"
        title="Pick a template direction"
        description="The template changes layout, typography and the recommended accent. Your venue name, photos, prices and availability stay the same."
        action={
          <PreviewSheetButton
            data={data}
            domain={domain}
            templateId={selectedId}
            className="xl:hidden"
            label="Preview template"
          />
        }
      >
        <div
          id="branding_theme"
          tabIndex={-1}
          role="group"
          aria-label="Website template"
          className="grid gap-3 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-2 xl:grid-cols-3"
        >
          {ONBOARDING_TEMPLATES.map((template) => {
            const active = template.id === selectedId;
            const swatches = templateSwatchColors(template);
            const [bg, surface, accent] = swatches;
            return (
              <button
                key={template.id}
                type="button"
                aria-pressed={active}
                onClick={() => update('branding', applyTemplateToBranding(data.branding, template))}
                className={cn(
                  'group flex min-h-11 flex-col rounded-2xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  active
                    ? 'border-primary bg-primary/[0.05] ring-2 ring-primary/25'
                    : 'border-border bg-card hover:border-primary/45',
                )}
              >
                {/* Visual Mini-Layout Preview so non-technical owners see the real look */}
                <span
                  className="block overflow-hidden rounded-xl border border-black/10 p-2.5"
                  style={{ background: bg }}
                  aria-hidden
                >
                  <span className="flex items-center justify-between gap-1.5">
                    <span className="h-2 w-14 rounded-full opacity-80" style={{ background: accent }} />
                    <span className="h-3.5 w-10 rounded-full" style={{ background: accent }} />
                  </span>
                  <span className="mt-2.5 grid grid-cols-3 gap-1.5">
                    <span className="col-span-2 h-8 rounded-lg border border-black/10" style={{ background: surface }} />
                    <span className="h-8 rounded-lg opacity-90" style={{ background: accent }} />
                  </span>
                  <span className="mt-2 flex gap-1">
                    <span className="h-2.5 flex-1 rounded-md border border-black/10" style={{ background: surface }} />
                    <span className="h-2.5 flex-1 rounded-md border border-black/10" style={{ background: surface }} />
                    <span className="h-2.5 flex-1 rounded-md opacity-85" style={{ background: accent }} />
                  </span>
                </span>

                <span className="mt-3 flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-display text-sm font-bold text-foreground">{template.name}</span>
                    <span className="mt-0.5 block text-xs font-medium text-muted-foreground">{template.tagline}</span>
                  </span>
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full border transition-colors',
                      active ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-transparent',
                    )}
                    aria-hidden
                  >
                    <Check className="size-3.5" />
                  </span>
                </span>
                <span className="mt-1.5 block text-[11px] leading-relaxed text-muted-foreground">{template.description}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Eye className="size-3.5 text-primary" aria-hidden /> {selected.name} selected
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {selected.description} The live preview uses your entered venue details. You can change this later in Website
            settings without losing your content.
          </p>
        </div>
      </FormSection>

      <div className="rounded-2xl border border-border bg-card p-4 text-[11px] leading-relaxed text-muted-foreground sm:p-5">
        <p className="font-bold text-foreground">What stays fixed</p>
        <p className="mt-1">
          Templates do not change your prices, courts, hours or availability. Those are always read from the venue record and
          recalculated on the server, including after the site is live.
        </p>
      </div>
    </div>
  );
}
