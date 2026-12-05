'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

const useIsoLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

/**
 * Progressive-enhancement reveal: markup is visible in SSR/no-JS output.
 * Once mounted, off-screen elements are armed into a transition and revealed
 * by IntersectionObserver. `prefers-reduced-motion` disables the transition.
 */
function useReveal<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [state, setState] = React.useState<'idle' | 'hidden' | 'shown'>('idle');

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setState('shown');
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight - 40) {
      // Above-the-fold content is already the LCP candidate. Keep it painted
      // instead of hiding it after hydration just to replay an entrance.
      setState('shown');
      return;
    }
    setState('hidden');
    const fallback = window.setTimeout(() => setState('shown'), 1600);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          window.clearTimeout(fallback);
          setState('shown');
          io.disconnect();
        }
      },
      { rootMargin: '-40px 0px -40px 0px' }
    );
    io.observe(el);
    return () => {
      window.clearTimeout(fallback);
      io.disconnect();
    };
  }, []);

  return { ref, state };
}

const animClass = (state: 'idle' | 'hidden' | 'shown') =>
  state === 'idle'
    ? ''
    : cn(
        'transition-all duration-700 will-change-transform',
        state === 'hidden' ? 'translate-y-6 opacity-0' : 'translate-y-0 opacity-100'
      );

export function Reveal({
  children,
  className = '',
  delay = 0,
  once = true,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  once?: boolean;
}) {
  void once;
  const { ref, state } = useReveal<HTMLDivElement>();
  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay * 70}ms` } : undefined}
      className={cn('reveal-anim', animClass(state), className)}
    >
      {children}
    </div>
  );
}

export function Stagger({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('stagger', className)}>{children}</div>;
}

export function StaggerItem({ children, className }: { children: React.ReactNode; className?: string }) {
  const { ref, state } = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cn('reveal-anim', animClass(state), className)}>
      {children}
    </div>
  );
}
