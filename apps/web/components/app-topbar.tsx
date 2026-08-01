"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";

import { AppSidebarSheetBody } from "@/components/app-sidebar";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * Page context and account controls only. Navigation lives in the sidebar; below
 * `md` this bar's menu button opens that same sidebar as a sheet.
 */
export function AppTopbar({ title, actions }: { title: string; actions?: React.ReactNode }) {
  const t = useTranslations("AppNavigation");

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="flex min-h-[4.5rem] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Every row inside is a SheetClose, so navigating dismisses the sheet. */}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="rounded-xl md:hidden" aria-label={t("openMenu")}>
              <Menu className="size-4" aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent closeLabel={t("closeMenu")}>
            <SheetTitle className="sr-only">{t("applicationMenu")}</SheetTitle>
            <AppSidebarSheetBody />
          </SheetContent>
        </Sheet>

        <h1 className="min-w-0 flex-1 truncate text-xl font-medium tracking-tighter sm:text-2xl">
          {title}
        </h1>

        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
