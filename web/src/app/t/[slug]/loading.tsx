export default function VenueLoading() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#041d14] px-6 text-[#f7f5f0]"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="size-14 animate-pulse rounded-2xl border border-white/15 bg-white/10 sm:size-16" />
        <div className="h-7 w-48 animate-pulse rounded-lg bg-white/10 sm:w-64" />
        <div className="h-1 w-44 overflow-hidden rounded-full bg-white/10 sm:w-56">
          <div className="bt-progress-bar h-full w-full rounded-full bg-[#10B981]" />
        </div>
      </div>
      <div className="absolute bottom-7">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-[11px] font-semibold tracking-wide text-[#f5f2ea]/80">
          <span className="inline-block size-2 rounded-full bg-[#10B981]" />
          Powered by BookTurfly
        </span>
      </div>
    </div>
  );
}
