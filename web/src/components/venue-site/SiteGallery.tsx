'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { SiteImage } from './SiteImage';

export function SiteGallery({
  name,
  cover,
  images,
  className,
}: {
  name: string;
  cover?: string | null;
  images: string[];
  className?: string;
}) {
  const all = [cover, ...images].filter((src): src is string => Boolean(src));
  const [open, setOpen] = React.useState(false);
  const [index, setIndex] = React.useState(0);

  const show = (nextIndex: number) => {
    setIndex(nextIndex);
    setOpen(true);
  };

  if (all.length === 0) {
    return (
      <div className={cn('site-gallery-fallback relative overflow-hidden rounded-[var(--site-radius-lg)] border border-border bg-[var(--site-hero-background)]', className)}>
        <div className="grid aspect-[16/9] place-items-center px-6 text-center text-[var(--site-hero-foreground)] sm:aspect-[21/9]">
          <div>
            <Images className="mx-auto size-7 opacity-50" aria-hidden />
            <p className="mt-4 font-serif text-2xl italic leading-tight opacity-90">{name}</p>
            <p className="mt-2 text-xs font-medium opacity-60">Photos have not been added yet.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={cn('grid gap-2 sm:h-[420px] sm:grid-cols-[1.65fr_1fr] lg:h-[480px]', className)}>
        <button
          type="button"
          onClick={() => show(0)}
          className="group relative aspect-[16/10] overflow-hidden rounded-[var(--site-radius-lg)] border border-border bg-muted sm:aspect-auto sm:h-full"
          aria-label="Open photo gallery"
        >
          <SiteImage src={all[0]} alt={`${name} cover`} priority={false} sizes="(max-width: 640px) 100vw, 65vw" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-transparent" aria-hidden />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-[var(--site-radius-sm)] bg-black/70 px-3 py-1.5 text-[10px] font-semibold text-white">
            <Images className="size-3.5" aria-hidden /> {all.length} {all.length === 1 ? 'photo' : 'photos'}
          </span>
        </button>

        <div className="hidden grid-rows-2 gap-2 sm:grid">
          {all.slice(1, 3).map((src, thumbIndex) => (
            <button
              key={`${src}-${thumbIndex}`}
              type="button"
              onClick={() => show(thumbIndex + 1)}
              className="group relative overflow-hidden rounded-[var(--site-radius-lg)] border border-border bg-muted"
              aria-label={`Open photo ${thumbIndex + 2}`}
            >
              <SiteImage src={src} alt={`${name} photo ${thumbIndex + 2}`} sizes="35vw" />
              {thumbIndex === 1 && all.length > 3 ? (
                <span className="absolute inset-0 grid place-items-center bg-black/70 text-sm font-semibold text-white">
                  +{all.length - 3} more
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex gap-2 overflow-x-auto pb-1 sm:hidden">
        {all.slice(3, 10).map((src, thumbIndex) => (
          <button
            key={`${src}-mobile-${thumbIndex}`}
            type="button"
            onClick={() => show(thumbIndex + 3)}
            className="relative size-20 shrink-0 overflow-hidden rounded-[var(--site-radius-sm)] border border-border"
            aria-label={`Open photo ${thumbIndex + 4}`}
          >
            <SiteImage src={src} alt={`${name} photo ${thumbIndex + 4}`} sizes="80px" />
          </button>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl border-0 bg-transparent p-0 shadow-none [&>button]:hidden">
          <DialogTitle className="sr-only">{name} photo gallery</DialogTitle>
          <div className="relative">
            <div className="relative h-[82vh] w-full overflow-hidden rounded-[var(--site-radius-lg)]">
              <SiteImage
                src={all[index]}
                alt={`${name} photo ${index + 1}`}
                fill
                sizes="90vw"
                className="object-contain"
              />
            </div>
            <button
              type="button"
              onClick={() => setIndex((current) => (current - 1 + all.length) % all.length)}
              className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/80 text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Previous photo"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setIndex((current) => (current + 1) % all.length)}
              className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/80 text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Next photo"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-black/80 text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Close gallery"
            >
              <X className="size-4" aria-hidden />
            </button>
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-3 py-1.5 text-[11px] font-semibold text-white">
              {index + 1} of {all.length}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
