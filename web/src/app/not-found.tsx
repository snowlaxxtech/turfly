import { Compass, MapPin } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { BRAND_CONFIG } from '@/config/brand';
import { cn } from '@/lib/utils';

export default function NotFound() {
  const mainOrigin = BRAND_CONFIG.url.replace(/\/+$/, '');
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MapPin className="size-6" />
        </div>
        <p className="mt-6 font-mono text-[10px] font-black uppercase tracking-[0.24em] text-primary">404 - not found</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          This page is off the pitch.
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          The link is broken, or the page has moved. Draft and pending venue pages are intentionally hidden from the public.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <a href={`${mainOrigin}/for-owners`} className={cn(buttonVariants({ variant: 'premium', size: 'lg' }))}>
            Get your turf online
          </a>
          <a href={`${mainOrigin}/for-players`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
            <Compass /> For players
          </a>
          <a href={`${mainOrigin}/`} className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }))}>
            Home
          </a>
        </div>
      </div>
    </div>
  );
}
