'use client';

import * as React from 'react';
import type { SiteColorMode } from '@/lib/venue-site/types';
import type { SiteModePreference } from '@/lib/venue-site/theme';

export interface SiteModeContextValue {
  preference: SiteModePreference;
  resolvedMode: SiteColorMode;
  setPreference: (preference: SiteModePreference) => void;
}

const SiteModeContext = React.createContext<SiteModeContextValue | null>(null);

export function SiteModeProvider({
  value,
  children,
}: {
  value: SiteModeContextValue;
  children: React.ReactNode;
}) {
  return <SiteModeContext.Provider value={value}>{children}</SiteModeContext.Provider>;
}

export function useSiteMode(): SiteModeContextValue | null {
  return React.useContext(SiteModeContext);
}
