import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function CookiesPage() {
  return (
    <LegalPage
      eyebrow="Browser storage"
      title="Cookie Policy"
      updated="June 7, 2026"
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
          title: "2. Preference Storage",
          body: [
            "Preference storage may remember settings such as session persistence, interface choices, and dismissed notices.",
            "You may clear this data through browser controls, although some settings will need to be selected again."
          ]
        },
        {
          title: "3. Analytics and Diagnostics",
          body: [
            "With your permission, JobScraper uses Google Analytics to measure traffic, page usage, campaign performance, and product adoption.",
            "Google Analytics is not loaded until you enable Analytics. GA4 may then use first-party cookies such as _ga and _ga_<container-id> to distinguish users and maintain session state.",
            "You can withdraw Analytics permission at any time through Cookie settings. JobScraper then stops sending analytics events and attempts to remove its accessible first-party GA cookies."
          ]
        },
        {
          title: "4. Advertising Storage",
          body: [
            "Advertising storage is optional and remains off unless you enable it. It may support rewarded advertisements for free-plan scraping if and when that feature is activated.",
            "Enabling Advertising is separate from enabling Analytics. The availability and data practices of an advertisement are also governed by the relevant ad provider."
          ]
        },
        {
          title: "5. Managing Cookies",
          body: [
            "Most browsers allow you to inspect, block, or delete cookies and site data. Blocking essential storage may prevent login, billing, or saved settings from working correctly.",
            "Use the Cookie settings link in the website footer or CRM Settings page to change optional categories. Rejecting optional cookies is offered as directly as accepting them."
          ]
        },
        {
          title: "6. Contact",
          body: [`Questions about cookies or browser storage can be sent to ${supportEmail}.`]
        }
      ]}
    />
  );
}
