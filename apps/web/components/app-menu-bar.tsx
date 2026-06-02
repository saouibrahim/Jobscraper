"use client";

import { useClerk } from "@clerk/nextjs";
import {
  BarChart3,
  BriefcaseBusiness,
  DatabaseZap,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Settings,
  SlidersHorizontal,
  UserRound
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { LoadingOverlay } from "@/components/loading-overlay";

const navItems: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/job-preferences", label: "Preferences", icon: SlidersHorizontal },
  { href: "/app/resumes", label: "CV Studio", icon: FileText },
  { href: "/app/sources", label: "Sources", icon: DatabaseZap },
  { href: "/app/listings", label: "Listings", icon: BriefcaseBusiness },
  { href: "/app/applications", label: "Pipeline", icon: KanbanSquare },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 }
];

export function AppMenuBar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/94 backdrop-blur">
      <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/app" className="flex shrink-0 items-center gap-3" aria-label="JobScraper dashboard">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="hidden sm:block">
            <span className="block text-sm font-semibold">JobScraper</span>
            <span className="block text-xs text-muted-foreground">Job search CRM</span>
          </span>
        </Link>

        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto py-2" aria-label="Application menu">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                  active
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/app/profile"
            className={`hidden h-10 w-10 items-center justify-center rounded-lg border border-border transition sm:inline-flex ${
              isActive(pathname, "/app/profile") ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
            aria-label="Profile"
            title="Profile"
          >
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/app/settings"
            className={`hidden h-10 w-10 items-center justify-center rounded-lg border border-border transition sm:inline-flex ${
              isActive(pathname, "/app/settings") ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
            aria-label="Settings"
            title="Settings"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}

function isActive(pathname: string | null, href: string) {
  if (!pathname) {
    return false;
  }
  if (href === "/app") {
    return pathname === "/app";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function LogoutButton() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <LocalLogoutButton />;
  }

  return <ClerkLogoutButton />;
}

function ClerkLogoutButton() {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function logout() {
    setIsSigningOut(true);
    window.localStorage.removeItem("jobscraper.session");
    await signOut({ redirectUrl: "/" });
  }

  return (
    <>
      {isSigningOut ? <LoadingOverlay message="Signing you out" /> : null}
      <LogoutControl onClick={logout} />
    </>
  );
}

function LocalLogoutButton() {
  const [isSigningOut, setIsSigningOut] = useState(false);

  function logout() {
    setIsSigningOut(true);
    window.localStorage.removeItem("jobscraper.session");
    window.location.assign("/login");
  }

  return (
    <>
      {isSigningOut ? <LoadingOverlay message="Signing you out" /> : null}
      <LogoutControl onClick={logout} />
    </>
  );
}

function LogoutControl({ onClick }: { onClick: () => void | Promise<void> }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
      aria-label="Log out"
      title="Log out"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
