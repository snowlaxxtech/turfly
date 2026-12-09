'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, LayoutDashboard, Smartphone } from 'lucide-react';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';

export interface FloodlitParallaxHeroProps {
  titleLine1: string;
  titleLine2: string;
  titleAccent: string;
  monthlyPrice: string;
}

export function FloodlitParallaxHero({
  titleLine1,
  titleLine2,
  titleAccent,
  monthlyPrice,
}: FloodlitParallaxHeroProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const mediaRef = React.useRef<HTMLDivElement>(null);
  const darkenRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const section = sectionRef.current;
    const media = mediaRef.current;
    const darken = darkenRef.current;
    if (!section || !media || !darken) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      media.style.transform = 'scale(1.02) translate3d(0, 0, 0)';
      darken.style.opacity = '0.12';
      return;
    }

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      const height = Math.max(rect.height, 1);
      // 0 at top of page -> 1 as hero exits the viewport
      const progress = Math.min(1, Math.max(0, -rect.top / height));
      const scale = 1.02 + progress * 0.14;
      const translateY = progress * 38;
      const extraDark = 0.06 + progress * 0.64;

      media.style.transform = `scale(${scale.toFixed(4)}) translate3d(0, ${translateY.toFixed(1)}px, 0)`;
      darken.style.opacity = extraDark.toFixed(3);
    };

    const scheduleUpdate = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="hero-floodlit"
      className="relative isolate overflow-hidden bg-[#060E1A] text-white"
    >
      {/* Parallax Zoom Backdrop Layer */}
      <div
        ref={mediaRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 will-change-transform"
        style={{ transform: 'scale(1.02) translate3d(0, 0, 0)' }}
      >
        <Image
          src="/brand/hero-floodlit-turf.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          quality={88}
          className="object-cover object-[center_62%]"
        />
      </div>

      {/* Permanent Stadium Contrast Scrim (keeps white copy razor sharp at scroll=0) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 13, 25, 0.72) 0%, rgba(7, 16, 30, 0.56) 48%, rgba(6, 13, 25, 0.88) 100%)',
        }}
      />

      {/* Dynamic Scroll-Darken Overlay Layer */}
      <div
        ref={darkenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#050B16] will-change-[opacity]"
        style={{ opacity: 0.06 }}
      />

      {/* Hero Foreground Content */}
      <div className="container-wide relative z-10 flex min-h-[500px] flex-col items-center justify-center py-14 text-center sm:min-h-[580px] sm:py-20 lg:min-h-[640px] lg:py-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0A1426]/70 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 backdrop-blur-md">
          <span className="size-2 rounded-full bg-[#24C760]" aria-hidden />
          {monthlyPrice}/month flat · 0% booking commission
        </span>

        <h1 className="mt-5 max-w-3xl font-display text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.035em] text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)] min-[375px]:text-[2.45rem] sm:text-5xl lg:text-[3.85rem]">
          {titleLine1} {titleLine2}
          <span className="mt-1.5 block font-serif font-normal italic text-[#4ADE80]">
            {titleAccent}
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-[15px] leading-7 text-slate-200 sm:text-lg sm:leading-8">
          Your own mobile booking website, live walk-in synced calendar, and direct UPI payouts
          straight to your bank.
        </p>

        {/* Primary Conversion Action + Direct Live Demo Shortcuts */}
        <div className="mt-7 flex w-full max-w-sm flex-col items-center gap-3 sm:mt-8 sm:max-w-none">
          <TrackedCtaLink
            href="/owner/signup"
            event="cta_get_turf_online"
            location="hero_primary"
            size="lg"
            className="min-h-12 w-full rounded-xl bg-[#16A34A] px-7 text-[15px] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(22,163,74,0.75)] hover:bg-[#15803D] sm:w-auto"
          >
            Create Your Turf Site <ArrowRight className="size-4" aria-hidden />
          </TrackedCtaLink>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:justify-center sm:gap-3">
            <Link
              href="/demo/console"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/[0.15] sm:px-4 sm:text-sm"
            >
              <LayoutDashboard className="size-3.5 text-[#4ADE80]" aria-hidden />
              <span>Owner Console</span>
            </Link>
            <Link
              href="/demo-website"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/[0.15] sm:px-4 sm:text-sm"
            >
              <Smartphone className="size-3.5 text-[#4ADE80]" aria-hidden />
              <span>Live Site Preview</span>
            </Link>
          </div>
        </div>

        <p className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-300 sm:text-sm">
          <span className="font-semibold text-white tabular-nums">{monthlyPrice}/month flat</span>
          <span aria-hidden>·</span>
          <span>No booking commissions</span>
          <span aria-hidden>·</span>
          <span>Go live in 2-3 hours</span>
        </p>
      </div>
    </section>
  );
}
