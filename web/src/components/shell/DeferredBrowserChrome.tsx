'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Toaster } from '@/components/ui/sonner';

const DeferredPwaRegistration = dynamic(
  () => import('@/components/pwa/PwaRegistration').then((module) => module.PwaRegistration),
  { ssr: false }
);

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function DeferredBrowserChrome() {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const idleWindow = window as IdleWindow;
    if (idleWindow.requestIdleCallback) {
      const id = idleWindow.requestIdleCallback(() => setReady(true), { timeout: 2_000 });
      return () => idleWindow.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setReady(true), 1_200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <Toaster />
      {ready ? <DeferredPwaRegistration /> : null}
    </>
  );
}
