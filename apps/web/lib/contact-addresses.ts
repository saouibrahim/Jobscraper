/**
 * The public-facing addresses, in one place.
 *
 * Seven files used to carry their own `process.env.X ?? "support@jobscraper.app"`
 * fallback, so changing the published address meant finding all seven and
 * agreeing with them. They are read here once instead.
 *
 * Two addresses, because they answer different things: the legal pages and the
 * footer point at support, which is where account, privacy and billing requests
 * go; the contact page points at the general enquiry address.
 *
 * These are the *displayed* addresses. The contact form does not send mail to
 * them — it posts through `reportSupportEvent` to the support webhook, so
 * changing an address here does not change where a submitted form arrives.
 *
 * The env vars still win, which matters: the deployed value is what visitors
 * actually see, and a code default cannot override an env var already set in
 * Vercel.
 */
export const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "help@jobscraper.app";

export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "contact@jobscraper.app";
