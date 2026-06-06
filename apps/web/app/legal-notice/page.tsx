import { LegalPage } from "@/components/legal-page";

const legalEntity = process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME ?? "JobScraper";
const legalAddress = process.env.NEXT_PUBLIC_LEGAL_ADDRESS ?? "Business address available on invoices and contractual documents";
const registration = process.env.NEXT_PUBLIC_LEGAL_REGISTRATION ?? "Registration details will be published when the operating entity is finalized";
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";
const hostingProvider = process.env.NEXT_PUBLIC_HOSTING_PROVIDER ?? "Vercel and Railway";

export default function LegalNoticePage() {
  return (
    <LegalPage
      eyebrow="Publisher information"
      title="Legal Notice"
      updated="June 6, 2026"
      intro="This notice identifies the operator, hosting arrangements, publication responsibility, and rules governing the JobScraper website."
      sections={[
        {
          title: "1. Website Operator",
          body: [
            `Operator: ${legalEntity}`,
            `Business address: ${legalAddress}`,
            `Registration and tax information: ${registration}`,
            `Contact: ${supportEmail}`
          ]
        },
        {
          title: "2. Hosting",
          body: [
            `The service is hosted using ${hostingProvider}, with supporting database, authentication, payment, storage, monitoring, and infrastructure providers as described in the Privacy Policy.`,
            "Provider locations and infrastructure may change to improve reliability, security, and regional availability."
          ]
        },
        {
          title: "3. Publication and Contact",
          body: [
            `${legalEntity} is responsible for publication of the JobScraper website and service.`,
            `Report legal, security, intellectual-property, or content concerns to ${supportEmail}.`
          ]
        },
        {
          title: "4. Intellectual Property",
          body: [
            "JobScraper branding, interface, software, documentation, original text, and visual assets are protected by applicable intellectual-property laws.",
            "Third-party names, job listings, trademarks, and career-page content remain the property of their respective owners and are used only to identify sources and opportunities."
          ]
        },
        {
          title: "5. Accuracy and Availability",
          body: [
            "We work to keep service and legal information current, but third-party listings and links may change without notice.",
            "Use of the service is also governed by the Terms of Service, Privacy Policy, Cookie Policy, and Refund and Cancellation Policy."
          ]
        }
      ]}
    />
  );
}
