'use client';

import * as React from 'react';
import { Images, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

export function VenueGallery({ name, cover, images }: { name: string; cover?: string; images: string[] }) {
  const all = [cover, ...(images || [])].filter(Boolean) as string[];
  const [open, setOpen] = React.useState(false);
  const [index, setIndex] = React.useState(0);

  const show = (i: number) => {
    setIndex(i);
    setOpen(true);
  };

  if (all.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-lg border border-border bg-[#0f5c3a]">
        <div className="grid aspect-[16/9] place-items-center px-6 text-center text-[#f5f3ec] sm:aspect-[21/9]">
          <div>
            <Images className="mx-auto size-7 text-white/45" aria-hidden />
            <p className="mt-4 font-serif text-2xl italic leading-tight text-white/90">{name}</p>
            <p className="mt-2 text-xs font-medium text-white/55">Photos have not been added yet.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-2 sm:h-[420px] sm:grid-cols-[1.65fr_1fr] lg:h-[480px]">
        <button
          type="button"
          onClick={() => show(0)}
          className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-border bg-muted sm:aspect-auto sm:h-full"
          aria-label="Open photo gallery"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={all[0]} alt={`${name} cover`} className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-transparent" aria-hidden />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 bg-[#10160f] px-3 py-1.5 text-[10px] font-semibold text-[#f5f3ec]">
            <Images className="size-3.5" aria-hidden /> {all.length} {all.length === 1 ? 'photo' : 'photos'}
          </span>
        </button>

        <div className="hidden grid-rows-2 gap-2 sm:grid">
          {all.slice(1, 3).map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => show(i + 1)}
              className="group relative overflow-hidden rounded-lg border border-border bg-muted"
              aria-label={`Open photo ${i + 2}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`${name} photo ${i + 2}`} loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
              {i === 1 && all.length > 3 && (
                <span className="absolute inset-0 grid place-items-center bg-[#10160f]/75 text-sm font-semibold text-[#f5f3ec]">
                  +{all.length - 3} more
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl border-0 bg-transparent p-0 shadow-none [&>button]:hidden">
          <DialogTitle className="sr-only">{name} photo gallery</DialogTitle>
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={all[index]} alt={`${name} photo ${index + 1}`} className="max-h-[82vh] w-full rounded-lg object-contain" />
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + all.length) % all.length)}
              className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[#10160f]/80 text-[#f5f3ec] transition-colors hover:bg-[#10160f]"
              aria-label="Previous photo"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % all.length)}
              className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[#10160f]/80 text-[#f5f3ec] transition-colors hover:bg-[#10160f]"
              aria-label="Next photo"
            >
              <ChevronRight className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-[#10160f]/80 text-[#f5f3ec] transition-colors hover:bg-[#10160f]"
              aria-label="Close gallery"
            >
              <X className="size-4" />
            </button>
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#10160f] px-3 py-1.5 text-[11px] font-semibold text-[#f5f3ec]">
              {index + 1} of {all.length}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
