import { AlertTriangle, Info, OctagonAlert } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex items-start gap-3 rounded-2xl border p-4 text-sm leading-relaxed shadow-1",
  {
    variants: {
      variant: {
        info: "border-accent-border bg-accent text-accent-foreground",
        warning: "border-border bg-card text-foreground",
        danger: "border-danger/25 bg-danger/10 text-foreground"
      }
    },
    defaultVariants: { variant: "info" }
  }
);

const variantIcon = {
  info: Info,
  warning: AlertTriangle,
  danger: OctagonAlert
} as const;

const iconTone = {
  info: "text-accent-foreground",
  warning: "text-foreground",
  danger: "text-danger"
} as const;

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
  /** Trailing action, such as a retry button or a link to widen filters. */
  action?: React.ReactNode;
}

/**
 * The shared non-blocking message surface: workspace degradation, failed
 * scrapes, provider outages. Danger is announced assertively; the quieter
 * variants are polite so a warning does not interrupt a screen reader mid-task.
 */
export function Alert({ className, variant, title, action, children, ...props }: AlertProps) {
  const tone = variant ?? "info";
  const Icon = variantIcon[tone];

  return (
    <div
      className={cn(alertVariants({ variant }), className)}
      role={tone === "danger" ? "alert" : "status"}
      aria-live={tone === "danger" ? "assertive" : "polite"}
      {...props}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconTone[tone])} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-medium tracking-tight">{title}</p> : null}
        {children ? <div className={cn(title && "mt-1 text-muted-foreground")}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export { alertVariants };
