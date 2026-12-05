import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'positive';
}) {
  return (
    <div
      className={cn(
        'flex min-h-36 flex-col rounded-lg border border-border bg-card p-5 sm:p-6',
        tone === 'positive' && 'border-primary/25'
      )}
    >
      <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-3 font-display text-3xl font-semibold leading-none tracking-tight tabular-nums',
          tone === 'positive' ? 'text-primary' : 'text-foreground'
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}
