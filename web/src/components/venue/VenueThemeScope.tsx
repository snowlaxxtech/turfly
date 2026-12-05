import type { CSSProperties, ReactNode } from 'react';
import { getVenueTheme, parseVenueBranding, type VenueThemeId } from '@/lib/venue-theme';
import { cn } from '@/lib/utils';

export interface VenueThemeScopeProps {
  branding?: unknown;
  theme?: VenueThemeId | null;
  accent?: string | null;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function VenueThemeScope({
  branding,
  theme,
  accent,
  children,
  className,
  style,
}: VenueThemeScopeProps) {
  const parsed = parseVenueBranding(branding);
  const resolved = getVenueTheme({
    ...parsed,
    theme: theme ?? parsed.theme,
    accent: accent ?? parsed.accent,
  });
  const cssVars = resolved.cssVars as unknown as CSSProperties;

  return (
    <div
      data-venue-theme={resolved.themeId}
      data-venue-mode={resolved.mode}
      data-venue-layout={resolved.branding.layout}
      className={cn(
        'venue-theme-scope bg-background text-foreground transition-colors duration-300 ease-out motion-reduce:transition-none',
        resolved.mode === 'dark' && 'dark',
        className,
      )}
      style={{ colorScheme: resolved.mode, ...cssVars, ...style }}
    >
      {children}
    </div>
  );
}
