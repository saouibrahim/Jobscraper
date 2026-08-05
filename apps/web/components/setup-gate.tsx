"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";

import { WorkspaceLoading } from "@/components/workspace-loading";
import { useWorkspaceSession } from "@/components/workspace-session";

/** The wizard's own route, which must render rather than redirect to itself. */
export const setupRoute = "/workspace/welcome";

/**
 * The fourth gate: `AppAuthGate` → `LegalAcceptanceGate` → `SetupGate` →
 * `ProductTour`.
 *
 * It redirects rather than rendering the wizard inline. A multi-step flow shown
 * as an invisible gate would give every step the same URL and break the back
 * button, so the wizard is a real route and this only decides who goes there.
 *
 * Completion is read from the shared session, not fetched here — resolving the
 * same question independently in two places is what made the Application
 * Tracker flicker in Phase 4.
 */
export function SetupGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Setup");
  const session = useWorkspaceSession();
  const pathname = usePathname();
  const router = useRouter();

  const onSetupRoute = pathname === setupRoute;
  const needsSetup =
    session.status === "ready" && session.profile !== null && !session.hasCompletedSetup;

  useEffect(() => {
    if (needsSetup && !onSetupRoute) {
      router.replace(setupRoute);
    }
  }, [needsSetup, onSetupRoute, router]);

  // The wizard route renders for everyone. A finished account that navigates
  // there deliberately is not doing anything wrong, and the page itself offers
  // the way back to the workspace.
  if (onSetupRoute) {
    return <>{children}</>;
  }

  // Hold the workspace back while the redirect is in flight. Without this the
  // dashboard paints its empty states for a frame first, which is precisely the
  // impression the FTUE exists to prevent.
  if (needsSetup) {
    return <WorkspaceLoading fullScreen message={t("preparing")} />;
  }

  return <>{children}</>;
}
