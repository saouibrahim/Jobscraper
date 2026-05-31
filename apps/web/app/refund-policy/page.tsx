import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function RefundPolicyPage() {
  return (
    <LegalPage
      eyebrow="Billing"
      title="Refund and Cancellation Policy"
      updated="May 29, 2026"
      intro="This starter policy is written for a SaaS subscription product. Confirm final terms with counsel and your payment provider before launch."
      sections={[
        {
          title: "1. Free Trials",
          body: [
            "If a free trial is offered, the trial length and conversion terms should be shown clearly before checkout.",
            "Users can avoid paid renewal by cancelling before the trial ends."
          ]
        },
        {
          title: "2. Subscription Renewals",
          body: [
            "Paid subscriptions renew automatically on the billing interval selected at checkout unless cancelled before renewal.",
            "Subscription access continues until the end of the paid billing period unless otherwise stated."
          ]
        },
        {
          title: "3. Cancellation",
          body: [
            "Customers should be able to cancel from billing settings after Stripe is connected.",
            `If self-service cancellation is unavailable, email ${supportEmail} and we will help cancel the subscription.`
          ]
        },
        {
          title: "4. Refunds",
          body: [
            "Refunds are generally not provided for partial billing periods after a subscription renews, except where required by law or where a billing error occurred.",
            "If you believe there was a duplicate charge, accidental renewal, or technical issue that prevented use of the service, contact support within 14 days."
          ]
        },
        {
          title: "5. Plan Changes",
          body: [
            "Upgrades may take effect immediately and may be prorated by the billing provider.",
            "Downgrades usually take effect at the next billing cycle unless the billing provider supports immediate proration."
          ]
        },
        {
          title: "6. Contact",
          body: [`Billing questions can be sent to ${supportEmail}.`]
        }
      ]}
    />
  );
}
