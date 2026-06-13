"use client";

import { LogIn, Menu, Rocket, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";

const navItems = [
  { href: "/pricing", label: "pricing" },
  { href: "/about", label: "about" },
  { href: "/contact", label: "contact" },
  { href: "/login", label: "login" }
];

export function SiteHeader() {
  const t = useTranslations("SiteHeader");
  const [isOpen, setIsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/92 backdrop-blur">
      <div className="mx-auto flex h-16 w-full min-w-0 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="JobScraper home">
          <BrandMark />
          <span className="hidden sm:block">
            <span className="block text-sm font-semibold">JobScraper</span>
            <span className="block text-xs text-muted-foreground">{t("tagline")}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="transition hover:text-foreground">
              {t(item.label)}
            </Link>
          ))}
        </nav>

        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle className="hidden w-10 px-0 md:inline-flex" />
          <Link
            href="/login"
            className="hidden h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold transition hover:bg-muted sm:inline-flex"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {t("login")}
          </Link>
          <Link
            href="/signup"
            className="hidden h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-soft transition hover:bg-primary-hover sm:inline-flex"
          >
            <Rocket className="h-4 w-4" aria-hidden="true" />
            {t("startFree")}
          </Link>
          <button
            type="button"
            onClick={() => setIsOpen((current) => !current)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card md:hidden"
            aria-label={isOpen ? t("closeNavigation") : t("openNavigation")}
            aria-expanded={isOpen}
          >
            {isOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isOpen ? (
          <m.nav
            className="overflow-hidden border-t border-border bg-background p-4 md:hidden"
            aria-label="Mobile navigation"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="grid gap-2">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setIsOpen(false)} className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-muted">
                  {t(item.label)}
                </Link>
              ))}
              <Link href="/signup" onClick={() => setIsOpen(false)} className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">
                <Rocket className="h-4 w-4" aria-hidden="true" />
                {t("startFree")}
              </Link>
              <div className="mt-1 flex items-center justify-end border-t border-border pt-3">
                <ThemeToggle className="w-10 px-0" />
              </div>
            </div>
          </m.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
