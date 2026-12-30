'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface NumberOdometerProps {
  /** Pre-formatted display string or number (e.g. "₹1,499", 42, "85%"). */
  value: string | number;
  className?: string;
  /** Roll digits up from zero when the element enters the DOM. Default true. */
  animateOnMount?: boolean;
  durationMs?: number;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/**
 * Crisp mechanical-reel number odometer.
 * Keeps `₹`, `,`, `.`, `%`, and text static while smoothly rolling `0-9` digits
 * vertically with `tabular-nums` and zero hydration mismatch.
 */
export function NumberOdometer({
  value,
  className,
  animateOnMount = true,
  durationMs = 560,
}: NumberOdometerProps) {
  const text = String(value);
  const [ready, setReady] = React.useState(!animateOnMount);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setReducedMotion(true);
      setReady(true);
      return;
    }
    if (!animateOnMount) {
      setReady(true);
      return;
    }
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => setReady(true));
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [animateOnMount]);

  if (reducedMotion) {
    return <span className={cn('inline-block tabular-nums', className)}>{text}</span>;
  }

  return (
    <span
      className={cn('inline-flex items-baseline whitespace-pre tabular-nums leading-none', className)}
      aria-label={text}
    >
      {Array.from(text).map((char, idx) => {
        if (char < '0' || char > '9') {
          return (
            <span key={`s-${idx}-${char}`} aria-hidden="true">
              {char}
            </span>
          );
        }
        const digit = ready ? Number(char) : 0;
        const stepDelay = Math.min(idx * 28, 160);
        return (
          <span
            key={`d-${idx}`}
            aria-hidden="true"
            className="relative inline-block h-[1.08em] overflow-hidden align-baseline"
          >
            <span
              className="flex flex-col will-change-transform"
              style={{
                transform: `translate3d(0, -${digit * 10}%, 0)`,
                transition: `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${stepDelay}ms`,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1.08em] leading-[1.08em]">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
