import type { LegalSection } from "@/components/legal-page";

export type LegalDocument = {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

type LegalVariables = {
  supportEmail: string;
  legalEntity: string;
  jurisdiction: string;
  legalAddress: string;
  registration: string;
  hostingProvider: string;
};

export function legalDocument(
  key: "terms" | "privacy" | "cookies" | "refunds" | "notice",
  locale: string,
  variables: LegalVariables
): LegalDocument {
  return locale === "fr"
    ? frenchDocuments(variables)[key]
    : englishDocuments(variables)[key];
}

function englishDocuments(v: LegalVariables) {
  return {
    terms: {
      eyebrow: "Service agreement",
      title: "Terms of Service",
      updated: "June 22, 2026",
      intro: `These Terms govern access to JobScraper, a job search automation service operated by ${v.legalEntity}. By creating an account or using the service, you agree to these Terms.`,
      sections: [
        section("1. Eligibility and Accounts",
          "You must have legal capacity to enter a contract and must provide accurate account information. If you use JobScraper for an organization, you confirm that you are authorized to bind that organization.",
          "You are responsible for protecting your credentials, account activity, and authorized users. Notify us promptly if you suspect unauthorized access."
        ),
        section("2. The Service",
          "JobScraper provides public-source job discovery, aggregation, CV analysis, opportunity ranking, application assistance, and application tracking.",
          "Features, source availability, limits, and integrations may change as employers, ATS providers, laws, and third-party services evolve.",
          "We may suspend a feature or source when continued operation creates a security, legal, technical, or third-party compliance risk."
        ),
        section("3. Acceptable Use",
          "You may not use JobScraper unlawfully; bypass authentication, captchas, paywalls, robots controls, or technical restrictions; interfere with external services; distribute malware; probe security; scrape personal profiles; or infringe privacy, database, intellectual-property, or contractual rights.",
          "You may not resell, reverse engineer, copy, or provide unauthorized access to the service, except where applicable law expressly permits it.",
          "You are responsible for confirming that your use of a source, exported data, generated message, or application complies with applicable law and the source's terms."
        ),
        section("4. Your Content",
          "You retain ownership of CVs, profile content, notes, and other material you submit. You grant us a limited license to host, process, transform, and transmit that content only as needed to operate, secure, and improve the service.",
          "You confirm that you have the rights and permissions needed to submit your content and that it does not unlawfully contain another person's confidential or personal information."
        ),
        section("5. Job Listings and Third-Party Services",
          "Job listings, employer pages, ATS feeds, and application sites are controlled by third parties. A listing may change, expire, contain inaccuracies, or become unavailable without notice.",
          "JobScraper does not endorse employers, verify every listing, submit applications unless a feature clearly says so, or guarantee interviews, offers, responses, or employment.",
          "Third-party services have their own terms and privacy practices. Your use of them is between you and the relevant provider."
        ),
        section("6. Intelligent Assistance",
          "Compatibility scores, CV critiques, summaries, recommendations, cover letters, and messages are generated assistance and may be incomplete or incorrect.",
          "You must review outputs before using them. Do not submit false qualifications, misleading claims, or confidential employer information through the service."
        ),
        section("7. Plans, Billing, and Taxes",
          "Paid plans, billing intervals, usage limits, and prices are shown at checkout. Subscriptions renew automatically until cancelled unless checkout states otherwise.",
          "Free-plan manual scraping may require a voluntary rewarded advertisement. Automatic monitoring cadence, market coverage, advertising requirements, and fair-use limits may differ by plan and are shown in the product or pricing page.",
          "You authorize our payment provider to charge applicable fees and taxes. Failed payment may result in restricted or suspended access.",
          "Cancellation and refund rules are described in the Refund and Cancellation Policy and do not limit mandatory consumer rights."
        ),
        section("8. Suspension and Termination",
          "You may stop using the service and may delete your account through available settings.",
          "We may restrict or terminate access for non-payment, abuse, security threats, legal requirements, material breach, or conduct that risks harm to users, JobScraper, or third parties.",
          "Provisions concerning ownership, payment, disclaimers, liability, and disputes survive termination where their nature requires."
        ),
        section("9. Intellectual Property",
          "The service, software, branding, documentation, and non-user content are owned by or licensed to JobScraper and are protected by applicable intellectual-property laws.",
          "Feedback may be used to improve the service without obligation, provided we do not publicly identify you without permission."
        ),
        section("10. Disclaimers",
          "To the extent permitted by law, the service is provided on an as-is and as-available basis. We do not warrant uninterrupted operation, permanent source availability, error-free outputs, or particular employment results.",
          "Nothing in these Terms excludes warranties or rights that cannot lawfully be excluded."
        ),
        section("11. Limitation of Liability",
          "To the maximum extent permitted by law, JobScraper is not liable for indirect, incidental, special, consequential, or punitive damages, lost opportunities, lost profits, or loss caused by third-party listings or services.",
          "Where liability may lawfully be limited, aggregate liability relating to the service will not exceed the amount you paid JobScraper during the 12 months before the event giving rise to the claim.",
          "These limitations do not apply where prohibited, including liability that cannot be excluded under consumer law."
        ),
        section("12. Electronic Acceptance and Changes",
          "Selecting the acceptance checkbox and continuing creates an electronic record that you accepted the displayed versions of these Terms and the Privacy Policy.",
          "If we make a material change, we may require you to review and accept a new version before continuing to use the account.",
          "Translations may be provided for convenience. Unless mandatory local law requires otherwise, the English version controls if translated wording conflicts."
        ),
        section("13. Governing Terms and Contact",
          `These Terms are governed by the laws of ${v.jurisdiction}, without overriding mandatory consumer protections that apply in your country.`,
          "Before starting formal proceedings, both parties should attempt in good faith to resolve the issue through support.",
          `Questions about these Terms can be sent to ${v.supportEmail}.`
        )
      ]
    },
    privacy: {
      eyebrow: "Privacy and data protection",
      title: "Privacy Policy",
      updated: "June 22, 2026",
      intro: `This policy explains how ${v.legalEntity} collects, uses, stores, and protects personal data when people visit JobScraper or use its job discovery, CV analysis, matching, and application-management services.`,
      sections: [
        section("1. Who Controls Your Data",
          `${v.legalEntity} is responsible for the personal data described in this policy. Privacy and data-rights requests may be sent to ${v.supportEmail}.`,
          "Where an organization provides JobScraper to its candidates or members, that organization may separately control information it submits or manages."
        ),
        section("2. Information We Process",
          "Account data includes your name, email address, authentication identifier, organization membership, plan, role, and account settings.",
          "Job-search data includes target roles, locations, skills, salary and work-type preferences, saved jobs, application stages, notes, reminders, and communications you choose to store.",
          "CV data includes uploaded files, extracted text, work history, education, skills, languages, contact details contained in the document, analysis results, and job compatibility scores.",
          "Technical and support data may include IP address, device and browser information, timestamps, security events, diagnostic logs, usage events, cookie identifiers, and messages sent to support."
        ),
        section("3. Why We Process Data",
          "We process data to create and secure accounts, provide requested product features, analyze CVs, discover public job listings, rank opportunities, track applications, provide support, process payments, prevent abuse, and maintain service reliability.",
          "Depending on the context and applicable law, processing is based on performance of our contract with you, your consent, compliance with legal obligations, or legitimate interests such as platform security, fraud prevention, product reliability, and service improvement.",
          "Where consent is the legal basis, you may withdraw it at any time without affecting processing already performed."
        ),
        section("4. Intelligent Processing and Matching",
          "JobScraper may send selected CV text, profile information, and job descriptions to the platform's configured model provider to produce summaries, preference suggestions, compatibility scores, application drafts, and prioritization assistance.",
          "These outputs are recommendations. JobScraper does not make hiring decisions and does not guarantee employment outcomes. Users should review generated content before relying on it or sending it to an employer.",
          "The current product does not use automated processing to make a legally significant employment decision on behalf of an employer."
        ),
        section("5. Public Job Information",
          "JobScraper processes job information made publicly available by employers, applicant-tracking systems, official employment APIs, and permitted public career pages.",
          "We do not intentionally collect private applicant data from job sources, bypass authentication, solve captchas, or access paywalled or restricted content."
        ),
        section("6. Service Providers",
          "We may use vetted providers for authentication, hosting, databases, file storage, payments, email, analytics, error monitoring, customer support, and model processing.",
          "Providers receive only the information reasonably needed for their role and are subject to contractual, confidentiality, and security obligations where required.",
          "Current infrastructure may include Clerk, Vercel, DigitalOcean, Supabase, Stripe, Google Analytics, Google Ad Manager, and the model provider selected by the JobScraper administrator.",
          "Google Analytics is loaded only after analytics consent. Free users may voluntarily watch a rewarded advertisement to unlock a manual scraping run when that feature is enabled.",
          "Accepting the Terms does not opt you into analytics or advertising. Those optional choices are controlled separately through Cookie settings."
        ),
        section("7. International Transfers",
          "Some providers may process data outside your country. Where required, we rely on recognized transfer mechanisms, contractual safeguards, adequacy decisions, or another lawful basis.",
          "Contact us for information about safeguards relevant to your account and location."
        ),
        section("8. Retention and Deletion",
          "Account and product data is retained while your account is active and for a limited period afterward when needed for security, backup restoration, billing, dispute resolution, or legal compliance.",
          "Deleted CVs and account data are removed from active systems without undue delay, subject to limited backup, fraud-prevention, and legal-retention requirements.",
          "Specific retention periods may vary by data category and contractual requirements."
        ),
        section("9. Your Rights",
          "Depending on your location, you may have rights to access, correct, delete, export, restrict, or object to processing, and to withdraw consent.",
          `Submit a request to ${v.supportEmail}. We may need to verify your identity before completing it. You may also have the right to complain to your local data-protection authority.`
        ),
        section("10. Security",
          "We use tenant isolation, authenticated access, encrypted transport, restricted administrative credentials, provider access controls, logging, and other organizational and technical measures designed to protect personal data.",
          "No online service can guarantee absolute security. Users must protect their credentials and notify us promptly of suspected unauthorized access."
        ),
        section("11. Children",
          "JobScraper is not intended for children under 16, or a higher minimum age where required by local law. We do not knowingly collect children's personal data without appropriate authorization."
        ),
        section("12. Consent and Agreement Records",
          "We record the account identifier, acceptance time, and versions of the Terms and Privacy Policy accepted through the service.",
          "Cookie preferences are stored separately in the browser and can be changed at any time through Cookie settings."
        ),
        section("13. Policy Changes and Contact",
          "We may update this policy when the product, providers, or legal requirements change. Material changes will be communicated through the service or another appropriate channel.",
          `Questions and privacy requests can be sent to ${v.supportEmail}.`
        )
      ]
    },
    cookies: {
      eyebrow: "Browser storage",
      title: "Cookie Policy",
      updated: "June 22, 2026",
      intro: "This policy explains how JobScraper uses cookies and similar browser storage to authenticate users, secure sessions, remember choices, and understand product performance.",
      sections: [
        section("1. Essential Storage",
          "Essential cookies and browser storage keep users signed in, protect authentication flows, remember security choices, prevent abuse, and maintain application state.",
          "These technologies are required for requested service functionality and cannot always be disabled without making the account or application unusable."
        ),
        section("2. Preference Storage",
          "Preference storage may remember settings such as session persistence, interface language, color theme, and dismissed notices.",
          "You may clear this data through browser controls, although some settings will need to be selected again."
        ),
        section("3. Analytics and Diagnostics",
          "With your permission, JobScraper uses Google Analytics to measure traffic, page usage, campaign performance, and product adoption.",
          "Google Analytics is not loaded until you enable Analytics. GA4 may then use first-party cookies such as _ga and _ga_<container-id> to distinguish users and maintain session state.",
          "You can withdraw Analytics permission at any time through Cookie settings. JobScraper then stops sending analytics events and attempts to remove its accessible first-party GA cookies."
        ),
        section("4. Advertising Storage",
          "Advertising storage is optional and remains off unless you enable it. It may support rewarded advertisements for free-plan scraping if and when that feature is activated.",
          "Enabling Advertising is separate from enabling Analytics. The availability and data practices of an advertisement are also governed by the relevant ad provider."
        ),
        section("5. Managing Cookies",
          "Most browsers allow you to inspect, block, or delete cookies and site data. Blocking essential storage may prevent login, billing, or saved settings from working correctly.",
          "Use the Cookie settings link in the website footer or CRM Settings page to change optional categories. Rejecting optional cookies is offered as directly as accepting them."
        ),
        section("6. Contact", `Questions about cookies or browser storage can be sent to ${v.supportEmail}.`)
      ]
    },
    refunds: {
      eyebrow: "Subscriptions and billing",
      title: "Refund and Cancellation Policy",
      updated: "June 22, 2026",
      intro: "This policy explains renewals, cancellation, plan changes, and refund requests. Mandatory consumer rights continue to apply regardless of this policy.",
      sections: [
        section("1. Trials and Promotions",
          "When a trial or promotion is offered, its duration, included features, price after the promotional period, and cancellation deadline will be displayed before confirmation.",
          "Unless checkout states otherwise, a trial that requires payment details may convert to a paid subscription if it is not cancelled before the trial ends."
        ),
        section("2. Automatic Renewal",
          "Subscriptions renew at the interval selected at checkout until cancelled. The payment method on file will be charged the then-current price and applicable taxes.",
          "Where required, renewal information or price changes will be communicated in advance."
        ),
        section("3. How to Cancel",
          "You may cancel through Settings and the Stripe customer portal when available. Cancellation prevents future renewals and normally leaves paid access available until the current billing period ends.",
          `If self-service cancellation is unavailable, contact ${v.supportEmail} from the account email address.`
        ),
        section("4. Refund Requests",
          "Except where required by law, fees are generally non-refundable after a billing period begins and we do not provide prorated refunds for unused time.",
          "We will review requests involving duplicate charges, incorrect amounts, unauthorized billing, or a verified service failure that materially prevented use.",
          `Send billing disputes to ${v.supportEmail} promptly and, where possible, within 14 days of the charge.`
        ),
        section("5. Consumer Withdrawal Rights",
          "Consumers in some jurisdictions may have a statutory right to withdraw from an online service contract within a specified period.",
          "If you expressly request immediate digital-service performance during a withdrawal period, applicable law may permit a proportionate charge or may affect the withdrawal right after full performance.",
          "Nothing in this policy limits rights that cannot be waived."
        ),
        section("6. Upgrades and Downgrades",
          "Upgrades may take effect immediately and may be prorated. Downgrades normally take effect at the next renewal unless checkout states otherwise.",
          "Reducing a plan may disable features or prevent new activity above the lower plan's limits; it will not intentionally delete account data without notice."
        ),
        section("7. Chargebacks and Contact",
          "Please contact support before filing a chargeback so we can investigate and resolve billing errors. Fraudulent or abusive chargebacks may result in account restriction.",
          `Billing questions can be sent to ${v.supportEmail}.`
        )
      ]
    },
    notice: {
      eyebrow: "Publisher information",
      title: "Legal Notice",
      updated: "June 22, 2026",
      intro: "This notice identifies the operator, hosting arrangements, publication responsibility, and rules governing the JobScraper website.",
      sections: [
        section("1. Website Operator",
          `Operator: ${v.legalEntity}`,
          `Business address: ${v.legalAddress}`,
          `Registration and tax information: ${v.registration}`,
          `Contact: ${v.supportEmail}`
        ),
        section("2. Hosting",
          `The service is hosted using ${v.hostingProvider}, with supporting database, authentication, payment, storage, monitoring, and infrastructure providers as described in the Privacy Policy.`,
          "Provider locations and infrastructure may change to improve reliability, security, and regional availability."
        ),
        section("3. Publication and Contact",
          `${v.legalEntity} is responsible for publication of the JobScraper website and service.`,
          `Report legal, security, intellectual-property, or content concerns to ${v.supportEmail}.`
        ),
        section("4. Intellectual Property",
          "JobScraper branding, interface, software, documentation, original text, and visual assets are protected by applicable intellectual-property laws.",
          "Third-party names, job listings, trademarks, and career-page content remain the property of their respective owners and are used only to identify sources and opportunities."
        ),
        section("5. Accuracy and Availability",
          "We work to keep service and legal information current, but third-party listings and links may change without notice.",
          "Use of the service is also governed by the Terms of Service, Privacy Policy, Cookie Policy, and Refund and Cancellation Policy."
        )
      ]
    }
  } satisfies Record<string, LegalDocument>;
}

function frenchDocuments(v: LegalVariables) {
  return {
    terms: {
      eyebrow: "Contrat de service",
      title: "Conditions d'utilisation",
      updated: "22 juin 2026",
      intro: `Les présentes Conditions régissent l'accès à JobScraper, un service d'automatisation de la recherche d'emploi exploité par ${v.legalEntity}. En créant un compte ou en utilisant le service, vous acceptez ces Conditions.`,
      sections: [
        section("1. Éligibilité et comptes",
          "Vous devez avoir la capacité juridique de conclure un contrat et fournir des informations de compte exactes. Si vous utilisez JobScraper pour une organisation, vous confirmez être autorisé à engager cette organisation.",
          "Vous êtes responsable de la protection de vos identifiants, de l'activité de votre compte et des utilisateurs autorisés. Informez-nous rapidement en cas de suspicion d'accès non autorisé."
        ),
        section("2. Le service",
          "JobScraper fournit la découverte et l'agrégation d'offres publiques, l'analyse de CV, le classement des opportunités, l'aide à la candidature et le suivi des candidatures.",
          "Les fonctionnalités, la disponibilité des sources, les limites et les intégrations peuvent évoluer avec les employeurs, les fournisseurs ATS, la législation et les services tiers.",
          "Nous pouvons suspendre une fonctionnalité ou une source lorsque son maintien présente un risque de sécurité, juridique, technique ou de conformité avec un tiers."
        ),
        section("3. Utilisation acceptable",
          "Vous ne pouvez pas utiliser JobScraper illégalement, contourner une authentification, un captcha, un paywall, un contrôle robots ou une restriction technique, perturber un service externe, distribuer un logiciel malveillant, tester la sécurité sans autorisation, collecter des profils personnels ou violer des droits relatifs à la vie privée, aux bases de données, à la propriété intellectuelle ou aux contrats.",
          "Vous ne pouvez pas revendre, désassembler, copier ou fournir un accès non autorisé au service, sauf autorisation expresse de la loi applicable.",
          "Vous devez vérifier que votre utilisation d'une source, de données exportées, d'un message généré ou d'une candidature respecte la loi et les conditions de la source."
        ),
        section("4. Votre contenu",
          "Vous conservez la propriété de vos CV, informations de profil, notes et autres contenus transmis. Vous nous accordez une licence limitée pour les héberger, traiter, transformer et transmettre uniquement afin d'exploiter, sécuriser et améliorer le service.",
          "Vous confirmez disposer des droits et autorisations nécessaires et que votre contenu ne contient pas illégalement des informations confidentielles ou personnelles appartenant à une autre personne."
        ),
        section("5. Offres d'emploi et services tiers",
          "Les offres, pages employeurs, flux ATS et sites de candidature sont contrôlés par des tiers. Une offre peut évoluer, expirer, comporter des erreurs ou devenir indisponible sans préavis.",
          "JobScraper ne recommande pas les employeurs, ne vérifie pas chaque offre, n'envoie pas de candidature sauf indication claire d'une fonctionnalité et ne garantit aucun entretien, réponse, offre d'embauche ou emploi.",
          "Les services tiers appliquent leurs propres conditions et politiques de confidentialité. Leur utilisation relève de votre relation avec le fournisseur concerné."
        ),
        section("6. Assistance intelligente",
          "Les scores de compatibilité, critiques de CV, résumés, recommandations, lettres et messages sont des aides générées qui peuvent être incomplètes ou incorrectes.",
          "Vous devez vérifier les résultats avant de les utiliser. Ne transmettez pas de fausses qualifications, d'affirmations trompeuses ou d'informations confidentielles d'un employeur."
        ),
        section("7. Forfaits, facturation et taxes",
          "Les forfaits payants, périodes de facturation, limites d'utilisation et prix sont affichés au paiement. Les abonnements sont renouvelés automatiquement jusqu'à leur annulation, sauf indication contraire.",
          "La collecte manuelle du forfait gratuit peut nécessiter une publicité récompensée facultative. La fréquence automatique, la couverture, les exigences publicitaires et les limites d'usage peuvent varier selon le forfait.",
          "Vous autorisez notre prestataire de paiement à facturer les frais et taxes applicables. Un paiement échoué peut entraîner une restriction ou suspension.",
          "Les règles d'annulation et de remboursement figurent dans la Politique de remboursement et d'annulation et ne limitent pas les droits impératifs des consommateurs."
        ),
        section("8. Suspension et résiliation",
          "Vous pouvez cesser d'utiliser le service et supprimer votre compte depuis les paramètres disponibles.",
          "Nous pouvons restreindre ou résilier l'accès en cas de non-paiement, abus, menace de sécurité, obligation légale, violation importante ou comportement risquant de nuire aux utilisateurs, à JobScraper ou à des tiers.",
          "Les clauses relatives à la propriété, au paiement, aux exclusions, à la responsabilité et aux litiges survivent à la résiliation lorsque leur nature l'exige."
        ),
        section("9. Propriété intellectuelle",
          "Le service, le logiciel, la marque, la documentation et les contenus non fournis par les utilisateurs appartiennent à JobScraper ou à ses concédants et sont protégés par les lois applicables.",
          "Les retours peuvent être utilisés pour améliorer le service sans obligation, sans vous identifier publiquement sans autorisation."
        ),
        section("10. Exclusions de garantie",
          "Dans les limites permises par la loi, le service est fourni en l'état et selon sa disponibilité. Nous ne garantissons pas un fonctionnement ininterrompu, une disponibilité permanente des sources, des résultats sans erreur ou un résultat professionnel particulier.",
          "Aucune disposition n'exclut une garantie ou un droit qui ne peut légalement être exclu."
        ),
        section("11. Limitation de responsabilité",
          "Dans les limites maximales permises par la loi, JobScraper n'est pas responsable des dommages indirects, accessoires, spéciaux, consécutifs ou punitifs, des opportunités ou profits perdus, ni des pertes causées par des offres ou services tiers.",
          "Lorsque la responsabilité peut être limitée, son montant total relatif au service ne dépassera pas les sommes versées à JobScraper au cours des douze mois précédant l'événement concerné.",
          "Ces limitations ne s'appliquent pas lorsqu'elles sont interdites, notamment aux responsabilités qui ne peuvent être exclues par le droit de la consommation."
        ),
        section("12. Acceptation électronique et modifications",
          "Cocher la case d'acceptation et continuer crée une preuve électronique de votre acceptation des versions affichées des Conditions et de la Politique de confidentialité.",
          "En cas de modification importante, nous pouvons vous demander d'examiner et d'accepter une nouvelle version avant de poursuivre l'utilisation du compte.",
          "Les traductions sont fournies pour faciliter la lecture. Sauf exigence contraire d'une loi impérative locale, la version anglaise prévaut en cas de divergence."
        ),
        section("13. Droit applicable et contact",
          `Les présentes Conditions sont régies par le droit de ${v.jurisdiction}, sans écarter les protections impératives applicables dans votre pays.`,
          "Avant toute procédure formelle, les deux parties doivent tenter de résoudre le différend de bonne foi avec l'assistance.",
          `Les questions relatives à ces Conditions peuvent être envoyées à ${v.supportEmail}.`
        )
      ]
    },
    privacy: {
      eyebrow: "Confidentialité et protection des données",
      title: "Politique de confidentialité",
      updated: "22 juin 2026",
      intro: `Cette politique explique comment ${v.legalEntity} collecte, utilise, conserve et protège les données personnelles lorsque vous consultez JobScraper ou utilisez ses services de découverte d'offres, d'analyse de CV, de correspondance et de suivi des candidatures.`,
      sections: [
        section("1. Responsable du traitement",
          `${v.legalEntity} est responsable des données personnelles décrites dans cette politique. Les demandes relatives à la confidentialité et aux droits peuvent être envoyées à ${v.supportEmail}.`,
          "Lorsqu'une organisation fournit JobScraper à ses candidats ou membres, elle peut être responsable séparément des informations qu'elle transmet ou gère."
        ),
        section("2. Informations traitées",
          "Les données de compte comprennent le nom, l'adresse e-mail, l'identifiant d'authentification, l'organisation, le forfait, le rôle et les paramètres du compte.",
          "Les données de recherche comprennent les postes, lieux, compétences, préférences salariales et types d'activité, offres enregistrées, étapes de candidature, notes, rappels et communications conservées.",
          "Les données de CV comprennent les fichiers importés, le texte extrait, les expériences, formations, compétences, langues, coordonnées contenues dans le document, résultats d'analyse et scores de compatibilité.",
          "Les données techniques et d'assistance peuvent comprendre l'adresse IP, l'appareil, le navigateur, les horodatages, événements de sécurité, journaux de diagnostic, événements d'utilisation, identifiants de cookies et messages envoyés à l'assistance."
        ),
        section("3. Finalités et bases juridiques",
          "Nous traitons les données pour créer et sécuriser les comptes, fournir les fonctionnalités demandées, analyser les CV, découvrir des offres publiques, classer les opportunités, suivre les candidatures, fournir l'assistance, traiter les paiements, prévenir les abus et maintenir la fiabilité.",
          "Selon le contexte et la loi applicable, le traitement repose sur l'exécution du contrat, votre consentement, une obligation légale ou nos intérêts légitimes, notamment la sécurité, la prévention de la fraude, la fiabilité et l'amélioration du service.",
          "Lorsque le consentement constitue la base juridique, vous pouvez le retirer à tout moment sans affecter les traitements déjà réalisés."
        ),
        section("4. Traitement intelligent et correspondance",
          "JobScraper peut envoyer certains textes de CV, informations de profil et descriptions d'offres au fournisseur de modèle configuré afin de produire des résumés, suggestions de préférences, scores de compatibilité, brouillons de candidature et aides à la priorisation.",
          "Ces résultats sont des recommandations. JobScraper ne prend aucune décision d'embauche et ne garantit aucun résultat professionnel. Vous devez vérifier tout contenu généré avant de l'utiliser.",
          "Le produit actuel n'utilise pas de traitement automatisé pour prendre une décision d'emploi produisant un effet juridique au nom d'un employeur."
        ),
        section("5. Informations publiques sur les emplois",
          "JobScraper traite des informations publiées par des employeurs, systèmes de suivi des candidatures, API officielles d'emploi et pages carrières publiques autorisées.",
          "Nous ne cherchons pas à collecter des données privées de candidats depuis les sources, à contourner une authentification, à résoudre des captchas ou à accéder à du contenu payant ou restreint."
        ),
        section("6. Prestataires",
          "Nous pouvons utiliser des prestataires évalués pour l'authentification, l'hébergement, les bases de données, le stockage, les paiements, les e-mails, l'analyse, la surveillance des erreurs, l'assistance et le traitement par modèle.",
          "Les prestataires reçoivent uniquement les informations raisonnablement nécessaires et sont soumis aux obligations contractuelles, de confidentialité et de sécurité requises.",
          "L'infrastructure actuelle peut inclure Clerk, Vercel, DigitalOcean, Supabase, Stripe, Google Analytics, Google Ad Manager et le fournisseur de modèle choisi par l'administrateur.",
          "Google Analytics n'est chargé qu'après votre consentement aux analyses. Les utilisateurs gratuits peuvent choisir de regarder une publicité récompensée pour débloquer une recherche manuelle lorsque cette fonction est activée.",
          "L'acceptation des Conditions ne vaut pas consentement aux analyses ou à la publicité. Ces choix facultatifs sont gérés séparément dans les paramètres de cookies."
        ),
        section("7. Transferts internationaux",
          "Certains prestataires peuvent traiter des données hors de votre pays. Lorsque nécessaire, nous utilisons des mécanismes reconnus, garanties contractuelles, décisions d'adéquation ou une autre base légale.",
          "Contactez-nous pour obtenir des informations sur les garanties applicables à votre compte et votre lieu."
        ),
        section("8. Conservation et suppression",
          "Les données de compte et du produit sont conservées tant que le compte est actif, puis pendant une durée limitée lorsque cela est nécessaire pour la sécurité, les sauvegardes, la facturation, les litiges ou une obligation légale.",
          "Les CV et données de compte supprimés sont retirés des systèmes actifs sans retard indu, sous réserve des sauvegardes limitées, de la prévention de la fraude et des obligations légales.",
          "Les durées précises peuvent varier selon la catégorie de données et les exigences contractuelles."
        ),
        section("9. Vos droits",
          "Selon votre lieu, vous pouvez disposer de droits d'accès, rectification, suppression, exportation, limitation, opposition et retrait du consentement.",
          `Envoyez votre demande à ${v.supportEmail}. Nous pouvons vérifier votre identité. Vous pouvez également saisir votre autorité locale de protection des données.`
        ),
        section("10. Sécurité",
          "Nous utilisons l'isolation des comptes, des accès authentifiés, le chiffrement des transports, des identifiants administratifs restreints, des contrôles fournisseurs, des journaux et d'autres mesures techniques et organisationnelles.",
          "Aucun service en ligne ne peut garantir une sécurité absolue. Vous devez protéger vos identifiants et nous signaler rapidement tout accès suspect."
        ),
        section("11. Mineurs",
          "JobScraper ne s'adresse pas aux enfants de moins de 16 ans, ou à un âge minimum supérieur lorsque la loi locale l'exige. Nous ne collectons pas sciemment leurs données sans autorisation appropriée."
        ),
        section("12. Preuves de consentement",
          "Nous enregistrons l'identifiant du compte, la date d'acceptation et les versions des Conditions et de la Politique de confidentialité acceptées.",
          "Les préférences de cookies sont enregistrées séparément dans le navigateur et peuvent être modifiées à tout moment."
        ),
        section("13. Modifications et contact",
          "Nous pouvons mettre à jour cette politique lorsque le produit, les prestataires ou les obligations légales évoluent. Les modifications importantes seront communiquées dans le service ou par un autre moyen approprié.",
          `Les questions et demandes relatives à la confidentialité peuvent être envoyées à ${v.supportEmail}.`
        )
      ]
    },
    cookies: {
      eyebrow: "Stockage dans le navigateur",
      title: "Politique relative aux cookies",
      updated: "22 juin 2026",
      intro: "Cette politique explique comment JobScraper utilise les cookies et technologies similaires pour authentifier les utilisateurs, sécuriser les sessions, mémoriser les choix et comprendre les performances du produit.",
      sections: [
        section("1. Stockage essentiel",
          "Les cookies et stockages essentiels maintiennent la connexion, protègent l'authentification, mémorisent les choix de sécurité, préviennent les abus et conservent l'état de l'application.",
          "Ces technologies sont nécessaires aux fonctionnalités demandées et ne peuvent pas toujours être désactivées sans rendre le compte ou l'application inutilisable."
        ),
        section("2. Stockage des préférences",
          "Le stockage des préférences peut mémoriser la persistance de session, la langue de l'interface, le thème de couleurs et les avis déjà fermés.",
          "Vous pouvez effacer ces données depuis le navigateur, mais certains réglages devront être choisis à nouveau."
        ),
        section("3. Analyses et diagnostics",
          "Avec votre autorisation, JobScraper utilise Google Analytics pour mesurer le trafic, l'utilisation des pages, les performances des campagnes et l'adoption du produit.",
          "Google Analytics n'est pas chargé avant l'activation des analyses. GA4 peut ensuite utiliser des cookies internes comme _ga et _ga_<identifiant> pour distinguer les utilisateurs et maintenir la session.",
          "Vous pouvez retirer votre autorisation à tout moment. JobScraper cesse alors d'envoyer les événements et tente de supprimer les cookies GA accessibles."
        ),
        section("4. Stockage publicitaire",
          "Le stockage publicitaire est facultatif et reste désactivé sans votre accord. Il peut permettre des publicités récompensées pour les recherches du forfait gratuit lorsque cette fonction est activée.",
          "L'activation de la publicité est distincte de celle des analyses. La disponibilité et les pratiques de traitement relèvent également du fournisseur publicitaire."
        ),
        section("5. Gestion des cookies",
          "La plupart des navigateurs permettent d'inspecter, bloquer ou supprimer les cookies et données de site. Bloquer le stockage essentiel peut empêcher la connexion, la facturation ou les réglages enregistrés.",
          "Utilisez le lien Paramètres des cookies dans le pied de page ou les Paramètres du CRM pour modifier les catégories facultatives. Le refus est proposé aussi directement que l'acceptation."
        ),
        section("6. Contact", `Les questions sur les cookies ou le stockage du navigateur peuvent être envoyées à ${v.supportEmail}.`)
      ]
    },
    refunds: {
      eyebrow: "Abonnements et facturation",
      title: "Politique de remboursement et d'annulation",
      updated: "22 juin 2026",
      intro: "Cette politique explique les renouvellements, annulations, changements de forfait et demandes de remboursement. Les droits impératifs des consommateurs restent applicables.",
      sections: [
        section("1. Essais et promotions",
          "Lorsqu'un essai ou une promotion est proposé, sa durée, les fonctionnalités incluses, le prix après la période promotionnelle et la date limite d'annulation sont affichés avant confirmation.",
          "Sauf indication contraire, un essai nécessitant des informations de paiement peut devenir payant s'il n'est pas annulé avant son terme."
        ),
        section("2. Renouvellement automatique",
          "Les abonnements sont renouvelés selon la période choisie jusqu'à leur annulation. Le moyen de paiement enregistré est débité du prix en vigueur et des taxes applicables.",
          "Lorsque la loi l'exige, les informations de renouvellement ou modifications de prix sont communiquées à l'avance."
        ),
        section("3. Comment annuler",
          "Vous pouvez annuler depuis les Paramètres et le portail client Stripe lorsqu'il est disponible. L'annulation empêche les futurs renouvellements et laisse normalement l'accès payé actif jusqu'à la fin de la période.",
          `Si l'annulation en libre-service est indisponible, contactez ${v.supportEmail} depuis l'adresse du compte.`
        ),
        section("4. Demandes de remboursement",
          "Sauf obligation légale, les frais ne sont généralement pas remboursables après le début d'une période et aucun remboursement au prorata n'est accordé pour le temps non utilisé.",
          "Nous examinons les doubles facturations, montants incorrects, paiements non autorisés ou défaillances vérifiées ayant empêché de manière importante l'utilisation du service.",
          `Envoyez les contestations à ${v.supportEmail} rapidement et, si possible, dans les 14 jours suivant le débit.`
        ),
        section("5. Droit de rétractation",
          "Les consommateurs de certains pays disposent d'un droit légal de rétractation pour un contrat de service en ligne pendant une période déterminée.",
          "Si vous demandez l'exécution immédiate du service numérique pendant cette période, la loi peut autoriser un paiement proportionnel ou modifier le droit après exécution complète.",
          "Aucune disposition ne limite les droits auxquels il est impossible de renoncer."
        ),
        section("6. Changements de forfait",
          "Les passages à un forfait supérieur peuvent être immédiats et calculés au prorata. Les baisses prennent normalement effet au prochain renouvellement.",
          "Un forfait inférieur peut désactiver des fonctions ou empêcher de nouvelles activités dépassant ses limites, sans suppression volontaire de données sans préavis."
        ),
        section("7. Rétrofacturations et contact",
          "Contactez l'assistance avant une rétrofacturation afin que nous puissions examiner et corriger les erreurs. Les rétrofacturations frauduleuses ou abusives peuvent entraîner une restriction.",
          `Les questions de facturation peuvent être envoyées à ${v.supportEmail}.`
        )
      ]
    },
    notice: {
      eyebrow: "Informations sur l'éditeur",
      title: "Mentions légales",
      updated: "22 juin 2026",
      intro: "Ces mentions identifient l'exploitant, l'hébergement, la responsabilité de publication et les règles applicables au site JobScraper.",
      sections: [
        section("1. Exploitant du site",
          `Exploitant : ${v.legalEntity}`,
          `Adresse professionnelle : ${v.legalAddress}`,
          `Immatriculation et informations fiscales : ${v.registration}`,
          `Contact : ${v.supportEmail}`
        ),
        section("2. Hébergement",
          `Le service est hébergé avec ${v.hostingProvider}, ainsi que des prestataires de base de données, authentification, paiement, stockage, surveillance et infrastructure décrits dans la Politique de confidentialité.`,
          "Les lieux et infrastructures des prestataires peuvent évoluer afin d'améliorer la fiabilité, la sécurité et la disponibilité régionale."
        ),
        section("3. Publication et contact",
          `${v.legalEntity} est responsable de la publication du site et du service JobScraper.`,
          `Signalez toute question juridique, de sécurité, de propriété intellectuelle ou de contenu à ${v.supportEmail}.`
        ),
        section("4. Propriété intellectuelle",
          "La marque, l'interface, le logiciel, la documentation, les textes originaux et les éléments visuels JobScraper sont protégés par les lois applicables.",
          "Les noms, offres, marques et contenus de pages carrières de tiers restent la propriété de leurs titulaires et servent uniquement à identifier les sources et opportunités."
        ),
        section("5. Exactitude et disponibilité",
          "Nous cherchons à maintenir les informations du service et les informations légales à jour, mais les offres et liens tiers peuvent évoluer sans préavis.",
          "L'utilisation du service est également régie par les Conditions d'utilisation, la Politique de confidentialité, la Politique relative aux cookies et la Politique de remboursement et d'annulation."
        )
      ]
    }
  } satisfies Record<string, LegalDocument>;
}

function section(title: string, ...body: string[]): LegalSection {
  return { title, body };
}
