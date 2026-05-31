import {
  BarChart3,
  BriefcaseBusiness,
  DatabaseZap,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  Settings,
  UserRound
} from "lucide-react";
import Link from "next/link";

const navItems = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/sources", label: "Sources", icon: DatabaseZap },
  { href: "/app/listings", label: "Listings", icon: BriefcaseBusiness },
  { href: "/app/applications", label: "Applications", icon: KanbanSquare },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/profile", label: "Profile", icon: UserRound },
  { href: "/app/job-preferences", label: "Job Preferences", icon: Settings },
  { href: "/app/resumes", label: "CV Studio", icon: FileText },
  { href: "/app/settings", label: "Settings", icon: Settings }
];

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
    <div className="min-h-screen bg-background/70 text-foreground lg:flex">
      <aside className="hidden w-72 shrink-0 border-r border-border bg-card/82 px-4 py-5 shadow-panel backdrop-blur lg:flex lg:flex-col">
        <Link href="/app" className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">JobScraper</p>
            <p className="text-xs text-muted-foreground">Talent Ops Cloud</p>
          </div>
        </Link>

        <nav className="mt-7 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-lg border border-border bg-background/65 p-4 text-sm">
          <p className="font-semibold">Account</p>
          <p className="mt-2 text-muted-foreground">OAuth-ready app access with tenant and billing controls coming into focus.</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal sm:text-3xl">{title}</h1>
          </div>
          <Link
            href="/login"
            className="inline-flex h-10 w-fit items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted"
          >
            Account
          </Link>
        </div>
        {children}
      </main>
    </div>
  );
}
