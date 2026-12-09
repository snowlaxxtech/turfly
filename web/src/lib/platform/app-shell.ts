'use client';

import * as React from 'react';

type CapacitorGlobal = {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => 'ios' | 'android' | 'web';
  };
};

/**
 * Detects whether BookTurfly is running inside a packaged Capacitor iOS/Android
 * native wrapper or installed standalone PWA so future app builds automatically
 * adapt spacing, hide browser-install prompts, and feel 100% native.
 */
export function getRuntimePlatform(): 'ios-native' | 'android-native' | 'pwa' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const cap = (window as unknown as CapacitorGlobal).Capacitor;
  if (cap?.isNativePlatform?.()) {
    const plat = cap.getPlatform?.();
    if (plat === 'ios') return 'ios-native';
    if (plat === 'android') return 'android-native';
  }
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) return 'pwa';
  return 'web';
}

export function useRuntimePlatform() {
  const [platform, setPlatform] = React.useState<'ios-native' | 'android-native' | 'pwa' | 'web'>('web');

  React.useEffect(() => {
    setPlatform(getRuntimePlatform());
  }, []);

  return {
    platform,
    isNative: platform === 'ios-native' || platform === 'android-native',
    isAppLike: platform !== 'web',
  };
}
