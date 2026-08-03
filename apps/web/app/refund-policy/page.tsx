import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { LegalPage } from "@/components/legal-page";
import { legalDocument } from "@/lib/legal-content";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("refunds", await getLocale(), "/refund-policy");
}

export default async function RefundPolicyPage() {
  const locale = await getLocale();
  return <LegalPage {...legalDocument("refunds", locale, legalVariables())} />;
}

function legalVariables() {
  return {
    supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.app",
    legalEntity: process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME ?? "JobScraper",
    jurisdiction: process.env.NEXT_PUBLIC_LEGAL_JURISDICTION ?? "the applicable jurisdiction",
    legalAddress: process.env.NEXT_PUBLIC_LEGAL_ADDRESS ?? "Business address available on invoices",
    registration: process.env.NEXT_PUBLIC_LEGAL_REGISTRATION ?? "Registration details pending",
    hostingProvider: process.env.NEXT_PUBLIC_HOSTING_PROVIDER ?? "Vercel and DigitalOcean"
  };
}
