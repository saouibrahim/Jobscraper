import { BriefcaseBusiness, LogIn, Rocket } from "lucide-react";
import Link from "next/link";

const navItems = [
  { href: "/pricing", label: "Pricing" },
  { href: "/onboarding-guide", label: "Guide" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/login", label: "Login" }
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/92 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="JobScraper home">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold">JobScraper</span>
            <span className="block text-xs text-muted-foreground">AI job search CRM</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="transition hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted sm:inline-flex"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Login
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90"
          >
            <Rocket className="h-4 w-4" aria-hidden="true" />
            Start free
          </Link>
        </div>
      </div>
    </header>
  );
}
