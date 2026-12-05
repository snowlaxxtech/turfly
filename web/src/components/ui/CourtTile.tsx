import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SportIcon, type SportIconName } from '@/components/icons/SportIcon';

export interface CourtTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  name: string;
  sport: string;
  icon?: SportIconName;
  surface?: string;
  price?: string;
  active?: boolean;
}

export function CourtTile({
  name,
  sport,
  icon = 'multi-sport',
  surface,
  price,
  active,
  className,
  ...props
}: CourtTileProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'relative flex min-h-[96px] w-full items-center gap-3 rounded-2xl border p-3 text-left transition-[background-color,border-color,box-shadow] duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-card-foreground hover:border-primary/40',
        className
      )}
      {...props}
    >
      <span
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-xl',
          active ? 'bg-white/10 text-accent' : 'bg-muted text-primary'
        )}
      >
        <SportIcon name={icon} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{name}</span>
        <span className={cn('mt-0.5 block truncate text-[11px] font-semibold', active ? 'opacity-100' : 'text-muted-foreground')}>
          {sport}{surface ? ` / ${surface}` : ''}
        </span>
        {price ? <span className={cn('mt-1 block text-xs font-black tabular-nums', active ? 'opacity-100' : 'text-primary')}>{price}</span> : null}
      </span>
      {active ? (
        <span className="grid size-6 place-items-center rounded-full bg-accent text-accent-foreground">
          <Check className="size-3.5" aria-hidden />
        </span>
      ) : null}
    </button>
  );
}
