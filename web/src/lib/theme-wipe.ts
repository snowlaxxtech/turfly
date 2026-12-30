'use client';

/**
 * Switches theme with a circular View Transitions reveal expanding from the
 * clicked control, falling back cleanly when unsupported or when reduced motion
 * is preferred.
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
            startViewTransition?: (cb: () => void) => { ready: Promise<void> };
          }
        ).startViewTransition
      : undefined;

  if (reducedMotion || !startVt) {
    setTheme(nextTheme);
    return;
  }

  const rect = originElement?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
  const y = rect ? rect.top + rect.height / 2 : 32;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = startVt.call(document, () => {
    setTheme(nextTheme);
  });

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
          duration: 460,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {
      // Ignore transition cancellation when user toggles rapidly.
    });
}
