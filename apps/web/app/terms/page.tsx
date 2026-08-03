import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { LegalPage } from "@/components/legal-page";
import { legalDocument } from "@/lib/legal-content";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("terms", await getLocale(), "/terms");
}

export default async function TermsPage() {
  const locale = await getLocale();
  const document = legalDocument("terms", locale, legalVariables());
  return <LegalPage {...document} />;
}

function legalVariables() {
  return {
    supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.app",
    legalEntity: process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME ?? "JobScraper",
    jurisdiction:
      process.env.NEXT_PUBLIC_LEGAL_JURISDICTION ??
      "the jurisdiction identified in your order or invoice",
    legalAddress:
      process.env.NEXT_PUBLIC_LEGAL_ADDRESS ??
      "Business address available on invoices and contractual documents",
    registration:
      process.env.NEXT_PUBLIC_LEGAL_REGISTRATION ??
      "Registration details will be published when the operating entity is finalized",
    hostingProvider:
      process.env.NEXT_PUBLIC_HOSTING_PROVIDER ?? "Vercel and DigitalOcean"
  };
}
