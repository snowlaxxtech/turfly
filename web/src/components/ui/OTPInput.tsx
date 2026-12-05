'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface OTPInputProps {
  length?: number;
  value?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function OTPInput({
  length = 6,
  value,
  onChange,
  onComplete,
  label = 'One-time password',
  disabled,
  className,
}: OTPInputProps) {
  const [internal, setInternal] = React.useState('');
  const current = value ?? internal;
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);

  const commit = (next: string) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
    if (next.length === length) onComplete?.(next);
  };

  const setDigit = (index: number, digit: string) => {
    const clean = digit.replace(/\D/g, '').slice(-1);
    const digits = current.padEnd(length, ' ').split('');
    digits[index] = clean || ' ';
    const next = digits.join('').replace(/\s/g, '');
    commit(next);
    if (clean && index < length - 1) refs.current[index + 1]?.focus();
  };

  return (
    <fieldset className={cn('min-w-0', className)} disabled={disabled}>
      <legend className="sr-only">{label}</legend>
      <div className="flex gap-1.5 sm:gap-2" onPaste={(event) => {
        const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
        if (!pasted) return;
        event.preventDefault();
        commit(pasted);
        refs.current[Math.min(pasted.length, length) - 1]?.focus();
      }}>
        {Array.from({ length }, (_, index) => (
          <input
            key={index}
            ref={(node) => { refs.current[index] = node; }}
            value={current[index] || ''}
            onChange={(event) => setDigit(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !current[index] && index > 0) {
                event.preventDefault();
                refs.current[index - 1]?.focus();
              }
              if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
              if (event.key === 'ArrowRight' && index < length - 1) refs.current[index + 1]?.focus();
            }}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            pattern="[0-9]*"
            maxLength={1}
            aria-label={`${label}, digit ${index + 1} of ${length}`}
            className="h-12 w-full min-w-0 rounded-xl border border-input bg-background text-center font-display text-lg font-bold tabular-nums text-foreground shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/35 disabled:opacity-50"
          />
        ))}
      </div>
    </fieldset>
  );
}
