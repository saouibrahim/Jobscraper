"use client";

import { LogIn, Menu, Rocket, X } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/pricing", label: "pricing" },
  { href: "/about", label: "about" },
  { href: "/contact", label: "contact" },
  { href: "/login", label: "login" }
];

export function SiteHeader() {
  const t = useTranslations("SiteHeader");
  const [isOpen, setIsOpen] = useState(false);

  // 95%, matching AppTopbar: at 80% the page stayed legible through the bar
  // wherever backdrop-filter was unsupported or disabled, which reads as a
  // broken header rather than frosted glass.
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-[4.5rem] w-full min-w-0 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-10">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            aria-label={t("home")}
          >
            <BrandMark />
            <span className="text-[15.5px] font-semibold tracking-tight">JobScraper</span>
          </Link>

          <nav className="hidden items-center gap-7 text-[14.5px] text-muted-foreground md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle className="hidden w-10 px-0 md:inline-flex" />
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link href="/login">
              <LogIn aria-hidden="true" />
              {t("login")}
            </Link>
          </Button>
          <Button asChild variant="contrast" className="hidden sm:inline-flex">
            <Link href="/signup">{t("startFree")}</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-xl md:hidden"
            onClick={() => setIsOpen((current) => !current)}
            aria-label={isOpen ? t("closeNavigation") : t("openNavigation")}
            aria-expanded={isOpen}
          >
            {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </Button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isOpen ? (
          <m.nav
            className="overflow-hidden border-t border-border bg-background p-4 md:hidden"
            aria-label={t("mobileNavigation")}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="mx-auto grid max-w-6xl gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl px-3 py-3 text-[15px] font-medium hover:bg-muted"
                >
                  {t(item.label)}
                </Link>
              ))}
              <Button asChild size="lg" className="mt-2 w-full">
                <Link href="/signup" onClick={() => setIsOpen(false)}>
                  <Rocket aria-hidden="true" />
                  {t("startFree")}
                </Link>
              </Button>
              <div className="mt-2 flex items-center justify-end border-t border-border pt-3">
                <ThemeToggle className="w-10 px-0" />
              </div>
            </div>
          </m.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
