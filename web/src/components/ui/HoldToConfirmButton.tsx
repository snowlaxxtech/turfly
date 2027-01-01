'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface HoldToConfirmButtonProps {
  children: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  holdMs?: number;
  disabled?: boolean;
  loading?: boolean;
  tone?: 'primary' | 'destructive' | 'amber';
  className?: string;
  holdHint?: string;
  ariaLabel?: string;
}

/**
 * Press-and-hold confirmation button preventing accidental mobile taps on
 * financial approvals or mass slot changes. Supports touch, pointer, and keyboard
 * hold (Space / Enter).
 */
export function HoldToConfirmButton({
  children,
  onConfirm,
  holdMs = 850,
  disabled = false,
  loading = false,
  tone = 'primary',
  className,
  holdHint = 'Hold to confirm',
  ariaLabel,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const rafRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number>(0);
  const completedRef = React.useRef(false);

  const cancelHold = React.useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  }, []);

  React.useEffect(() => () => cancelHold(), [cancelHold]);

  const startHold = React.useCallback(() => {
    if (disabled || loading || holding) return;
    completedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const ratio = Math.min(1, elapsed / holdMs);
      setProgress(ratio);
      if (ratio >= 1) {
        rafRef.current = null;
        completedRef.current = true;
        setHolding(false);
        setProgress(0);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(14);
          } catch {
            // ignore unsupported vibration API
          }
        }
        void onConfirm();
        return;
      }
      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [disabled, loading, holding, holdMs, onConfirm]);

  const toneStyles =
    tone === 'destructive'
      ? 'bg-destructive text-destructive-foreground border-destructive/40'
      : tone === 'amber'
        ? 'bg-amber-500 text-slate-950 border-amber-500/40'
        : 'bg-primary text-primary-foreground border-primary/40';

  const fillBg =
    tone === 'amber' ? 'bg-slate-950/20' : 'bg-white/25';

  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-label={ariaLabel}
      title={holdHint}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          cancelHold();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        'relative inline-flex min-h-11 select-none items-center justify-center gap-2 overflow-hidden rounded-xl border px-4 text-xs font-bold tracking-[-0.01em] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
        holding ? 'scale-[0.97]' : 'hover:opacity-95 active:scale-[0.97]',
        toneStyles,
        className
      )}
    >
      <span
        aria-hidden
        className={cn('pointer-events-none absolute inset-y-0 left-0', fillBg)}
        style={{
          width: `${Math.round(progress * 100)}%`,
          transition: holding ? 'none' : 'width 180ms ease-out',
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        {children}
      </span>
    </button>
  );
}
