import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Single loading treatment for the whole app. The pulse is motion-gated so
 * reduced-motion users get a static placeholder rather than a throbbing block.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("motion-safe:animate-pulse rounded-xl bg-muted", className)}
      {...props}
    />
  );
}
