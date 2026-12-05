import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function SectionContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('site-container container-wide', className)}>{children}</div>;
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string | null;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'site-section-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="site-section-heading-copy min-w-0 max-w-2xl">
        {eyebrow ? <p className="eyebrow site-section-eyebrow text-muted-foreground">{eyebrow}</p> : null}
        <h2
          id={id}
          className="site-section-title mt-2 font-display text-2xl font-semibold tracking-[-0.035em] text-foreground sm:text-3xl"
        >
          {title}
        </h2>
        {description ? (
          <p className="site-section-description mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function SectionEmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <EmptyState
      title={title}
      description={description}
      icon={icon}
      action={action}
      className={cn('mt-5', className)}
    />
  );
}

export function SectionNote({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cn('mt-4 text-[11px] leading-5 text-muted-foreground', className)}>{children}</p>
  );
}

export function SectionSkeleton({
  cards = 3,
  lines = 3,
  className,
}: {
  cards?: number;
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn('container-wide py-12', className)} aria-hidden>
      <div className="max-w-xl space-y-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-64 max-w-full" />
        {Array.from({ length: Math.max(0, lines) }).map((_, index) => (
          <Skeleton key={index} className="h-3 w-full max-w-md" />
        ))}
      </div>
      {cards > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }).map((_, index) => (
            <Skeleton key={index} className="h-36 w-full" />
          ))}
        </div>
      ) : null}
    </div>
  );
}
