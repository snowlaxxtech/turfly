import { cn } from '@/lib/utils';
import { Info } from 'lucide-react';

export function ReportKpi({
  label,
  value,
  hint,
  definition,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  definition: string;
  tone?: 'default' | 'positive' | 'warn' | 'negative';
}) {
  return (
    <div
      className={cn(
        'relative rounded-lg border border-border bg-card p-5 sm:p-6',
        tone === 'positive' && 'border-primary/25',
        tone === 'warn' && 'border-amber-500/30',
        tone === 'negative' && 'border-destructive/25'
      )}
      title={definition}
    >
      <p className="pr-6 text-[11px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-3 font-display text-3xl font-semibold leading-none tracking-tight tabular-nums',
          tone === 'positive' && 'text-primary',
          tone === 'warn' && 'text-amber-700 dark:text-amber-400',
          tone === 'negative' && 'text-destructive',
          tone === 'default' && 'text-foreground'
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      <span className="sr-only">Definition: {definition}</span>
      <span className="absolute right-4 top-4 text-muted-foreground/50" aria-hidden>
        <Info className="size-4" />
      </span>
    </div>
  );
}

export function ReportCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-lg border border-border bg-card p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  description,
  className,
}: {
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={cn('rounded-lg border border-dashed border-border px-5 py-12 text-center', className)} role="status">
      <p className="font-display text-sm font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

export function ReportError({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-destructive/25 bg-destructive/[0.04] p-5" role="alert">
      <p className="font-display text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ReportWarning({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-4 text-xs font-medium leading-relaxed text-amber-800 dark:text-amber-300">
      {children}
    </div>
  );
}

export function Definitions({
  items,
  title = 'Definitions',
}: {
  items: { term: string; definition: string }[];
  title?: string;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <h2 className="font-display text-base font-semibold text-foreground">{title}</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.term}>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground">{item.term}</dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function TableShell({
  caption,
  children,
  className,
}: {
  caption: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('overflow-x-auto rounded-lg border border-border', className)}>
      <table className="w-full min-w-[560px] text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
