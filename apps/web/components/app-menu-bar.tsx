"use client";

import { useClerk } from "@clerk/nextjs";
import {
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Settings,
  SlidersHorizontal,
  UserRound,
  X
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { LoadingOverlay } from "@/components/loading-overlay";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getProfile, getTenant, type TenantPlan } from "@/lib/client-api";

const navItems: Array<{ href: string; label: string; icon: LucideIcon; proOnly?: boolean }> = [
  { href: "/app", label: "dashboard", icon: LayoutDashboard },
  { href: "/app/job-preferences", label: "preferences", icon: SlidersHorizontal },
  { href: "/app/resumes", label: "cvStudio", icon: FileText },
  { href: "/app/listings", label: "listings", icon: BriefcaseBusiness },
  { href: "/app/applications", label: "tracker", icon: ClipboardCheck, proOnly: true }
];

export function AppMenuBar() {
  const t = useTranslations("AppNavigation");
  const authT = useTranslations("Auth");
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [tenantPlan, setTenantPlan] = useState<TenantPlan | null>(null);
  const visibleNavItems = [
    ...navItems.filter((item) => !item.proOnly || isPlatformAdmin || tenantPlan === "growth" || tenantPlan === "scale"),
    ...(isPlatformAdmin ? [{ href: "/app/admin", label: "admin", icon: ShieldCheck }] : [])
  ];

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((profile) => {
        if (!cancelled) {
          setIsPlatformAdmin(profile.permissions.includes("platform:admin"));
        }
        return getTenant(profile.tenant_id);
      })
      .then((tenant) => {
        if (!cancelled) {
          setTenantPlan(tenant.plan);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy text-white shadow-soft">
      <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={t("home")}>
          <BrandMark />
          <span className="hidden sm:block">
            <span className="block text-sm font-semibold">JobScraper</span>
            <span className="block text-xs text-white/65">{t("workspace")}</span>
          </span>
        </Link>

        <nav className="hidden min-w-0 flex-1 gap-1 overflow-x-auto py-2 md:flex" aria-label={t("applicationMenu")}>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={tourId(item.href)}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                  active
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <LanguageSwitcher dark />
          <ThemeToggle className="w-10 border-white/15 bg-white/5 px-0 text-white hover:bg-white/10" />
          <Link
            href="/app/profile"
            className={`hidden h-10 w-10 items-center justify-center rounded-lg border border-border transition sm:inline-flex ${
              isActive(pathname, "/app/profile") ? "bg-primary text-primary-foreground" : "border-white/15 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
            aria-label={t("profile")}
            title={t("profile")}
          >
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/app/settings"
            className={`hidden h-10 w-10 items-center justify-center rounded-lg border border-border transition sm:inline-flex ${
              isActive(pathname, "/app/settings") ? "bg-primary text-primary-foreground" : "border-white/15 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
            aria-label={t("settings")}
            title={t("settings")}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
          <LogoutButton label={authT("logout")} loadingLabel={authT("signingOut")} />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((current) => !current)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-white/75 md:hidden"
            aria-label={isMobileMenuOpen ? t("closeMenu") : t("openMenu")}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isMobileMenuOpen ? (
          <m.nav
            className="overflow-hidden border-t border-white/10 bg-navy p-3 md:hidden"
            aria-label={t("mobileMenu")}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="grid grid-cols-2 gap-2">
              {[...visibleNavItems, { href: "/app/profile", label: "profile", icon: UserRound }, { href: "/app/settings", label: "settings", icon: Settings }].map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    data-tour={tourId(item.href)}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${
                      active ? "bg-primary text-primary-foreground" : "border border-white/15 bg-white/5 text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {t(item.label)}
                  </Link>
                );
              })}
            </div>
          </m.nav>
        ) : null}
      </AnimatePresence>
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

function tourId(href: string) {
  const ids: Record<string, string> = {
    "/app": "dashboard",
    "/app/job-preferences": "preferences",
    "/app/resumes": "cv-studio",
    "/app/listings": "listings",
    "/app/applications": "application-tracker",
    "/app/admin": "admin",
    "/app/profile": "profile",
    "/app/settings": "settings"
  };
  return ids[href];
}

function LogoutButton({ label, loadingLabel }: { label: string; loadingLabel: string }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <LocalLogoutButton label={label} loadingLabel={loadingLabel} />;
  }

  return <ClerkLogoutButton label={label} loadingLabel={loadingLabel} />;
}

function ClerkLogoutButton({ label, loadingLabel }: { label: string; loadingLabel: string }) {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function logout() {
    setIsSigningOut(true);
    window.localStorage.removeItem("jobscraper.session");
    window.sessionStorage.removeItem("jobscraper.session");
    window.localStorage.removeItem("jobscraper.lastActivityAt");
    window.sessionStorage.removeItem("jobscraper.lastActivityAt");
    await signOut({ redirectUrl: "/" });
  }

  return (
    <>
      {isSigningOut ? <LoadingOverlay message={loadingLabel} /> : null}
      <LogoutControl onClick={logout} label={label} />
    </>
  );
}

function LocalLogoutButton({ label, loadingLabel }: { label: string; loadingLabel: string }) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  function logout() {
    setIsSigningOut(true);
    window.localStorage.removeItem("jobscraper.session");
    window.sessionStorage.removeItem("jobscraper.session");
    window.localStorage.removeItem("jobscraper.lastActivityAt");
    window.sessionStorage.removeItem("jobscraper.lastActivityAt");
    window.location.assign("/login");
  }

  return (
    <>
      {isSigningOut ? <LoadingOverlay message={loadingLabel} /> : null}
      <LogoutControl onClick={logout} label={label} />
    </>
  );
}

function LogoutControl({ onClick, label }: { onClick: () => void | Promise<void>; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
      aria-label={label}
      title={label}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
