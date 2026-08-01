import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The one empty treatment. `description` must distinguish "nothing here yet"
 * from "your filters excluded everything" — an empty result that reads as a
 * failure is the single most common way this workspace looked broken.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-1",
        className
      )}
      {...props}
    >
      <span className="grid size-11 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="max-w-md">
        <p className="text-lg font-medium tracking-tight">{title}</p>
        {description ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
