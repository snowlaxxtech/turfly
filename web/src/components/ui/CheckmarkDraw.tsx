import { cn } from '@/lib/utils';

export interface CheckmarkDrawProps {
  className?: string;
  size?: number;
  strokeWidth?: number;
  /** Optional tone preset for SVG stroke color. */
  tone?: 'primary' | 'emerald' | 'amber' | 'current';
}

const TONE_CLASS: Record<NonNullable<CheckmarkDrawProps['tone']>, string> = {
  primary: 'text-primary',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-400',
  current: 'text-current',
};

/**
 * Animated SVG stroke-draw checkmark circle for payment, booking, and check-in
 * confirmation states. Honors `prefers-reduced-motion: reduce` via CSS.
 */
export function CheckmarkDraw({
  className,
  size = 32,
  strokeWidth = 2.4,
  tone = 'current',
}: CheckmarkDrawProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn('bt-check-draw shrink-0', TONE_CLASS[tone], className)}
    >
      <circle
        cx="14"
        cy="14"
        r="11.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        className="bt-check-circle"
      />
      <path
        d="M8.75 14.35L12.35 17.95L19.45 10.65"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="bt-check-tick"
      />
    </svg>
  );
}
