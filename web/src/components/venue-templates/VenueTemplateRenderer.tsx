'use client';

import type { ComponentType, CSSProperties } from 'react';
import {
  VENUE_ARCHETYPES,
  contrastTextForHex,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';
import { hexToHslTriplet } from '@/lib/venue-site';
import { cn } from '@/lib/utils';
import VenueBookingDock from '@/components/venue/VenueBookingDock';
import type { VenueTemplateData } from './shared/TemplateChrome';
import { FloodlightProTemplate } from './templates/FloodlightProTemplate';
import { PavilionClubTemplate } from './templates/PavilionClubTemplate';
import { UrbanCageTemplate } from './templates/UrbanCageTemplate';
import { CourtPrecisionTemplate } from './templates/CourtPrecisionTemplate';
import { SundayLeagueTemplate } from './templates/SundayLeagueTemplate';
import { ArenaTicketTemplate } from './templates/ArenaTicketTemplate';
import { SunsetSocialTemplate } from './templates/SunsetSocialTemplate';
import { ExpressCounterTemplate } from './templates/ExpressCounterTemplate';

const TEMPLATE_MAP: Record<VenueArchetypeId, ComponentType<{ data: VenueTemplateData }>> = {
  'floodlight-pro': FloodlightProTemplate,
  'pavilion-club': PavilionClubTemplate,
  'urban-cage': UrbanCageTemplate,
  'court-precision': CourtPrecisionTemplate,
  'sunday-league': SundayLeagueTemplate,
  'arena-ticket': ArenaTicketTemplate,
  'sunset-social': SunsetSocialTemplate,
  'express-counter': ExpressCounterTemplate,
};

const ARCHETYPE_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..600&family=Fraunces:ital,opsz,wght@0,9..144,500..700;1,9..144,400..600&family=Inter:wght@400..700&family=JetBrains+Mono:wght@500..700&family=Oswald:wght@500..700&family=Outfit:wght@600..800&family=Plus+Jakarta+Sans:wght@500..800&family=Space+Grotesk:wght@500..700&display=swap';

function safeHex(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function VenueTemplateRenderer({ data }: { data: VenueTemplateData }) {
  const archetype = VENUE_ARCHETYPES[data.templateId] ?? VENUE_ARCHETYPES['floodlight-pro'];
  const Component = TEMPLATE_MAP[data.templateId] ?? FloodlightProTemplate;
  const isDark = archetype.mode === 'dark';

  const bgHex = safeHex(archetype.bg, isDark ? '#090D16' : '#FFFFFF');
  const cardHex = safeHex(archetype.surface, isDark ? '#111827' : '#FFFFFF');
  const borderHex = safeHex(archetype.border, isDark ? '#263042' : '#E5E0D8');
  const textHex = safeHex(archetype.text, isDark ? '#F8FAFC' : '#111827');
  const mutedTextHex = safeHex(archetype.muted, isDark ? '#94A3B8' : '#57534E');
  const mutedBgHex = isDark ? '#1E293B' : '#F3EFE6';
  const accentHex = safeHex(data.accentColor, archetype.defaultAccent);
  const accentFgHex = contrastTextForHex(accentHex);

  const themeVars = {
    '--venue-accent': accentHex,
    '--background': hexToHslTriplet(bgHex),
    '--foreground': hexToHslTriplet(textHex),
    '--card': hexToHslTriplet(cardHex),
    '--card-foreground': hexToHslTriplet(textHex),
    '--popover': hexToHslTriplet(cardHex),
    '--popover-foreground': hexToHslTriplet(textHex),
    '--border': hexToHslTriplet(borderHex),
    '--input': hexToHslTriplet(borderHex),
    '--primary': hexToHslTriplet(accentHex),
    '--primary-foreground': hexToHslTriplet(accentFgHex),
    '--ring': hexToHslTriplet(accentHex),
    '--muted': hexToHslTriplet(mutedBgHex),
    '--muted-foreground': hexToHslTriplet(mutedTextHex),
    colorScheme: isDark ? 'dark' : 'light',
  } as CSSProperties;

  return (
    <div
      data-venue-archetype={data.templateId}
      style={themeVars}
      className={cn(
        'relative isolate min-h-screen overflow-x-clip',
        isDark && 'dark'
      )}
    >
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={ARCHETYPE_FONT_HREF} />
      <style>{`
        @keyframes bt-ticker {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .bt-marquee-track {
          display: flex;
          width: max-content;
          animation: bt-ticker 22s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .bt-marquee-track {
            animation: none;
          }
        }
      `}</style>
      <Component data={data} />
      {!data.preview && data.bookingSlot ? (
        <VenueBookingDock fromPricePaise={Math.max(0, Math.round(data.startingPriceRupees * 100))} />
      ) : null}
    </div>
  );
}

export default VenueTemplateRenderer;
