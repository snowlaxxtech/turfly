'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CountdownRingProps {
  seconds?: number;
  deadline?: number;
  label?: string;
  className?: string;
  size?: number;
  autoStart?: boolean;
  tone?: 'neutral' | 'warning' | 'danger';
  onExpire?: () => void;
}

function secondsUntil(deadline: number): number {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function CountdownRing({
  seconds = 0,
  deadline,
  label = 'Hold expires in',
  className,
  size = 56,
  autoStart = true,
  tone,
  onExpire,
}: CountdownRingProps) {
  const total = React.useMemo(
    () => Math.max(1, deadline ? secondsUntil(deadline) : Math.floor(seconds)),
    [deadline, seconds]
  );
  const [remaining, setRemaining] = React.useState(() =>
    Math.max(0, deadline ? secondsUntil(deadline) : Math.floor(seconds))
  );

  React.useEffect(() => {
    setRemaining(Math.max(0, deadline ? secondsUntil(deadline) : Math.floor(seconds)));
    if (!autoStart) return;
    const interval = window.setInterval(() => {
      setRemaining((value) =>
        deadline ? secondsUntil(deadline) : Math.max(0, value - 1)
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [autoStart, deadline, seconds]);

  const expiredRef = React.useRef(false);
  React.useEffect(() => {
    if (remaining > 0) {
      expiredRef.current = false;
      return;
    }
    if (!expiredRef.current) {
      expiredRef.current = true;
      onExpire?.();
    }
  }, [remaining, onExpire]);

  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, remaining / total));
  const activeTone = tone || (remaining <= 120 ? 'warning' : 'neutral');
  const minutes = Math.floor(remaining / 60).toString().padStart(2, '0');
  const rest = (remaining % 60).toString().padStart(2, '0');

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth="4" className="text-border" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            className={cn(
              'transition-[stroke-dashoffset,color] duration-500 ease-out motion-reduce:transition-none',
              activeTone === 'warning' && 'text-amber-600 dark:text-amber-400',
              activeTone === 'danger' && 'text-destructive',
              activeTone === 'neutral' && 'text-primary'
            )}
          />
        </svg>
        <span className="absolute text-[10px] font-black tabular-nums text-foreground">
          {minutes}:{rest}
        </span>
      </span>
      <span className="text-[10px] font-semibold leading-tight text-muted-foreground">
        {label}
        <span className="sr-only"> {minutes} minutes {rest} seconds</span>
      </span>
    </div>
  );
}
