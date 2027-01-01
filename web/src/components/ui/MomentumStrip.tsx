'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface MomentumStripProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  ariaLabel?: string;
}

/**
 * Horizontal scroll strip with iOS-style momentum inertia and damped edge
 * rubber-banding when dragged past the start or end boundaries on touch screens.
 */
export function MomentumStrip({
  children,
  className,
  innerClassName,
  ariaLabel,
}: MomentumStripProps) {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const touchStartX = React.useRef<number | null>(null);
  const pullOffset = React.useRef(0);

  const resetPull = () => {
    pullOffset.current = 0;
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = 'translate3d(0px, 0, 0)';
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) return;
    touchStartX.current = event.touches[0].clientX;
    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
    }
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    const track = trackRef.current;
    if (!el || !track || touchStartX.current === null || event.touches.length !== 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dx = event.touches[0].clientX - touchStartX.current;
    const atStart = el.scrollLeft <= 1;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;

    if ((atStart && dx > 0) || (atEnd && dx < 0)) {
      const damped = Math.max(-28, Math.min(28, dx * 0.28));
      pullOffset.current = damped;
      track.style.transform = `translate3d(${damped}px, 0, 0)`;
    } else if (pullOffset.current !== 0) {
      pullOffset.current = 0;
      track.style.transform = 'translate3d(0px, 0, 0)';
    }
  };

  return (
    <div
      ref={scrollerRef}
      aria-label={ariaLabel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        touchStartX.current = null;
        if (pullOffset.current !== 0) resetPull();
      }}
      onTouchCancel={() => {
        touchStartX.current = null;
        if (pullOffset.current !== 0) resetPull();
      }}
      className={cn('no-scrollbar bt-momentum-scroll overflow-x-auto', className)}
    >
      <div ref={trackRef} className={cn('will-change-transform', innerClassName)}>
        {children}
      </div>
    </div>
  );
}
