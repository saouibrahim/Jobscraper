import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function CookiesPage() {
  return (
    <LegalPage
      eyebrow="Browser storage"
      title="Cookie Policy"
      updated="June 6, 2026"
      intro="This policy explains how JobScraper uses cookies and similar browser storage to authenticate users, secure sessions, remember choices, and understand product performance."
      sections={[
        {
          title: "1. Essential Storage",
          body: [
            "Essential cookies and browser storage keep users signed in, protect authentication flows, remember security choices, prevent abuse, and maintain application state.",
            "These technologies are required for requested service functionality and cannot always be disabled without making the account or application unusable."
          ]
        },
        {
          title: "2. Preferences",
          body: [
            "Preference storage may remember settings such as session persistence, interface choices, and dismissed notices.",
            "You may clear this data through browser controls, although some settings will need to be selected again."
          ]
        },
        {
          title: "3. Analytics and Diagnostics",
          body: [
            "With your permission, JobScraper uses Google Analytics to measure traffic, page usage, campaign performance, and product adoption.",
            "Google Analytics is not loaded until you accept analytics in the consent banner. You can withdraw consent by clearing JobScraper site data in your browser and choosing Essential only on your next visit."
          ]
        },
        {
          title: "4. Managing Cookies",
          body: [
            "Most browsers allow you to inspect, block, or delete cookies and site data. Blocking essential storage may prevent login, billing, or saved settings from working correctly.",
            "Where a consent manager is displayed, you can use it to change optional-cookie preferences."
          ]
        },
        {
          title: "5. Contact",
          body: [`Questions about cookies or browser storage can be sent to ${supportEmail}.`]
        }
      ]}
    />
  );
}
