import { Skeleton } from '@/components/ui/skeleton';

export type OwnerSkeletonVariant = 'dashboard' | 'calendar' | 'table' | 'cards';

/** Shared non-jumping route-transition skeleton for Owner Console screens. */
export function OwnerPageSkeleton({ variant = 'cards' }: { variant?: OwnerSkeletonVariant }) {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="sr-only">Loading owner workspace</span>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>

      {variant === 'dashboard' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </>
      )}

      {variant === 'calendar' && (
        <>
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </>
      )}

      {variant === 'table' && (
        <>
          <Skeleton className="h-16 rounded-2xl" />
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        </>
      )}

      {variant === 'cards' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl lg:col-span-2" />
        </div>
      )}
    </div>
  );
}
