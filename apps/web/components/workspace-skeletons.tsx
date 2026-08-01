import { Skeleton } from "@/components/ui/skeleton";

/**
 * The workspace's first-load placeholder. It is shaped like the views it
 * replaces — a metric row above a list of rows — rather than a spinner parked
 * in a corner, so the page does not visibly reflow once data arrives.
 *
 * Per-view skeletons replace this as each view is rebuilt.
 */
export function WorkspaceViewSkeleton({
  metrics = 4,
  rows = 5,
  label
}: {
  metrics?: number;
  rows?: number;
  label: string;
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="grid gap-5">
      {metrics > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: metrics }, (_, index) => (
            <div key={index} className="rounded-2xl border border-border bg-card p-6 shadow-1">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-4 h-7 w-16" />
            </div>
          ))}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-1">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
          >
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
            <Skeleton className="h-6 w-14 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
