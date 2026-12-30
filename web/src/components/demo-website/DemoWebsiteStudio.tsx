'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  Monitor,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sun,
} from 'lucide-react';
import { TurflyLogo } from '@/components/common/Chrome';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { VenueTemplateRenderer } from '@/components/venue-templates/VenueTemplateRenderer';
import { VenueTemplateShell } from '@/components/venue-templates/shared/TemplateChrome';
import {
  VENUE_ACCENT_SWATCHES,
  VENUE_ARCHETYPES,
  VENUE_ARCHETYPE_IDS,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';
import { buildVenueTemplateData } from '@/lib/venue-templates/program-adapter';
import {
  AboutSection,
  CoachingSection,
  ContactSection,
  CourtsSection,
  EventsSection,
  FacilitiesSection,
  FaqSection,
  GallerySection,
  LocationSection,
  OffersSection,
  PricingSection,
  ReviewsSection,
  RulesSection,
} from '@/components/venue-site/sections';
import { buildVenueSectionContext } from '@/components/venue-site/venue-section-context';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';
import { cn } from '@/lib/utils';
import { buildVenueFooterNav } from '@/lib/venue-site/pages';
import { MAX_TURF_NAME_LENGTH, toVenueSubdomainSlug } from '@/lib/venues/subdomain-slug';
import { useTheme } from 'next-themes';
import { applyThemeWithWipe } from '@/lib/theme-wipe';
import { DemoBookingSection } from './DemoBookingSection';
import {
  buildDemoProgramAndConfig,
  DEMO_SUBPAGE_META,
  DEMO_VENUE_PRESETS,
  initialCustomizationFromPreset,
  isDemoSubPageId,
  type DemoCustomizationState,
  type DemoSubPageId,
  type DemoVenuePreset,
} from './demo-presets';

type DeviceViewport = 'desktop' | 'mobile';

const STORAGE_KEY = 'turfly:demo-studio:v2';

const QUICK_PAGES: DemoSubPageId[] = [
  'home',
  'courts',
  'pricing',
  'gallery',
  'location',
  'contact',
  'book',
];

function slugifyName(value: string): string {
  return toVenueSubdomainSlug(value, 'your-turf');
}

export function DemoWebsiteStudio({
  initialPage = 'home',
  initialArchetype = 'floodlight-pro',
}: {
  initialPage?: DemoSubPageId;
  initialArchetype?: VenueArchetypeId;
}) {
  const [presetId, setPresetId] = React.useState<DemoVenuePreset['id']>('greenlane');
  const [state, setState] = React.useState<DemoCustomizationState>(() =>
    initialCustomizationFromPreset(DEMO_VENUE_PRESETS[0]),
  );
  const [archetypeId, setArchetypeId] = React.useState<VenueArchetypeId>(initialArchetype);
  const [archetypeAccent, setArchetypeAccent] = React.useState<string>(
    VENUE_ARCHETYPES[initialArchetype].defaultAccent,
  );
  const [hydrated, setHydrated] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [viewport, setViewport] = React.useState<DeviceViewport>('desktop');
  const [activePage, setActivePage] = React.useState<DemoSubPageId>(initialPage);
  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = React.useState(false);

  React.useEffect(() => {
    setThemeMounted(true);
  }, []);

  const isAppDark = themeMounted ? resolvedTheme === 'dark' : false;

  React.useEffect(() => {
    setActivePage(initialPage);
  }, [initialPage]);

  React.useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          presetId?: DemoVenuePreset['id'];
          state?: DemoCustomizationState;
        };
        if (parsed.presetId && DEMO_VENUE_PRESETS.some((p) => p.id === parsed.presetId)) {
          setPresetId(parsed.presetId);
        }
        if (parsed.state && typeof parsed.state === 'object') {
          setState((prev) => ({ ...prev, ...parsed.state }));
        }
      }
    } catch {
      // Ignore storage errors in private browsing.
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ presetId, state }));
    } catch {
      // Ignore storage errors.
    }
  }, [hydrated, presetId, state]);

  React.useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.replace(/\/+$/, '');
      if (path === '/demo-website' || path === '') {
        setActivePage('home');
        return;
      }
      if (path.startsWith('/demo-website/')) {
        const seg = path.slice('/demo-website/'.length).split('/')[0];
        if (isDemoSubPageId(seg)) setActivePage(seg);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToSubPage = React.useCallback((nextPage: DemoSubPageId, hash?: string) => {
    setActivePage(nextPage);
    if (typeof window !== 'undefined') {
      const nextUrl =
        nextPage === 'home'
          ? `/demo-website${hash || ''}`
          : `/demo-website/${nextPage}${hash || ''}`;
      if (window.location.pathname + window.location.hash !== nextUrl) {
        window.history.pushState(null, '', nextUrl);
      }
      if (!hash) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const activePreset = React.useMemo(
    () => DEMO_VENUE_PRESETS.find((p) => p.id === presetId) ?? DEMO_VENUE_PRESETS[0],
    [presetId],
  );

  const handleSelectPreset = (nextPreset: DemoVenuePreset) => {
    setPresetId(nextPreset.id);
    setState(initialCustomizationFromPreset(nextPreset));
  };

  const { program, siteConfig } = React.useMemo(
    () => buildDemoProgramAndConfig(activePreset, state),
    [activePreset, state],
  );

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest('a');
    if (!target) return;
    const href = target.getAttribute('href') || '';
    if (href === '#book' || href.endsWith('#book')) {
      if (activePage !== 'home' && activePage !== 'book' && activePage !== 'courts' && activePage !== 'pricing') {
        e.preventDefault();
        navigateToSubPage('book');
      }
      return;
    }
    if (href === '#contact' || href.endsWith('#contact')) {
      if (activePage !== 'home' && activePage !== 'contact' && activePage !== 'location') {
        e.preventDefault();
        navigateToSubPage('contact');
      }
      return;
    }
    if (href.startsWith('/demo-website/')) {
      const sub = href.replace('/demo-website/', '').split(/[?#]/)[0];
      if (isDemoSubPageId(sub)) {
        e.preventDefault();
        navigateToSubPage(sub);
      }
    } else if (href === '/demo-website') {
      e.preventDefault();
      navigateToSubPage('home');
    } else if (href.startsWith('#') && href.length > 1) {
      const sectionKey = href.slice(1);
      if (activePage !== 'home' && isDemoSubPageId(sectionKey)) {
        e.preventDefault();
        navigateToSubPage(sectionKey);
      }
    }
  };

  const sectionContext = React.useMemo(
    () =>
      buildVenueSectionContext({
        config: siteConfig,
        program,
        preview: false,
        onlineEnabled: true,
        user: null,
        policiesHref: '/demo-website/policies',
        bookHref: '#book',
        contactHref: '/demo-website/contact',
        pages: buildVenueFooterNav(state.enabledPages, '/demo-website'),
        logoUrl: state.logoUrl,
      }),
    [siteConfig, program, state.enabledPages, state.logoUrl],
  );

  const pageMeta = DEMO_SUBPAGE_META[activePage] ?? DEMO_SUBPAGE_META.home;

  const renderSubPageContent = (page: Exclude<DemoSubPageId, 'home'>) => {
    switch (page) {
      case 'about':
        return (
          <>
            <AboutSection {...sectionContext} />
            <ReviewsSection {...sectionContext} />
            <CoachingSection {...sectionContext} />
            <RulesSection {...sectionContext} />
          </>
        );
      case 'courts':
        return (
          <>
            <CourtsSection {...sectionContext} />
            <PricingSection {...sectionContext} />
            <DemoBookingSection {...sectionContext} />
          </>
        );
      case 'facilities':
        return (
          <>
            <FacilitiesSection {...sectionContext} />
            <RulesSection {...sectionContext} />
            <LocationSection {...sectionContext} />
          </>
        );
      case 'pricing':
        return (
          <>
            <PricingSection {...sectionContext} />
            <OffersSection {...sectionContext} />
            <DemoBookingSection {...sectionContext} />
          </>
        );
      case 'offers':
        return (
          <>
            <OffersSection {...sectionContext} />
            <EventsSection {...sectionContext} />
            <DemoBookingSection {...sectionContext} />
          </>
        );
      case 'gallery':
        return (
          <>
            <GallerySection {...sectionContext} />
            <CourtsSection {...sectionContext} />
            <FacilitiesSection {...sectionContext} />
          </>
        );
      case 'location':
        return (
          <>
            <LocationSection {...sectionContext} />
            <ContactSection {...sectionContext} />
          </>
        );
      case 'faq':
        return (
          <>
            <FaqSection {...sectionContext} />
            <RulesSection {...sectionContext} />
            <ContactSection {...sectionContext} />
          </>
        );
      case 'contact':
        return (
          <>
            <ContactSection {...sectionContext} />
            <LocationSection {...sectionContext} />
          </>
        );
      case 'book':
        return (
          <>
            <DemoBookingSection {...sectionContext} />
            <PricingSection {...sectionContext} />
            <RulesSection {...sectionContext} />
          </>
        );
      case 'events':
        return (
          <>
            <EventsSection {...sectionContext} />
            <OffersSection {...sectionContext} />
            <DemoBookingSection {...sectionContext} />
          </>
        );
      case 'coaching':
        return (
          <>
            <CoachingSection {...sectionContext} />
            <CourtsSection {...sectionContext} />
            <ContactSection {...sectionContext} />
          </>
        );
      case 'reviews':
        return (
          <>
            <ReviewsSection {...sectionContext} />
            <AboutSection {...sectionContext} />
            <DemoBookingSection {...sectionContext} />
          </>
        );
      case 'rules':
        return (
          <>
            <RulesSection {...sectionContext} />
            <FaqSection {...sectionContext} />
          </>
        );
      case 'policies':
        return (
          <div className="container-wide space-y-8 py-10 sm:py-14">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Cancellation Window</p>
                <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                  Up to {program.venue.cancellation_hours} hours before slot
                </h2>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  Cancel at least {program.venue.cancellation_hours} hours before kick-off for a{' '}
                  {program.venue.refund_percentage}% refund. Rescheduling is open up to{' '}
                  {program.venue.reschedule_hours} hours before start time.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Rain &amp; Weather</p>
                <h2 className="mt-1 font-display text-lg font-bold text-foreground">Unplayable Pitch Protection</h2>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">{program.venue.rain_policy}</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Direct UPI Settlement</p>
                <h2 className="mt-1 font-display text-lg font-bold text-foreground">Direct to {program.venue.name}</h2>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  Confirm with a {program.venue.advance_percent || 30}% UPI advance or pay at the counter. All online
                  payments settle directly into the venue&apos;s merchant account.
                </p>
              </div>
            </div>
            <RulesSection {...sectionContext} />
          </div>
        );
      case 'terms':
      case 'privacy':
        return (
          <div className="container-wide space-y-6 py-10 sm:py-14">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-lg font-bold text-foreground">
                {page === 'terms' ? 'Venue Booking Terms' : 'Player Privacy Notice'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {page === 'terms'
                  ? `${program.venue.name} (${program.venue.locality}, ${program.venue.city}) is the direct merchant for all court bookings on this site. Arrive 10 minutes early and wear turf-safe footwear.`
                  : `We collect only your name, mobile number, and slot details to send your booking pass. Public calendars never show player personal details.`}
              </p>
            </div>
            <RulesSection {...sectionContext} />
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      {/* Matchday Navy Studio Bar: Row 1 controls + Row 2 full-width 8-template strip */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0F172A]/95 text-slate-100 backdrop-blur-xl">
        <div className="container-wide flex h-14 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TurflyLogo light compact />
            <span className="hidden truncate rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] font-medium text-slate-300 md:inline-block">
              {state.slug}.bookturfly.in
            </span>
          </div>

          {/* Compact Right Controls + Slide-Over Customize Drawer */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={(event) => {
                const nextMode = isAppDark ? 'light' : 'dark';
                applyThemeWithWipe(setTheme, nextMode, event.currentTarget);
                setState((s) => ({ ...s, mode: nextMode }));
              }}
              aria-label={isAppDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isAppDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="grid size-10 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              {isAppDark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
            </button>

            <button
              type="button"
              onClick={() => setViewport((v) => (v === 'desktop' ? 'mobile' : 'desktop'))}
              aria-label={viewport === 'desktop' ? 'Preview mobile view' : 'Preview desktop view'}
              title={viewport === 'desktop' ? 'Preview mobile view' : 'Preview desktop view'}
              className="hidden size-10 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/15 hover:text-white md:grid"
            >
              {viewport === 'desktop' ? <Smartphone className="size-4" aria-hidden /> : <Monitor className="size-4" aria-hidden />}
            </button>

            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/15 sm:px-3.5"
                >
                  <SlidersHorizontal className="size-3.5 text-[#24C760]" aria-hidden />
                  Customize
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full max-w-md overflow-y-auto bg-card p-6 text-foreground">
                <SheetHeader className="border-b border-border pb-4 text-left">
                  <SheetTitle className="font-display text-lg font-bold">Customize Demo Site</SheetTitle>
                  <p className="text-xs text-muted-foreground">
                    Changes update the live preview instantly. No login required.
                  </p>
                </SheetHeader>

                <div className="mt-5 space-y-6">
                  {/* 1. Turf Name & City */}
                  <div className="space-y-3">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">1. Your Turf</p>
                    <div>
                      <Label htmlFor="drawer-turf-name" className="text-xs">Turf name</Label>
                      <Input
                        id="drawer-turf-name"
                        value={state.venueName}
                        maxLength={MAX_TURF_NAME_LENGTH}
                        onChange={(e) => {
                          const val = e.target.value;
                          const nextSlug = slugifyName(val);
                          setState((s) => ({
                            ...s,
                            venueName: val,
                            slug: nextSlug,
                            customDomain: `book.${nextSlug}.in`,
                          }));
                        }}
                        placeholder="Green Lane Arena"
                        className="mt-1 h-11"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <Label htmlFor="drawer-turf-locality" className="text-xs">Locality</Label>
                        <Input
                          id="drawer-turf-locality"
                          value={state.locality}
                          onChange={(e) => setState((s) => ({ ...s, locality: e.target.value }))}
                          className="mt-1 h-11"
                        />
                      </div>
                      <div>
                        <Label htmlFor="drawer-turf-city" className="text-xs">City</Label>
                        <Input
                          id="drawer-turf-city"
                          value={state.city}
                          onChange={(e) => setState((s) => ({ ...s, city: e.target.value }))}
                          className="mt-1 h-11"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Sample Presets */}
                  <div className="space-y-2.5 border-t border-border pt-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">2. Sample Venues</p>
                    <div className="grid grid-cols-2 gap-2">
                      {DEMO_VENUE_PRESETS.map((preset) => {
                        const active = preset.id === presetId;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className={cn(
                              'flex min-h-11 flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors',
                              active
                                ? 'border-primary bg-primary/[0.07] text-foreground'
                                : 'border-border bg-background text-muted-foreground hover:border-primary/40',
                            )}
                          >
                            <span className="text-xs font-bold text-foreground">{preset.name.split(' ')[0]}</span>
                            <span className="text-[10px] text-muted-foreground">{preset.badge}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. 8 Structural Archetypes */}
                  <div className="space-y-2.5 border-t border-border pt-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">3. Choose From 8 Templates</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {VENUE_ARCHETYPE_IDS.map((id) => {
                        const tpl = VENUE_ARCHETYPES[id];
                        const active = archetypeId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setArchetypeId(id);
                              setArchetypeAccent(tpl.defaultAccent);
                              if (activePage !== 'home') navigateToSubPage('home');
                            }}
                            className={cn(
                              'flex flex-col rounded-xl border p-2.5 text-left transition-all',
                              active
                                ? 'border-primary bg-primary/[0.06] ring-1 ring-primary/30'
                                : 'border-border bg-background hover:border-primary/40',
                            )}
                          >
                            <span
                              className="flex items-center justify-between rounded-lg border border-black/10 px-2 py-2"
                              style={{ backgroundColor: tpl.bg, color: tpl.text }}
                              aria-hidden
                            >
                              <span className="text-[9px] font-bold">{tpl.subtitle.split(' ')[0]}</span>
                              <span className="size-3 rounded-full" style={{ backgroundColor: tpl.defaultAccent }} />
                            </span>
                            <span className="mt-2 flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-foreground">{tpl.name}</span>
                              {active ? <Check className="size-3.5 text-primary" /> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Accent Color Swatches */}
                  <div className="space-y-2.5 border-t border-border pt-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">4. Accent Color</p>
                    <div className="flex flex-wrap gap-2">
                      {VENUE_ACCENT_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => setArchetypeAccent(swatch.hex)}
                          aria-label={swatch.label}
                          title={swatch.label}
                          className={cn(
                            'grid size-9 place-items-center rounded-full border transition-transform hover:scale-110',
                            archetypeAccent.toLowerCase() === swatch.hex.toLowerCase()
                              ? 'border-foreground ring-2 ring-primary'
                              : 'border-border',
                          )}
                        >
                          <span className="size-6 rounded-full" style={{ backgroundColor: swatch.hex }} />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5. Jump to Page */}
                  <div className="space-y-2.5 border-t border-border pt-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">5. Preview Pages</p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PAGES.map((pageId) => (
                        <button
                          key={pageId}
                          type="button"
                          onClick={() => {
                            navigateToSubPage(pageId);
                            setDrawerOpen(false);
                          }}
                          className={cn(
                            'min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors',
                            activePage === pageId
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {DEMO_SUBPAGE_META[pageId].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSelectPreset(activePreset)}
                      className="min-h-10"
                    >
                      <RotateCcw className="size-3.5" aria-hidden /> Reset
                    </Button>
                    <ButtonLink href="/owner/signup" variant="premium" size="sm" className="min-h-10">
                      Launch My Site <ArrowRight className="size-3.5" aria-hidden />
                    </ButtonLink>
                  </div>
                </div>
              </SheetContent>
            </Sheet>

            <ButtonLink href="/owner/signup" variant="premium" size="sm" className="hidden h-10 sm:inline-flex">
              Launch <ArrowRight className="size-3.5" aria-hidden />
            </ButtonLink>
          </div>
        </div>

        {/* Dedicated Full-Width 8-Template Single-Line Switcher on Desktop (zero clipping) */}
        <nav
          aria-label="Switch website template"
          className="hidden border-t border-white/10 bg-[#0B1120] lg:block"
        >
          <div className="container-wide grid grid-cols-8 gap-1.5 py-2">
            {VENUE_ARCHETYPE_IDS.map((id) => {
              const tpl = VENUE_ARCHETYPES[id];
              const active = archetypeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setArchetypeId(id);
                    setArchetypeAccent(tpl.defaultAccent);
                    if (activePage !== 'home') navigateToSubPage('home');
                  }}
                  aria-pressed={active}
                  className={cn(
                    'flex min-h-9 w-full items-center justify-center whitespace-nowrap rounded-full px-2 text-center text-xs font-semibold transition-all',
                    active
                      ? 'bg-[#16A34A] text-white shadow-sm'
                      : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] hover:text-white',
                  )}
                >
                  {tpl.name}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Smooth Touch-Scroll 8-Template Strip on Mobile & Tablet */}
        <nav
          aria-label="Switch website template on mobile"
          className="no-scrollbar flex snap-x items-center gap-1.5 overflow-x-auto border-t border-white/10 bg-[#0B1120] px-3.5 py-2 lg:hidden"
        >
          {VENUE_ARCHETYPE_IDS.map((id) => {
            const tpl = VENUE_ARCHETYPES[id];
            const active = archetypeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setArchetypeId(id);
                  setArchetypeAccent(tpl.defaultAccent);
                  if (activePage !== 'home') navigateToSubPage('home');
                }}
                aria-pressed={active}
                className={cn(
                  'min-h-10 shrink-0 snap-start whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-[#16A34A] text-white shadow-sm'
                    : 'bg-white/[0.07] text-slate-200 hover:bg-white/[0.14]',
                )}
              >
                {tpl.name}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Live Website Canvas */}
      <div
        onClick={handlePreviewClick}
        className={cn(
          'w-full overflow-x-clip transition-all duration-300',
          viewport === 'mobile' && 'bg-secondary/60 px-3 py-6',
        )}
      >
        <div
          className={cn(
            'mx-auto w-full overflow-x-clip bg-background transition-[max-width] duration-300',
            viewport === 'mobile' && 'max-w-[390px] rounded-[2.25rem] border-[6px] border-foreground/20 shadow-2xl',
          )}
        >
          {activePage === 'home' ? (
            <VenueTemplateRenderer
              data={{
                ...buildVenueTemplateData({
                  program,
                  venueUrl: `https://${program.venue.slug}.bookturfly.in`,
                  archetypeId,
                  baseHref: '/demo-website',
                }),
                accentColor: archetypeAccent,
                navPages: [
                  { id: 'slots', label: 'Slots', href: '#book' },
                  { id: 'pricing', label: 'Rates', href: '/demo-website/pricing' },
                  { id: 'location', label: 'Location', href: '/demo-website/location' },
                ],
                preview: true,
              }}
            />
          ) : (
            <VenueTemplateShell
              archetype={VENUE_ARCHETYPES[archetypeId]}
              data={{
                ...buildVenueTemplateData({
                  program,
                  venueUrl: `https://${program.venue.slug}.bookturfly.in`,
                  archetypeId,
                  baseHref: '/demo-website',
                }),
                accentColor: archetypeAccent,
                navPages: [
                  { id: 'slots', label: 'Slots', href: '#book' },
                  { id: 'pricing', label: 'Rates', href: '/demo-website/pricing' },
                  { id: 'location', label: 'Location', href: '/demo-website/location' },
                ],
                preview: true,
              }}
            >
              <main className="flex-1">
                <section className="border-b border-current/10 py-8 sm:py-10">
                  <div className="container-wide flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs opacity-70">
                        <Link
                          href="/demo-website"
                          prefetch={false}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToSubPage('home');
                          }}
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                          style={{ color: archetypeAccent }}
                        >
                          <ArrowLeft className="size-3.5" aria-hidden /> {program.venue.name} Home
                        </Link>
                        <span>/</span>
                        <span className="font-semibold">{pageMeta.label}</span>
                      </div>
                      <h1
                        className="mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-4xl"
                        style={{ fontFamily: VENUE_ARCHETYPES[archetypeId].headingFont }}
                      >
                        {pageMeta.title}
                      </h1>
                      <p className="mt-2 max-w-2xl text-sm leading-6 opacity-75">{pageMeta.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activePage !== 'book' && (
                        <Link
                          href="/demo-website/book"
                          prefetch={false}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToSubPage('book');
                          }}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                          style={{ backgroundColor: archetypeAccent, color: '#FFFFFF' }}
                        >
                          <CalendarCheck2 className="size-4" aria-hidden /> Book a Slot
                        </Link>
                      )}
                    </div>
                  </div>
                </section>
                {renderSubPageContent(activePage)}
              </main>
            </VenueTemplateShell>
          )}
        </div>
      </div>

      {/* Clean Launch Footer CTA */}
      <section className="border-t border-border bg-[#0F172A] py-12 text-white">
        <div className="container-wide flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
              Ready to go live?
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Launch this booking website for {state.venueName || 'your turf'}.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              {formatInr(SITE_CONFIG.pricePerMonth)}/month or{' '}
              {formatInr(SITE_CONFIG.annualPrice)}/year (2 months free). Zero booking commissions and direct bank payouts.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/owner/signup?venue=${encodeURIComponent(state.venueName || '')}&style=${encodeURIComponent(archetypeId)}&plan=annual`}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Launch My Turf Site <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/for-owners"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Owner Features
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
