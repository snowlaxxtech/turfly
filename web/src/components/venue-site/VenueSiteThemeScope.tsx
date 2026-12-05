'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import type { SiteConfig, SiteColorMode } from '@/lib/venue-site/types';
import {
  parseSiteModePreference,
  siteModeStorageKey,
  siteThemeCssText,
  type SiteModePreference,
} from '@/lib/venue-site/theme';
import { SiteModeProvider } from './site-mode-context';
import './venue-site-templates.css';

const useIsoLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

function readStoredPreference(key: string): SiteModePreference | null {
  try {
    return parseSiteModePreference(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function storedPreferenceScript(key: string): string {
  return `(function(){try{var s=document.currentScript;var el=s&&s.closest? s.closest('[data-venue-site-scope]'):null;if(!el)return;var v=localStorage.getItem(${JSON.stringify(key)});if(v!=='light'&&v!=='dark'&&v!=='system')return;var m=v==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):v;el.setAttribute('data-venue-mode',m);el.classList.toggle('dark',m==='dark');}catch(e){}})();`;
}

export function VenueSiteThemeScope({
  config,
  scopeId,
  children,
  className,
}: {
  config: SiteConfig;
  scopeId: string;
  children: React.ReactNode;
  className?: string;
}) {
  const storageKey = siteModeStorageKey(scopeId);
  const [preference, setPreferenceState] = React.useState<SiteModePreference>(() => {
    if (typeof window === 'undefined') return config.mode;
    return readStoredPreference(storageKey) ?? config.mode;
  });
  const [systemDark, setSystemDark] = React.useState(false);

  useIsoLayoutEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(media.matches);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedMode: SiteColorMode =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  const setPreference = React.useCallback(
    (next: SiteModePreference) => {
      setPreferenceState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        return;
      }
    },
    [storageKey],
  );

  const css = React.useMemo(() => siteThemeCssText(config, scopeId), [config, scopeId]);
  const contextValue = React.useMemo(
    () => ({ preference, resolvedMode, setPreference }),
    [preference, resolvedMode, setPreference],
  );

  return (
    <SiteModeProvider value={contextValue}>
      <div
        data-venue-site-scope
        data-venue-scope-id={scopeId}
        data-theme={config.templateId}
        data-venue-template={config.templateId}
        data-venue-palette={config.palette}
        data-venue-mode={resolvedMode}
        data-venue-hero-style={config.heroStyle}
        suppressHydrationWarning
        className={cn(
          'venue-site-theme min-h-screen bg-background font-sans text-foreground',
          resolvedMode === 'dark' && 'dark',
          className,
        )}
      >
        <script dangerouslySetInnerHTML={{ __html: storedPreferenceScript(storageKey) }} />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        {children}
      </div>
    </SiteModeProvider>
  );
}
