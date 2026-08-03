/**
 * One source of truth for advertised plan prices.
 *
 * Before this existed the Pro price was hardcoded in two places and they had
 * drifted: `/pricing` advertised `$15` while the in-app billing panel said
 * `$49` — a 3x discrepancy between what a visitor was promised and what a
 * signed-in user was shown, on the same product.
 *
 * **These figures are provisional.** They are what the product advertises, not
 * what Stripe charges; the Stripe Price is still the authority at checkout, and
 * a mismatch between the two is a consumer-law problem rather than a cosmetic
 * one. The intended fix is to read the live Price from Stripe so the number
 * cannot drift again. Until then, changing a price means changing it here and
 * in the Stripe dashboard together.
 *
 * Currency is EUR: the product is France-first and the figure was given in
 * French decimal notation. If Stripe is in fact billing USD, this is the one
 * line to change — and the two must agree.
 */
export const planPricing = {
  starter: { amount: 0, currency: "EUR" },
  growth: { amount: 14.98, currency: "EUR" }
} as const;

export type PricedPlan = keyof typeof planPricing;

/**
 * Formats for the reader's locale, so a French visitor sees `14,98 €` and an
 * English one `€14.98`. Whole amounts drop the decimals — `0 €`, not `0,00 €`.
 */
export function formatPlanPrice(locale: string, plan: PricedPlan) {
  const { amount, currency } = planPricing[plan];
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2
  }).format(amount);
}
