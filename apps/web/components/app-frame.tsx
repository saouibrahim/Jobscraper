"use client";

import { useTranslations } from "next-intl";

import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { MotionPage } from "@/components/motion-primitives";
import { WorkspaceSessionProvider } from "@/components/workspace-session";

/**
 * Every workspace page names itself with a key, not with an English string. The
 * previous frame matched the incoming title against a hardcoded `Set` of
 * English phrases and passed anything unmatched through untranslated, which is
 * why the settings page shipped an untranslated eyebrow.
 */
export type WorkspacePageKey =
  | "dashboard"
  | "listings"
  | "applications"
  | "jobPreferences"
  | "cvStudio"
  | "profile"
  | "settings"
  | "admin";

export function AppFrame({
  page,
  actions,
  children
}: {
  page: WorkspacePageKey;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations("WorkspacePages");

  return (
    <WorkspaceSessionProvider>
      <div className="min-h-screen bg-background text-foreground">
        <AppSidebar />
        <div className="md:pl-[4.5rem] xl:pl-64">
          <AppTopbar title={t(page)} actions={actions} />
          <main className="px-4 py-6 sm:px-6 lg:px-8">
            <MotionPage>{children}</MotionPage>
          </main>
        </div>
      </div>
    </WorkspaceSessionProvider>
  );
}
