import type { Metadata } from "next";

import { AppAuthGate } from "@/components/app-auth-gate";
import { LegalAcceptanceGate } from "@/components/legal-acceptance-gate";
import { ProductTour } from "@/components/product-tour";
import { SetupGate } from "@/components/setup-gate";
import { WorkspaceSessionProvider } from "@/components/workspace-session";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata("JobScraper workspace");

/**
 * The session provider sits above the gates rather than inside `AppFrame`,
 * because `SetupGate` needs it and the setup wizard deliberately renders
 * without the frame.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppAuthGate>
      <WorkspaceSessionProvider>
        <LegalAcceptanceGate>
          <SetupGate>
            <ProductTour>{children}</ProductTour>
          </SetupGate>
        </LegalAcceptanceGate>
      </WorkspaceSessionProvider>
    </AppAuthGate>
  );
}
