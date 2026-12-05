import { Skeleton } from '@/components/ui/skeleton';

export default function PaymentsLoading() {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="sr-only">Loading payments and collections</span>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-80 max-w-full motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-11 w-44 motion-reduce:animate-none" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl motion-reduce:animate-none" />
        ))}
      </div>
      <Skeleton className="h-40 rounded-2xl motion-reduce:animate-none" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-44 rounded-2xl motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
