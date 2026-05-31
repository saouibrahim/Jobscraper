import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Privacy Policy"
      updated="May 29, 2026"
      intro="This starter privacy policy explains the data JobScraper expects to process. Before launch, replace placeholders with your legal entity, processor list, and region-specific requirements."
      sections={[
        {
          title: "1. Information We Collect",
          body: [
            "Account information such as name, email address, authentication identifier, role, and support messages.",
            "Job search information such as target roles, locations, skills, salary preferences, saved searches, selected sources, application status, notes, and uploaded CV content.",
            "Technical information such as IP address, device data, logs, usage events, cookies, and error traces."
          ]
        },
        {
          title: "2. How We Use Information",
          body: [
            "We use information to provide the product, analyze CVs, recommend job sources, rank listings, track applications, process billing, secure the platform, and improve the service.",
            "We do not sell user CVs or application data."
          ]
        },
        {
          title: "3. AI Processing",
          body: [
            "CV text and job information may be sent to the configured AI provider to generate analysis, scores, summaries, suggestions, and related outputs.",
            "The platform owner controls the AI provider key. Users do not receive direct access to that key."
          ]
        },
        {
          title: "4. Service Providers",
          body: [
            "We may use providers for authentication, hosting, databases, object storage, payments, monitoring, analytics, email, and AI processing.",
            "Before launch, list the actual providers you use, such as Clerk, Stripe, AWS, OpenAI, Sentry, and PostHog."
          ]
        },
        {
          title: "5. Retention",
          body: [
            "We retain account, CV, job search, application, billing, and log data as long as needed to provide the service, comply with law, prevent abuse, and resolve disputes.",
            "Users should be able to request deletion of account and CV data through support until automated self-service deletion is implemented."
          ]
        },
        {
          title: "6. User Rights",
          body: [
            "Depending on location, users may have rights to access, correct, delete, export, restrict, or object to processing of personal data.",
            `Requests can be sent to ${supportEmail}.`
          ]
        },
        {
          title: "7. International Transfers",
          body: [
            "If users are in the EEA, UK, or Switzerland and data is processed elsewhere, appropriate safeguards may be required.",
            "Before launch, confirm your hosting region, provider contracts, and transfer mechanisms."
          ]
        },
        {
          title: "8. Contact",
          body: [`Privacy questions can be sent to ${supportEmail}.`]
        }
      ]}
    />
  );
}
