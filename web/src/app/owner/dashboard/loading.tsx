import { OwnerPageSkeleton } from '@/components/owner/OwnerPageSkeleton';

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <OwnerPageSkeleton variant="dashboard" />
    </div>
  );
}
