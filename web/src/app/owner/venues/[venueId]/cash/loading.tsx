import { Skeleton } from '@/components/ui/skeleton';

export default function CashLoading() {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <span className="sr-only">Loading cash and daily closing</span>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-8 w-72 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-96 max-w-full motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-11 w-48 motion-reduce:animate-none" />
      </div>
      <Skeleton className="h-24 rounded-2xl motion-reduce:animate-none" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-2xl motion-reduce:animate-none" />
        <Skeleton className="h-80 rounded-2xl motion-reduce:animate-none" />
      </div>
      <Skeleton className="h-64 rounded-2xl motion-reduce:animate-none" />
    </div>
  );
}
