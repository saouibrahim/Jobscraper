"use client";

import { useClerk } from "@clerk/nextjs";
import {
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRound
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { LoadingOverlay } from "@/components/loading-overlay";
import { Badge } from "@/components/ui/badge";
import { SheetClose } from "@/components/ui/sheet";
import { hasProAccess, useWorkspaceSession } from "@/components/workspace-session";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** `components/product-tour.tsx` finds its anchors by this attribute. */
  tour?: string;
  proOnly?: boolean;
};

const primaryNav: NavItem[] = [
  { href: "/workspace", label: "dashboard", icon: LayoutDashboard, tour: "dashboard" },
  { href: "/workspace/job-preferences", label: "preferences", icon: SlidersHorizontal, tour: "preferences" },
  { href: "/workspace/resumes", label: "cvStudio", icon: FileText, tour: "cv-studio" },
  { href: "/workspace/listings", label: "listings", icon: BriefcaseBusiness, tour: "listings" },
  {
    href: "/workspace/applications",
    label: "tracker",
    icon: ClipboardCheck,
    tour: "application-tracker",
    proOnly: true
  }
];

const accountNav: NavItem[] = [
  { href: "/workspace/profile", label: "profile", icon: UserRound, tour: "profile" },
  { href: "/workspace/settings", label: "settings", icon: Settings, tour: "settings" }
];

/**
 * The persistent rail: full at `xl`, an icon-only rail from `md`, and hidden
 * below `md` where `AppTopbar` opens it as a sheet instead.
 */
export function AppSidebar() {
  // No aria-label here: the <nav> inside carries the landmark name, and
  // labelling both reads the same string twice in a landmark list.
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[4.5rem] flex-col border-r border-border bg-card md:flex xl:w-64">
      <SidebarBody />
    </aside>
  );
}

/** The same rail inside the mobile sheet, where every row also closes it. */
export function AppSidebarSheetBody() {
  return <SidebarBody inSheet />;
}

function SidebarBody({ inSheet = false }: { inSheet?: boolean }) {
  const t = useTranslations("AppNavigation");
  const pathname = usePathname();
  const session = useWorkspaceSession();
  const showPro = hasProAccess(session);

  const items = [
    ...primaryNav.filter((item) => !item.proOnly || showPro),
    ...(session.isPlatformAdmin
      ? [{ href: "/workspace/admin", label: "admin", icon: ShieldCheck, tour: "admin" }]
      : [])
  ];

  return (
    <>
      <div className={cn("flex h-[4.5rem] shrink-0 items-center px-4", !inSheet && "xl:px-5")}>
        {/* The workspace brand returns to the workspace, not to the marketing
            landing page. Signed-in users clicking it were being thrown out of
            the product they were working in. */}
        <Link
          href="/workspace"
          aria-label={t("home")}
          className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-card"
        >
          <BrandMark compact />
          <span className={cn("min-w-0", inSheet ? "block" : "hidden xl:block")}>
            <span className="block text-sm font-medium tracking-tight">JobScraper</span>
            <span className="block text-[11.5px] text-muted-foreground">{t("workspace")}</span>
          </span>
        </Link>
      </div>

      <nav
        className={cn("flex-1 overflow-y-auto px-3 py-2", inSheet && "px-4")}
        aria-label={t("applicationMenu")}
      >
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li key={item.href}>
              <NavRow item={item} pathname={pathname} inSheet={inSheet} />
            </li>
          ))}
        </ul>
      </nav>

      {/* shrink-0 matters: the nav above is `flex-1 overflow-y-auto`, so it is
          the part meant to give way when the viewport is short. Without this
          the account block shrank instead and its content spilled upward over
          the last nav row — at 1440x500 the "Pro plan" badge sat on top of
          "Application Tracker". */}
      <div className={cn("mt-auto shrink-0 border-t border-border px-3 py-3", inSheet && "px-4")}>
        <PlanRow inSheet={inSheet} />
        <ul className="flex flex-col gap-1">
          {accountNav.map((item) => (
            <li key={item.href}>
              <NavRow item={item} pathname={pathname} inSheet={inSheet} />
            </li>
          ))}
          <li>
            <LogoutRow inSheet={inSheet} />
          </li>
        </ul>
      </div>
    </>
  );
}

function NavRow({
  item,
  pathname,
  inSheet
}: {
  item: NavItem;
  pathname: string | null;
  inSheet: boolean;
}) {
  const t = useTranslations("AppNavigation");
  const active = isActive(pathname, item.href);
  const Icon = item.icon;

  const row = (
    <Link
      href={item.href}
      data-tour={item.tour}
      aria-current={active ? "page" : undefined}
      title={t(item.label)}
      className={cn(rowClass(active, inSheet))}
    >
      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
      <span className={cn(inSheet ? "block" : "sr-only xl:not-sr-only")}>{t(item.label)}</span>
    </Link>
  );

  return inSheet ? <SheetClose asChild>{row}</SheetClose> : row;
}

function PlanRow({ inSheet }: { inSheet: boolean }) {
  const t = useTranslations("AppNavigation");
  const billingT = useTranslations("Billing");
  const session = useWorkspaceSession();

  if (session.status === "loading") {
    return (
      <div className={cn("mb-2 px-2", inSheet ? "block" : "hidden xl:block")}>
        <span className="block h-6 w-24 animate-pulse rounded-full bg-muted" aria-hidden="true" />
        <span className="sr-only">{t("planLoading")}</span>
      </div>
    );
  }

  return (
    <div className={cn("mb-2 px-2", inSheet ? "block" : "hidden xl:block")}>
      <Badge size="sm" variant={session.plan === "starter" ? "neutral" : "accent"}>
        {t("planLabel", { plan: planLabel(billingT, session.plan) })}
      </Badge>
    </div>
  );
}

function planLabel(t: ReturnType<typeof useTranslations<"Billing">>, plan: string) {
  if (plan === "growth") {
    return t("pro");
  }
  if (plan === "scale") {
    return t("enterprise");
  }
  return t("free");
}

function rowClass(active: boolean, inSheet: boolean) {
  return cn(
    "flex h-11 items-center gap-3 rounded-xl text-[14.5px] font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card",
    inSheet ? "w-full px-3" : "w-full justify-center px-0 xl:justify-start xl:px-3",
    active
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground"
  );
}

function isActive(pathname: string | null, href: string) {
  if (!pathname) {
    return false;
  }
  if (href === "/workspace") {
    return pathname === "/workspace";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function LogoutRow({ inSheet }: { inSheet: boolean }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <LocalLogoutRow inSheet={inSheet} />;
  }
  return <ClerkLogoutRow inSheet={inSheet} />;
}

function clearStoredSession() {
  window.localStorage.removeItem("jobscraper.session");
  window.sessionStorage.removeItem("jobscraper.session");
  window.localStorage.removeItem("jobscraper.lastActivityAt");
  window.sessionStorage.removeItem("jobscraper.lastActivityAt");
}

function ClerkLogoutRow({ inSheet }: { inSheet: boolean }) {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function logout() {
    setIsSigningOut(true);
    clearStoredSession();
    await signOut({ redirectUrl: "/" });
  }

  return <LogoutControl onClick={logout} isSigningOut={isSigningOut} inSheet={inSheet} />;
}

function LocalLogoutRow({ inSheet }: { inSheet: boolean }) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  function logout() {
    setIsSigningOut(true);
    clearStoredSession();
    window.location.assign("/login");
  }

  return <LogoutControl onClick={logout} isSigningOut={isSigningOut} inSheet={inSheet} />;
}

function LogoutControl({
  onClick,
  isSigningOut,
  inSheet
}: {
  onClick: () => void | Promise<void>;
  isSigningOut: boolean;
  inSheet: boolean;
}) {
  const t = useTranslations("Auth");

  return (
    <>
      {isSigningOut ? <LoadingOverlay message={t("signingOut")} /> : null}
      <button type="button" onClick={onClick} className={cn(rowClass(false, inSheet))}>
        <LogOut className="size-[18px] shrink-0" aria-hidden="true" />
        <span className={cn(inSheet ? "block" : "sr-only xl:not-sr-only")}>{t("logout")}</span>
      </button>
    </>
  );
}
