import Link from "next/link";

import { AppMenuBar } from "@/components/app-menu-bar";

export function AppFrame({
  title,
  eyebrow,
  children
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background/70 text-foreground">
      <AppMenuBar />
      <main className="px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal sm:text-3xl">{title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app/profile"
              className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
            >
              Profile
            </Link>
            <Link
              href="/app/settings"
              className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
            >
              Settings
            </Link>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
