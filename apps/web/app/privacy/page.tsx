import { LegalPage } from "@/components/legal-page";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";
const legalEntity = process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME ?? "JobScraper";

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy and data protection"
      title="Privacy Policy"
      updated="June 7, 2026"
      intro={`This policy explains how ${legalEntity} collects, uses, stores, and protects personal data when people visit JobScraper or use its job discovery, CV analysis, matching, and application-management services.`}
      sections={[
        {
          title: "1. Who Controls Your Data",
          body: [
            `${legalEntity} is responsible for the personal data described in this policy. Privacy and data-rights requests may be sent to ${supportEmail}.`,
            "Where an organization provides JobScraper to its candidates or members, that organization may separately control information it submits or manages."
          ]
        },
        {
          title: "2. Information We Process",
          body: [
            "Account data includes your name, email address, authentication identifier, organization membership, plan, role, and account settings.",
            "Job-search data includes target roles, locations, skills, salary and contract preferences, selected sources, saved jobs, application stages, notes, reminders, and communications you choose to store.",
            "CV data includes uploaded files, extracted text, work history, education, skills, languages, contact details contained in the document, analysis results, and job compatibility scores.",
            "Technical and support data may include IP address, device and browser information, timestamps, security events, diagnostic logs, usage events, cookie identifiers, and messages sent to support."
          ]
        },
        {
          title: "3. Why We Process Data",
          body: [
            "We process data to create and secure accounts, provide requested product features, analyze CVs, discover public job sources, rank opportunities, track applications, provide support, process payments, prevent abuse, and maintain service reliability.",
            "Depending on the context and applicable law, processing is based on performance of our contract with you, your consent, compliance with legal obligations, or legitimate interests such as platform security, fraud prevention, product reliability, and service improvement.",
            "Where consent is the legal basis, you may withdraw it at any time without affecting processing already performed."
          ]
        },
        {
          title: "4. Intelligent Processing and Matching",
          body: [
            "JobScraper may send selected CV text, profile information, and job descriptions to the platform's configured model provider to produce summaries, preference suggestions, compatibility scores, cover-letter drafts, and prioritization assistance.",
            "These outputs are recommendations. JobScraper does not make hiring decisions and does not guarantee employment outcomes. Users should review generated content before relying on it or sending it to an employer.",
            "The current product does not use automated processing to make a legally significant employment decision on behalf of an employer."
          ]
        },
        {
          title: "5. Public Job Information",
          body: [
            "JobScraper processes job information made publicly available by employers, applicant-tracking systems, official employment APIs, and permitted public career pages.",
            "We do not intentionally collect private applicant data from job sources, bypass authentication, solve captchas, or access paywalled or restricted content."
          ]
        },
        {
          title: "6. Service Providers",
          body: [
            "We may use vetted providers for authentication, hosting, databases, file storage, payments, email, analytics, error monitoring, customer support, and model processing.",
            "Providers receive only the information reasonably needed for their role and are subject to contractual, confidentiality, and security obligations where required.",
            "Current infrastructure may include Clerk, Vercel, Railway, Supabase, Stripe, Google Analytics, Google Ad Manager, and the model provider selected by the JobScraper administrator.",
            "Google Analytics is loaded only after analytics consent. Free users may voluntarily watch a rewarded advertisement to unlock a manual scraping run when that feature is enabled; ad providers may process device, browser, IP, consent, and interaction data under their own privacy terms.",
            "Accepting the Terms does not opt you into analytics or advertising. Those optional choices are controlled separately through Cookie settings."
          ]
        },
        {
          title: "7. International Transfers",
          body: [
            "Some providers may process data outside your country. Where required, we rely on recognized transfer mechanisms, contractual safeguards, adequacy decisions, or another lawful basis.",
            "Contact us for information about safeguards relevant to your account and location."
          ]
        },
        {
          title: "8. Retention and Deletion",
          body: [
            "Account and product data is retained while your account is active and for a limited period afterward when needed for security, backup restoration, billing, dispute resolution, or legal compliance.",
            "Deleted CVs and account data are removed from active systems without undue delay, subject to limited backup, fraud-prevention, and legal-retention requirements.",
            "Specific retention periods may vary by data category and contractual requirements."
          ]
        },
        {
          title: "9. Your Rights",
          body: [
            "Depending on your location, you may have rights to access, correct, delete, export, restrict, or object to processing, and to withdraw consent.",
            `Submit a request to ${supportEmail}. We may need to verify your identity before completing it. You may also have the right to complain to your local data-protection authority.`
          ]
        },
        {
          title: "10. Security",
          body: [
            "We use tenant isolation, authenticated access, encrypted transport, restricted administrative credentials, provider access controls, logging, and other organizational and technical measures designed to protect personal data.",
            "No online service can guarantee absolute security. Users must protect their credentials and notify us promptly of suspected unauthorized access."
          ]
        },
        {
          title: "11. Children",
          body: [
            "JobScraper is not intended for children under 16, or a higher minimum age where required by local law. We do not knowingly collect children's personal data without appropriate authorization."
          ]
        },
        {
          title: "12. Consent and Agreement Records",
          body: [
            "We record the account identifier, acceptance time, and versions of the Terms and Privacy Policy accepted through the service.",
            "Cookie preferences are stored separately in the browser and can be changed at any time through Cookie settings."
          ]
        },
        {
          title: "13. Policy Changes and Contact",
          body: [
            "We may update this policy when the product, providers, or legal requirements change. Material changes will be communicated through the service or another appropriate channel.",
            `Questions and privacy requests can be sent to ${supportEmail}.`
          ]
        }
      ]}
    />
  );
}
