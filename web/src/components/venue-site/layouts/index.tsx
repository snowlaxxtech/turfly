import type { ComponentType } from 'react';
import { DEFAULT_SITE_TEMPLATE_ID } from '@/lib/venue-site/templates';
import type { SiteTemplateId } from '@/lib/venue-site/types';
import type { VenueSectionContext } from '../section-props';
import { StadiumNightHero } from './StadiumNightHero';
import { FreshPitchHero } from './FreshPitchHero';
import { BigTypeHero } from './BigTypeHero';
import { CourtPopHero } from './CourtPopHero';
import { MinimalCleanHero } from './MinimalCleanHero';
import { ClassicCricketHero } from './ClassicCricketHero';

export const SITE_TEMPLATE_HEROES: Record<SiteTemplateId, ComponentType<VenueSectionContext>> = {
  'stadium-night': StadiumNightHero,
  'fresh-pitch': FreshPitchHero,
  'big-type': BigTypeHero,
  'court-pop': CourtPopHero,
  'minimal-clean': MinimalCleanHero,
  'classic-cricket': ClassicCricketHero,
};

export function TemplateHero(context: VenueSectionContext) {
  const Hero = SITE_TEMPLATE_HEROES[context.templateId] ?? SITE_TEMPLATE_HEROES[DEFAULT_SITE_TEMPLATE_ID];
  return <Hero {...context} />;
}
