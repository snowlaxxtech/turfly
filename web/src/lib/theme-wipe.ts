'use client';

import { flushSync } from 'react-dom';

/**
 * Switches theme with a slow, noticeable circular View Transitions wipe expanding
 * from the clicked control, synchronizing DOM classes immediately so the browser
 * captures accurate before/after snapshots. Falls back to a smooth CSS color
 * transition on browsers without View Transitions, or instant switch when reduced
 * motion is preferred.
 */
export function applyThemeWithWipe(
  setTheme: (nextTheme: string) => void,
  nextTheme: 'light' | 'dark' | 'system' | string,
  originElement?: HTMLElement | null
): void {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startVt =
    typeof document !== 'undefined'
      ? (
          document as Document & {
            startViewTransition?: (cb: () => void) => {
              ready: Promise<void>;
              finished: Promise<void>;
            };
          }
        ).startViewTransition
      : undefined;

  if (reducedMotion) {
    setTheme(nextTheme);
    return;
  }

  const syncDomAndState = () => {
    const root = document.documentElement;
    const isDark =
      nextTheme === 'dark' ||
      (nextTheme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    root.classList.remove('light', 'dark');
    root.classList.add(isDark ? 'dark' : 'light');
    root.style.colorScheme = isDark ? 'dark' : 'light';
    flushSync(() => {
      setTheme(nextTheme);
    });
  };

  if (!startVt) {
    const root = document.documentElement;
    root.classList.add('theme-wiping-fallback');
    syncDomAndState();
    window.setTimeout(() => {
      root.classList.remove('theme-wiping-fallback');
    }, 950);
    return;
  }

  const rect = originElement?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
  const y = rect ? rect.top + rect.height / 2 : 32;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = startVt.call(document, syncDomAndState);

  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${maxRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 900,
          easing: 'cubic-bezier(0.37, 0, 0.22, 1)',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {
      // Ignore transition cancellation when user toggles rapidly.
    });
}
