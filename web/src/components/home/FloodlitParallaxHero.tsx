'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, IndianRupee, MessageCircle, ShieldCheck, Smartphone } from 'lucide-react';
import { WhatsAppActionButton } from '@/components/common/WhatsAppAction';
import { brandWhatsAppHref, BRAND_CONFIG } from '@/config/brand';

export interface FloodlitParallaxHeroProps {
  titleLine1?: string;
  titleLine2?: string;
  titleAccent?: string;
  monthlyPrice: string;
}

export function FloodlitParallaxHero({ monthlyPrice }: FloodlitParallaxHeroProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const mediaRef = React.useRef<HTMLDivElement>(null);
  const darkenRef = React.useRef<HTMLDivElement>(null);
  const waUrl = brandWhatsAppHref('Hi BookTurfly, I want to see a demo for my turf.');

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
      const progress = Math.min(1, Math.max(0, -rect.top / height));
      const scale = 1.02 + progress * 0.12;
      const translateY = progress * 32;
      const extraDark = 0.08 + progress * 0.6;

      media.style.transform = `scale(${scale.toFixed(4)}) translate3d(0, ${translateY.toFixed(1)}px, 0)`;
      darken.style.opacity = extraDark.toFixed(3);
    };

    const scheduleUpdate = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(updateParallax);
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
      <div
        ref={mediaRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 will-change-transform"
        style={{ transform: 'scale(1.02) translate3d(0, 0, 0)' }}
      >
        <Image
          src="/brand/hero-floodlit-turf.jpg"
          alt="Floodlit Indian football and box cricket sports turf at night"
          title="Floodlit Indian sports turf on BookTurfly"
          width={1600}
          height={900}
          priority
          sizes="100vw"
          quality={80}
          className="h-full w-full object-cover object-[center_62%]"
        />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 13, 25, 0.78) 0%, rgba(7, 16, 30, 0.68) 48%, rgba(6, 13, 25, 0.92) 100%)',
        }}
      />

      <div
        ref={darkenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#050B16] will-change-[opacity]"
        style={{ opacity: 0.08 }}
      />

      <div className="container-wide relative z-10 grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:py-20">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0A1426]/80 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 backdrop-blur-md">
            <span className="size-2 rounded-full bg-[#24C760]" aria-hidden />
            {BRAND_CONFIG.showPublicPricing
              ? `${monthlyPrice}/month flat · 0% booking commission`
              : 'Custom rates on onboarding · 0% booking commission'}
          </span>

          <h1 className="mt-4 font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.035em] text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)] min-[375px]:text-[2.25rem] sm:text-5xl lg:text-[3.4rem]">
            Your Turf&apos;s Own Website &amp;{' '}
            <span className="font-serif font-normal italic text-[#4ADE80]">
              Zero-Leakage Booking Desk.
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-6 text-slate-200 sm:text-lg sm:leading-7 lg:mx-0">
            Direct UPI payouts, caretaker cash tracking, and automated WhatsApp alerts built for Indian sports turfs.
          </p>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start">
            <Link
              href="#live-preview"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-6 text-[15px] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(22,163,74,0.75)] transition-colors hover:bg-[#15803D]"
            >
              See Your Turf Demo <ArrowRight className="size-4" aria-hidden />
            </Link>

            <WhatsAppActionButton
              href={waUrl}
              location="hero_floodlit"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/[0.15]"
            >
              <MessageCircle className="size-4 text-[#4ADE80]" aria-hidden />
              WhatsApp Us
            </WhatsAppActionButton>
          </div>

          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-300 lg:justify-start">
            <span className="font-semibold text-white tabular-nums">{monthlyPrice}/mo flat</span>
            <span aria-hidden>·</span>
            <span>{BRAND_CONFIG.holdDurationMinutes}-min UPI slot holds</span>
            <span aria-hidden>·</span>
            <span>Go live in 2-3 hours</span>
          </p>
        </div>

        {/* Compact Phone Mockup Card (Responsive on mobile + desktop) */}
        <div className="mx-auto w-full max-w-[330px] rounded-[28px] border border-white/15 bg-[#0B1526]/90 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-[#16A34A]/20 text-[#4ADE80]">
                <Smartphone className="size-4" aria-hidden />
              </span>
              <div className="text-left">
                <p className="text-xs font-bold text-white">yourturf.bookturfly.in</p>
                <p className="text-[10px] text-emerald-300">Open Now · Live Slots</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
              0% Fee
            </span>
          </div>

          <div className="mt-3 space-y-2 text-left">
            <div className="flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2.5">
              <div>
                <p className="text-xs font-bold text-white">7:00 PM - 8:00 PM · Pitch A</p>
                <p className="text-[11px] text-emerald-200">35% UPI Advance · ₹490 paid</p>
              </div>
              <CheckCircle2 className="size-4 shrink-0 text-[#4ADE80]" aria-hidden />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
              <div>
                <p className="text-xs font-bold text-white">8:00 PM - 9:00 PM · Walk-in</p>
                <p className="text-[11px] text-slate-300">Balance cash due: ₹910</p>
              </div>
              <IndianRupee className="size-4 shrink-0 text-amber-300" aria-hidden />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-[#07101E] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <ShieldCheck className="size-3.5 text-[#4ADE80]" aria-hidden />
              Nightly EOD WhatsApp Alert
            </span>
            <span className="font-mono text-[10px] font-bold text-[#4ADE80]">11:45 PM</span>
          </div>
        </div>
      </div>
    </section>
  );
}
