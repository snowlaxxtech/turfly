'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { trackHomeEvent } from '@/components/home/HomeTrackers';
import { cn } from '@/lib/utils';

export function StickyMobileCtaBar({ whatsappUrl }: { whatsappUrl: string | null }) {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const updateVisibility = () => {
      const hero = document.getElementById('hero-floodlit');
      if (!hero) {
        setVisible(window.scrollY > 360);
        return;
      }
      const rect = hero.getBoundingClientRect();
      setVisible(rect.bottom < 100);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, []);

  return (
    <div
      aria-label="Quick mobile actions"
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-16px_rgba(15,23,42,0.28)] backdrop-blur-xl transition-all duration-200 md:hidden',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
      )}
    >
      <div className="mx-auto flex max-w-lg items-center gap-2.5">
        <Link
          href="/owner/signup"
          onClick={() => trackHomeEvent('cta_get_turf_online', 'sticky_mobile_bar')}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 active:scale-[0.99]"
        >
          Create Turf Site <ArrowRight className="size-3.5 shrink-0" aria-hidden />
        </Link>

        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with BookTurfly on WhatsApp"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 text-xs font-bold text-foreground transition-colors hover:bg-muted active:scale-[0.99]"
          >
            <MessageCircle className="size-4 text-primary" aria-hidden />
            <span>WhatsApp</span>
          </a>
        ) : null}
      </div>
    </div>
  );
}
