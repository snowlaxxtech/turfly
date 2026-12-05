'use client';

import * as React from 'react';
import { Share, X } from 'lucide-react';
import { dismissInstallHint, installHintDismissed } from './storage';

export function InstallHint() {
  const [visible, setVisible] = React.useState(false);
  const [ios, setIos] = React.useState(false);

  React.useEffect(() => {
    if (installHintDismissed()) return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setVisible(true);
  }, []);

  if (!visible) return null;

  return (
    <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-background p-3 text-left">
      <Share className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 text-[11px] leading-5 text-muted-foreground">
        {ios
          ? 'Keep this pass handy: tap Share, then Add to Home Screen.'
          : 'Keep this pass handy: open your browser menu and choose Add to Home screen.'}
      </p>
      <button
        type="button"
        aria-label="Dismiss install hint"
        onClick={() => {
          dismissInstallHint();
          setVisible(false);
        }}
        className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
