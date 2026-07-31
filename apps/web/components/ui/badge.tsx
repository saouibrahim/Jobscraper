import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-2 rounded-full border font-medium tracking-tight",
  {
    variants: {
      variant: {
        accent: "border-accent-border bg-accent text-accent-foreground",
        neutral: "border-border bg-muted text-muted-foreground",
        outline: "border-border bg-card text-foreground shadow-1",
        success: "border-success/25 bg-success/10 text-success",
        danger: "border-danger/25 bg-danger/10 text-danger"
      },
      size: {
        sm: "px-2.5 py-1 text-[11.5px]",
        md: "px-3 py-1.5 text-[12.5px]"
      }
    },
    defaultVariants: { variant: "accent", size: "md" }
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  /** Renders a small live indicator dot before the label. */
  live?: boolean;
}

export function Badge({ className, variant, size, live, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {live ? (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-success shadow-[0_0_0_3px_hsl(var(--success)/0.16)]"
        />
      ) : null}
      {children}
    </span>
  );
}

export { badgeVariants };
