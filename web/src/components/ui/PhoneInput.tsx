'use client';

import * as React from 'react';
import {
  COUNTRY_PHONE_RULES,
  type PhoneCountryCode,
} from '@/lib/validation/inputs';
import { cn } from '@/lib/utils';

export interface PhoneInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  countryCode?: string;
  country?: PhoneCountryCode;
  onCountryChange?: (country: PhoneCountryCode) => void;
  showCountrySelector?: boolean;
}

export const PhoneInput = React.forwardRef<HTMLInputElement, PhoneInputProps>(
  (
    {
      className,
      countryCode,
      country = 'IN',
      onCountryChange,
      showCountrySelector = false,
      id,
      maxLength,
      ...props
    },
    ref,
  ) => {
    const rule = COUNTRY_PHONE_RULES[country] ?? COUNTRY_PHONE_RULES.IN;
    const dial = countryCode || rule.dialCode;

    return (
      <div
        className={cn(
          'flex h-11 w-full items-center rounded-xl border border-input bg-background shadow-sm transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/35',
          className,
        )}
      >
        {showCountrySelector && onCountryChange ? (
          <select
            aria-label="Country dial code"
            value={country}
            onChange={(event) => onCountryChange(event.target.value as PhoneCountryCode)}
            className="h-full border-r border-input bg-transparent px-2 text-xs font-bold text-muted-foreground outline-none"
          >
            {Object.values(COUNTRY_PHONE_RULES).map((item) => (
              <option key={item.code} value={item.code} className="bg-card text-foreground">
                {item.code} {item.dialCode}
              </option>
            ))}
          </select>
        ) : (
          <span
            className="grid h-full place-items-center border-r border-input px-3 text-sm font-bold text-muted-foreground"
            aria-hidden
          >
            {dial}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={maxLength ?? rule.maxDigits}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-foreground tabular-nums outline-none placeholder:text-muted-foreground/70 sm:text-sm"
          {...props}
        />
      </div>
    );
  },
);
PhoneInput.displayName = 'PhoneInput';
