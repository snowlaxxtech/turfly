'use client';

import * as React from 'react';
import Link from 'next/link';
import { type VariantProps } from 'class-variance-authority';
import { buttonVariants } from '@/components/ui/Button';
import { pushDataLayerEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';

export type HomeGaEvent =
  | 'cta_get_turf_online'
  | 'cta_start_monthly'
  | 'cta_start_annual'
  | 'demo_website_opened'
  | 'whatsapp_cta_clicked';

export function trackHomeEvent(event: HomeGaEvent, location: string): void {
  if (typeof window === 'undefined') return;
  if (event === 'whatsapp_cta_clicked') {
    pushDataLayerEvent('whatsapp_cta_clicked', { location });
  } else if (event === 'demo_website_opened') {
    pushDataLayerEvent('demo_turf_created', { location });
  } else {
    pushDataLayerEvent('signup_started', { location, action: event });
  }
  const gtag = window.gtag;
  if (typeof gtag !== 'function') return;
  try {
    gtag('event', event, {
      event_category: 'homepage_cta',
      event_label: location,
    });
  } catch {
    // Ignore analytics errors so navigation is never interrupted.
  }
}

export function TrackedCtaLink({
  href,
  event,
  location,
  variant = 'default',
  size = 'lg',
  className,
  children,
}: {
  href: string;
  event: HomeGaEvent;
  location: string;
  variant?: VariantProps<typeof buttonVariants>['variant'];
  size?: VariantProps<typeof buttonVariants>['size'];
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={() => trackHomeEvent(event, location)}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {children}
    </Link>
  );
}
