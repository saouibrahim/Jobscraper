"use client";

import { LoaderCircle } from "lucide-react";

export function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/86 px-4 backdrop-blur-md">
      <div className="flex min-w-72 flex-col items-center gap-4 rounded-lg border border-border bg-card p-6 text-center shadow-soft">
        <LoaderCircle className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">{message}</p>
          <p className="mt-1 text-xs text-muted-foreground">Securing your workspace...</p>
        </div>
      </div>
    </div>
  );
}
