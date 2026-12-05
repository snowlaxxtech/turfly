import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'secondary' | 'outline' | 'warn' | 'danger' | 'glass' | 'lime';

const POSITIVE = new Set([
  'active',
  'approved',
  'captured',
  'checked_in',
  'completed',
  'confirmed',
  'live',
  'paid',
  'public',
  'resolved',
  'settled',
  'trialing',
  'verified',
]);

const WARN = new Set([
  'awaiting',
  'grace',
  'held',
  'initiated',
  'open',
  'past_due',
  'pending',
  'pending_payment',
  'pending_review',
  'unpaid',
  'waiting',
]);

const DANGER = new Set([
  'cancelled',
  'cancelled_by_customer',
  'cancelled_by_venue',
  'expired',
  'failed',
  'no_show',
  'overdue',
  'rejected',
  'suspended',
]);

const MUTED = new Set([
  'archived',
  'closed',
  'disabled',
  'draft',
  'hidden',
  'inactive',
  'refunded',
  'void',
]);

export function statusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return status.replace(/_/g, ' ');
}

export function statusVariant(status: string | null | undefined): BadgeVariant {
  const value = (status || '').toLowerCase();
  if (!value) return 'outline';
  if (POSITIVE.has(value)) return 'default';
  if (WARN.has(value)) return 'warn';
  if (DANGER.has(value)) return 'danger';
  if (MUTED.has(value)) return 'secondary';
  return 'outline';
}

export function StatusBadge({
  status,
  label,
  variant,
  className,
}: {
  status: string | null | undefined;
  label?: string;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <Badge variant={variant ?? statusVariant(status)} className={cn('normal-case tracking-normal', className)}>
      {label ?? statusLabel(status)}
    </Badge>
  );
}
