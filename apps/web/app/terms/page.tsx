import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      updated="May 29, 2026"
      intro="These starter terms describe how JobScraper may be used. Have counsel review them before collecting payments or launching publicly."
      sections={[
        {
          title: "1. Service",
          body: [
            "JobScraper provides job source management, listing aggregation, CV analysis, AI-assisted matching, and application tracking tools.",
            "We may improve, change, suspend, or discontinue parts of the service as the product evolves."
          ]
        },
        {
          title: "2. Accounts",
          body: [
            "You are responsible for the accuracy of your account information and for keeping your login credentials secure.",
            "You must not share access in a way that bypasses plan limits, security controls, or billing rules."
          ]
        },
        {
          title: "3. Acceptable Use",
          body: [
            "You may not use JobScraper to violate laws, infringe third-party rights, bypass access controls, overload external services, or collect data you are not allowed to collect.",
            "Restricted sources such as LinkedIn or Glassdoor should only be used through official APIs, partner feeds, user-authorized exports, or explicit authorization."
          ]
        },
        {
          title: "4. AI Outputs",
          body: [
            "AI-generated CV feedback, matching scores, summaries, and cover letter drafts are assistance tools, not guaranteed career, legal, or employment advice.",
            "You are responsible for reviewing outputs before using them in applications or communications."
          ]
        },
        {
          title: "5. Billing",
          body: [
            "Paid plans renew on the billing interval shown at checkout unless cancelled before renewal.",
            "Plan limits may include active sources, scraped listings, browser minutes, AI usage, seats, storage, or API usage."
          ]
        },
        {
          title: "6. Termination",
          body: [
            "You may cancel your account or paid subscription according to the cancellation policy.",
            "We may suspend or terminate access for abuse, non-payment, security risk, or violation of these terms."
          ]
        },
        {
          title: "7. Contact",
          body: [`Questions about these terms can be sent to ${supportEmail}.`]
        }
      ]}
    />
  );
}
