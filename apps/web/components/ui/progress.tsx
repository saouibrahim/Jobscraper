import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A plain styled element with the progressbar role, like `Table` will be — the
 * fill is one div and Radix would add a dependency without adding behaviour.
 * The transition is CSS and motion-gated so it stays out of the motion bundle.
 */
export function Progress({
  value,
  max = 100,
  label,
  className,
  indicatorClassName,
  ...props
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  value: number;
  max?: number;
  /** Accessible name. Required whenever no visible label is associated. */
  label?: string;
  indicatorClassName?: string;
}) {
  const clamped = Math.min(Math.max(value, 0), max);
  const percentage = max === 0 ? 0 : (clamped / max) * 100;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out",
          indicatorClassName
        )}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
