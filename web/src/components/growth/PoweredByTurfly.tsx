import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { buildPoweredByOwnerUrl } from './powered-by';

/**
 * Small, clearly branded attribution strip for public venue websites.
 *
 * Entitlement note: paid plans may eventually remove this strip, but there is
 * no server-verified entitlement for that yet. Do not hide it with a query
 * parameter, localStorage flag or other client-side signal. When the schema
 * gains a real entitlement, resolve it server-side and pass an explicit
 * `hidden` prop from the venue query. Until then the honest state is visible.
 */
export function PoweredByTurfly({
  venueSlug,
  className = '',
}: {
  venueSlug: string;
  className?: string;
}) {
  return (
    <footer
      aria-label="BookTurfly attribution"
      className={`border-t border-border/70 bg-card/60 ${className}`.trim()}
    >
      <div className="container-wide flex flex-col items-center justify-between gap-2 py-4 text-center sm:flex-row sm:text-left">
        <p className="text-[10px] font-medium leading-relaxed text-muted-foreground">
          This venue&apos;s booking page runs on BookTurfly. Independent venue, independent pricing.
        </p>
        <Link
          href={buildPoweredByOwnerUrl(venueSlug, process.env.NEXT_PUBLIC_APP_URL || '')}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center gap-2 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span className="grid size-5 place-items-center rounded-md bg-gradient-to-br from-emerald-400 to-emerald-600 font-display text-[10px] font-black text-emerald-950 shadow-sm">
            T
          </span>
          <span>
            Powered by <span className="font-bold text-foreground">BookTurfly</span>
          </span>
          <ArrowUpRight className="size-3 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-80" />
        </Link>
      </div>
    </footer>
  );
}
