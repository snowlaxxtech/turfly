import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Info,
  LockKeyhole,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { closingStatusLabel, normalizeClosingStatus } from '@/lib/cash/variance';

export function CashCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-lg border border-border bg-card p-5 sm:p-6', className)}>
      {(title || description || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-display text-base font-semibold tracking-tight text-foreground">{title}</h2>}
            {description && (
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p>
            )}
          </div>
          {action}
        </div>
      )}
      <div className={cn(title || description || action ? 'mt-5' : '')}>{children}</div>
    </section>
  );
}

export function CashKpi({
  label,
  value,
  hint,
  tone = 'default',
  definition,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'positive' | 'warn' | 'negative';
  definition?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-5 sm:p-6',
        tone === 'positive' && 'border-primary/25',
        tone === 'warn' && 'border-amber-500/30',
        tone === 'negative' && 'border-destructive/25'
      )}
      title={definition}
    >
      <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted-foreground">{label}</p>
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
      {definition && <span className="sr-only">Definition: {definition}</span>}
    </div>
  );
}

export function CashNotice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const icon =
    tone === 'success' ? (
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
    ) : tone === 'warning' ? (
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
    ) : tone === 'error' ? (
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
    ) : (
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
    );

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-lg border p-4 sm:p-5',
        tone === 'success' && 'border-primary/25 bg-primary/[0.04] text-primary',
        tone === 'info' && 'border-border bg-muted/40 text-foreground',
        tone === 'warning' && 'border-amber-500/30 bg-amber-500/[0.06] text-amber-800 dark:text-amber-300',
        tone === 'error' && 'border-destructive/25 bg-destructive/[0.04] text-destructive'
      )}
    >
      {icon}
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-semibold text-foreground">{title}</p>
        {children && <div className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</div>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

export function MoneyRow({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: string;
  value: string;
  hint?: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 py-3 last:border-0">
      <div className="min-w-0">
        <p className={cn('text-sm text-foreground', emphasis ? 'font-semibold' : 'font-medium')}>{label}</p>
        {hint && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <p className={cn('font-display text-base font-semibold tabular-nums text-foreground', emphasis && 'text-lg')}>
        {value}
      </p>
    </div>
  );
}

export function ClosingStatusBadge({ status }: { status: unknown }) {
  const normalized = normalizeClosingStatus(status);
  const icon =
    normalized === 'approved' ? (
      <LockKeyhole className="size-3" aria-hidden />
    ) : normalized === 'submitted' ? (
      <Clock3 className="size-3" aria-hidden />
    ) : normalized === 'draft' ? (
      <CircleDashed className="size-3" aria-hidden />
    ) : (
      <CircleDashed className="size-3" aria-hidden />
    );

  return (
    <Badge
      variant={
        normalized === 'approved'
          ? 'lime'
          : normalized === 'submitted'
            ? 'warn'
            : normalized === 'draft'
              ? 'secondary'
              : 'outline'
      }
    >
      {icon}
      {closingStatusLabel(status)}
    </Badge>
  );
}
