'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface AdaptiveVenuePhotoProps {
  src: string;
  alt: string;
  eager?: boolean;
  className?: string;
}

/**
 * Adaptive photo frame for all 8 BookTurfly venue templates.
 *
 * Inspects naturalWidth / naturalHeight on load:
 * - Landscape photos (ratio >= 1.15) fill edge-to-edge cleanly with object-cover.
 * - Portrait or square smartphone photos (ratio < 1.15) render a subtle blurred
 *   ambient fill underneath and keep the crisp foreground photo centered without
 *   distortion or severe cropping, paired with a dark scrim for crisp headline contrast.
 */
export function AdaptiveVenuePhoto({
  src,
  alt,
  eager = false,
  className,
}: AdaptiveVenuePhotoProps) {
  const [orientation, setOrientation] = React.useState<'landscape' | 'portrait'>('landscape');
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    setOrientation(ratio < 1.15 ? 'portrait' : 'landscape');
  };

  if (failed) {
    return (
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 bg-gradient-to-br from-[#071812] via-[#0F2A1F] to-[#081310]',
          className
        )}
      />
    );
  }

  return (
    <div className={cn('absolute inset-0 overflow-hidden bg-[#06130E]', className)}>
      {orientation === 'portrait' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          aria-hidden
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-2xl"
        />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={handleLoad}
        onError={() => setFailed(true)}
        className={cn(
          'relative h-full w-full transition-opacity duration-300',
          orientation === 'portrait'
            ? 'object-contain object-center drop-shadow-2xl'
            : 'object-cover object-center'
        )}
      />
    </div>
  );
}
