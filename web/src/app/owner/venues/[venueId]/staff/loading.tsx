import { Skeleton } from '@/components/ui/skeleton';

export default function StaffLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading staff and permissions">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-3 w-full max-w-xl" />
        </div>
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-28 rounded-2xl border border-border" />
        ))}
      </div>

      <Skeleton className="h-40 rounded-2xl border border-border" />

      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <Skeleton key={item} className="h-[28rem] rounded-2xl border border-border" />
        ))}
      </div>

      <Skeleton className="h-48 rounded-2xl border border-border" />
    </div>
  );
}
