import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

export default function RefundPolicyPage() {
  return (
    <LegalPage
      eyebrow="Subscriptions and billing"
      title="Refund and Cancellation Policy"
      updated="June 6, 2026"
      intro="This policy explains renewals, cancellation, plan changes, and refund requests. Mandatory consumer rights continue to apply regardless of this policy."
      sections={[
        {
          title: "1. Trials and Promotions",
          body: [
            "When a trial or promotion is offered, its duration, included features, price after the promotional period, and cancellation deadline will be displayed before confirmation.",
            "Unless checkout states otherwise, a trial that requires payment details may convert to a paid subscription if it is not cancelled before the trial ends."
          ]
        },
        {
          title: "2. Automatic Renewal",
          body: [
            "Subscriptions renew at the interval selected at checkout until cancelled. The payment method on file will be charged the then-current price and applicable taxes.",
            "Where required, renewal information or price changes will be communicated in advance."
          ]
        },
        {
          title: "3. How to Cancel",
          body: [
            "You may cancel through Settings and the Stripe customer portal when available. Cancellation prevents future renewals and normally leaves paid access available until the current billing period ends.",
            `If self-service cancellation is unavailable, contact ${supportEmail} from the account email address.`
          ]
        },
        {
          title: "4. Refund Requests",
          body: [
            "Except where required by law, fees are generally non-refundable after a billing period begins and we do not provide prorated refunds for unused time.",
            "We will review requests involving duplicate charges, incorrect amounts, unauthorized billing, or a verified service failure that materially prevented use.",
            `Send billing disputes to ${supportEmail} promptly and, where possible, within 14 days of the charge.`
          ]
        },
        {
          title: "5. Consumer Withdrawal Rights",
          body: [
            "Consumers in some jurisdictions may have a statutory right to withdraw from an online service contract within a specified period.",
            "If you expressly request immediate digital-service performance during a withdrawal period, applicable law may permit a proportionate charge or may affect the withdrawal right after full performance. Checkout will request any consent required by law.",
            "Nothing in this policy limits rights that cannot be waived."
          ]
        },
        {
          title: "6. Upgrades and Downgrades",
          body: [
            "Upgrades may take effect immediately and may be prorated. Downgrades normally take effect at the next renewal unless checkout states otherwise.",
            "Reducing a plan may disable features or prevent new activity above the lower plan's limits; it will not intentionally delete account data without notice."
          ]
        },
        {
          title: "7. Chargebacks and Contact",
          body: [
            "Please contact support before filing a chargeback so we can investigate and resolve billing errors. Fraudulent or abusive chargebacks may result in account restriction.",
            `Billing questions can be sent to ${supportEmail}.`
          ]
        }
      ]}
    />
  );
}
