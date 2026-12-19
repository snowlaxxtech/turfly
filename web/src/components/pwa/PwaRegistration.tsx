'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

function isServiceWorkerAllowed() {
  if (typeof window === 'undefined' || !window.isSecureContext) return false;
  if (!('serviceWorker' in navigator)) return false;
  if (process.env.NODE_ENV !== 'production') return false;

  const host = window.location.hostname;
  return (
    host !== 'localhost' &&
    host !== '127.0.0.1' &&
    host !== '[::1]' &&
    host !== '::1' &&
    !host.endsWith('.local')
  );
}

/**
 * Registers the offline service worker and offers the install prompt.
 * Connectivity state stays silent: the browser already reports offline, and a
 * floating status pill covers booking actions on small screens.
 */
export function PwaRegistration() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const path = window.location.pathname;
    if (
      path.startsWith('/checkout') ||
      path.startsWith('/b/') ||
      path.startsWith('/auth') ||
      path.startsWith('/pass')
    ) {
      return;
    }

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isServiceWorkerAllowed()) return;

    let cancelled = false;
    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        await navigator.serviceWorker.ready;
        if (!cancelled) void registration.update().catch(() => undefined);
      } catch (error) {
        console.warn('[turfly] Service worker registration failed.', error);
      }
    };

    void register();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch (error) {
      console.warn('[turfly] Install prompt failed.', error);
    } finally {
      setInstallPrompt(null);
    }
  };

  const canInstall = Boolean(installPrompt) && !isInstalled;

  if (!canInstall) return null;

  return (
    <div className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-[60] lg:bottom-5 lg:left-5">
      <Button
        type="button"
        variant="premium"
        size="sm"
        onClick={handleInstall}
        className="pointer-events-auto rounded-full pl-3 pr-4 shadow-lift motion-reduce:transition-none"
      >
        <Download aria-hidden />
        Install app
      </Button>
    </div>
  );
}
