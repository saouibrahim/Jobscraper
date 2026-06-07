import { AppAuthGate } from "@/components/app-auth-gate";
import { LegalAcceptanceGate } from "@/components/legal-acceptance-gate";
import { ProductTour } from "@/components/product-tour";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppAuthGate>
      <LegalAcceptanceGate>
        <ProductTour>{children}</ProductTour>
      </LegalAcceptanceGate>
    </AppAuthGate>
  );
}
