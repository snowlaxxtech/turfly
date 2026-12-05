import Image from 'next/image';
import { cn } from '@/lib/utils';

const NEXT_IMAGE_HOSTS = ['images.unsplash.com'];

export function canUseNextImage(src: string): boolean {
  if (src.startsWith('/')) return !src.startsWith('//');
  try {
    const host = new URL(src).hostname.toLowerCase();
    return host.endsWith('.supabase.co') || NEXT_IMAGE_HOSTS.includes(host);
  } catch {
    return false;
  }
}

export interface SiteImageProps {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fill?: boolean;
}

export function SiteImage({
  src,
  alt,
  className,
  sizes = '(max-width: 768px) 100vw, 50vw',
  priority = false,
  fill = true,
}: SiteImageProps) {
  const objectFit = className?.includes('object-') ? undefined : 'object-cover';

  if (canUseNextImage(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        fill={fill}
        width={fill ? undefined : 1600}
        height={fill ? undefined : 900}
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        className={cn(fill ? objectFit : undefined, className)}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={fill ? undefined : 1600}
      height={fill ? undefined : 900}
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      className={cn(fill ? 'absolute inset-0 size-full' : undefined, fill ? objectFit : undefined, className)}
    />
  );
}
