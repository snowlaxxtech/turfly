'use client';

import * as React from 'react';

export interface TypewriterPreloaderProps {
  mode?: 'platform' | 'venue';
  brandName?: string;
  tagline?: string;
  logoUrl?: string | null;
  accentColor?: string | null;
  minDurationMs?: number;
}

const DEFAULT_ACCENT = '#c9f16c';
const DEFAULT_VENUE_ACCENT = '#10B981';

function sanitizeAccent(color: string | null | undefined, fallback: string): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : fallback;
}

function brandMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  }
  return (words[0]?.slice(0, 2) || 'BT').toUpperCase();
}

/**
 * Immediate SSR-painted brand typewriter preloader overlay.
 *
 * Uses CSS keyframe reveal so typing starts on first HTML paint (no JS wait or
 * blank screen), runs for at least 2.6s while hydration, fonts, and page assets
 * settle in the background, and adapts cleanly to venue subdomains with the
 * turf's own logo, name, tagline, and "Powered by BookTurfly" footer pill.
 */
export function TypewriterPreloader({
  mode = 'platform',
  brandName = 'BookTurfly',
  tagline = 'Zero-commission turf bookings',
  logoUrl = null,
  accentColor = null,
  minDurationMs,
}: TypewriterPreloaderProps) {
  const effectiveDuration = minDurationMs ?? (mode === 'venue' ? 450 : 1200);
  const [visible, setVisible] = React.useState(true);
  const [fading, setFading] = React.useState(false);
  const [logoFailed, setLogoFailed] = React.useState(false);

  const safeTitle = brandName.trim() || 'BookTurfly';
  const safeTagline =
    tagline?.trim() ||
    (mode === 'venue' ? 'Instant slot availability and direct booking' : 'Zero-commission turf bookings');
  const accent = sanitizeAccent(
    accentColor,
    mode === 'venue' ? DEFAULT_VENUE_ACCENT : DEFAULT_ACCENT
  );
  const charSteps = Math.min(Math.max(safeTitle.length, 8), 32);
  const hasSafeLogo = Boolean(
    logoUrl &&
      !logoFailed &&
      (/^https?:\/\//i.test(logoUrl) || logoUrl.startsWith('/'))
  );

  React.useEffect(() => {
    const seenKey = `turfly.preloader.seen.${mode}.${safeTitle.toLowerCase().slice(0, 32)}`;
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setVisible(false);
        return;
      }
      if (mode === 'venue' && window.sessionStorage.getItem(seenKey) === '1') {
        setVisible(false);
        return;
      }
      window.sessionStorage.setItem(seenKey, '1');
    } catch {
      // Ignore storage or matchMedia errors in restricted browsers.
    }

    let minElapsed = false;
    let windowLoaded = document.readyState === 'complete' || mode === 'venue';
    let dismissed = false;
    let fadeTimer: number | undefined;

    const tryDismiss = () => {
      if (dismissed || !minElapsed || !windowLoaded) return;
      dismissed = true;
      setFading(true);
      fadeTimer = window.setTimeout(() => setVisible(false), 300);
    };

    const minTimer = window.setTimeout(() => {
      minElapsed = true;
      tryDismiss();
    }, effectiveDuration);

    const onLoad = () => {
      windowLoaded = true;
      tryDismiss();
    };
    if (!windowLoaded) {
      window.addEventListener('load', onLoad, { once: true });
    }

    const failsafeTimer = window.setTimeout(() => {
      minElapsed = true;
      windowLoaded = true;
      tryDismiss();
    }, Math.max(effectiveDuration + 550, 1100));

    return () => {
      window.removeEventListener('load', onLoad);
      window.clearTimeout(minTimer);
      window.clearTimeout(failsafeTimer);
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
    };
  }, [effectiveDuration, mode, safeTitle]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#041d14] px-6 text-[#f7f5f0] transition-opacity duration-500 ease-out ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Ambient radial glow matching the brand or venue accent */}
      <div
        className="pointer-events-none absolute h-72 w-72 rounded-full opacity-20 blur-3xl sm:h-96 sm:w-96"
        style={{ backgroundColor: accent }}
      />

      <div className="relative flex max-w-lg flex-col items-center text-center">
        {hasSafeLogo && logoUrl ? (
          <div className="mb-4 flex size-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-1.5 shadow-lg sm:size-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt=""
              onError={() => setLogoFailed(true)}
              className="h-full w-full rounded-xl object-contain"
            />
          </div>
        ) : (
          <div
            className="mb-4 grid size-14 place-items-center rounded-2xl font-display text-lg font-black text-[#041d14] shadow-lg sm:size-16 sm:text-xl"
            style={{ backgroundColor: accent }}
          >
            {mode === 'venue' ? brandMonogram(safeTitle) : 'B'}
          </div>
        )}

        <div className="flex max-w-[calc(100vw-3rem)] items-center justify-center gap-1">
          <p
            className="bt-typewriter-text inline-block font-display text-3xl font-bold leading-tight tracking-[-0.04em] sm:text-5xl"
            style={{ '--bt-chars': String(charSteps) } as React.CSSProperties}
          >
            {safeTitle}
          </p>
          <span
            className="bt-cursor inline-block h-7 w-[3px] shrink-0 rounded-full sm:h-10"
            style={{ backgroundColor: accent }}
          />
        </div>

        <p className="bt-tagline-reveal mt-3 max-w-xs text-xs font-medium leading-relaxed text-[#f5f2ea]/75 sm:max-w-md sm:text-sm">
          {safeTagline}
        </p>

        <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-white/12 sm:w-64">
          <div
            className="bt-progress-bar h-full w-full rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
      </div>

      {mode === 'venue' ? (
        <div className="bt-powered-reveal absolute bottom-7 pb-[env(safe-area-inset-bottom)]">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-[11px] font-semibold tracking-wide text-[#f5f2ea]/80 backdrop-blur-md">
            <span
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: accent }}
            />
            Powered by BookTurfly
          </span>
        </div>
      ) : null}
    </div>
  );
}
