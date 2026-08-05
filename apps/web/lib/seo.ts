import type { Metadata } from "next";

type PublicPage =
  | "home"
  | "pricing"
  | "about"
  | "contact"
  | "login"
  | "signup"
  | "privacy"
  | "terms"
  | "cookies"
  | "legal"
  | "refunds";

const copy: Record<"en" | "fr", Record<PublicPage, { title: string; description: string }>> = {
  en: {
    home: {
      title: "JobScraper | Automated Job Search and Application Tracking",
      description: "JobScraper checks 30+ real job sources every three hours, scores every listing against your CV, and tracks each application to the offer. Free to start, no card required."
    },
    pricing: {
      title: "JobScraper Pricing | Free and Pro Job Search Plans",
      description: "Free stays genuinely useful: run searches, score your CV, work your ten best matches. Pro adds every match, automatic monitoring and no ads. Compare the plans."
    },
    about: {
      title: "About JobScraper | Automated Job Search That Runs Itself",
      description: "Most of job hunting is repetition. See how JobScraper automates the search, ranks every role against your CV, and sources only from official APIs and public career pages."
    },
    contact: {
      title: "Contact JobScraper Support",
      description: "Questions about your account, billing, CV analysis, a job source, or a plan for a school or placement team? Write to us and a person will answer."
    },
    login: {
      title: "Log In to JobScraper",
      description: "Pick your job search back up — your listings, CV analysis, preferences and Application Tracker are where you left them."
    },
    signup: {
      title: "Create a JobScraper Account",
      description: "Two minutes of setup, then JobScraper starts finding and ranking roles against your CV. Free to start, no card required."
    },
    privacy: {
      title: "JobScraper Privacy Policy",
      description: "Read how JobScraper collects, uses, protects, and shares account, CV, job-search, analytics, and application data."
    },
    terms: {
      title: "JobScraper Terms of Service",
      description: "Review the terms governing JobScraper accounts, subscriptions, responsible sourcing, acceptable use, and service availability."
    },
    cookies: {
      title: "JobScraper Cookie Policy",
      description: "Learn how JobScraper uses essential, analytics, and optional advertising storage and how to control your choices."
    },
    legal: {
      title: "JobScraper Legal Notice",
      description: "View JobScraper operator, hosting, contact, intellectual-property, and publication information."
    },
    refunds: {
      title: "JobScraper Refund and Cancellation Policy",
      description: "Review JobScraper subscription cancellation, renewal, refund, and mandatory consumer-rights information."
    }
  },
  fr: {
    home: {
      title: "JobScraper | Recherche d'emploi automatisée et suivi des candidatures",
      description: "JobScraper interroge plus de 30 sources d'offres toutes les trois heures, évalue chaque annonce au regard de votre CV et suit chaque candidature jusqu'à l'offre. Gratuit, sans carte bancaire."
    },
    pricing: {
      title: "Tarifs JobScraper | Offres Gratuite et Pro",
      description: "L'offre gratuite reste vraiment utile : lancez des recherches, analysez votre CV, travaillez vos dix meilleures correspondances. Pro ajoute toutes les offres, la surveillance automatique et zéro publicité."
    },
    about: {
      title: "À propos de JobScraper | La recherche d'emploi qui tourne toute seule",
      description: "Chercher un emploi, c'est surtout de la répétition. Découvrez comment JobScraper automatise la recherche, classe chaque poste selon votre CV et ne consulte que des API officielles et des pages carrières publiques."
    },
    contact: {
      title: "Contacter l'assistance JobScraper",
      description: "Une question sur votre compte, la facturation, l'analyse de CV, une source d'offres ou une solution pour votre établissement ? Écrivez-nous, une personne vous répondra."
    },
    login: {
      title: "Se connecter à JobScraper",
      description: "Reprenez votre recherche là où vous l'avez laissée : vos offres, vos analyses de CV, vos préférences et votre suivi de candidatures vous attendent."
    },
    signup: {
      title: "Créer un compte JobScraper",
      description: "Deux minutes de configuration, puis JobScraper trouve et classe les postes selon votre CV. Gratuit, sans carte bancaire."
    },
    privacy: {
      title: "Politique de confidentialité JobScraper",
      description: "Découvrez comment JobScraper collecte, utilise, protège et partage les données du compte, du CV et de la recherche d'emploi."
    },
    terms: {
      title: "Conditions d'utilisation de JobScraper",
      description: "Consultez les règles applicables aux comptes, abonnements, sources publiques, usages autorisés et disponibilité du service."
    },
    cookies: {
      title: "Politique relative aux cookies JobScraper",
      description: "Découvrez les stockages essentiels, analytiques et publicitaires facultatifs utilisés par JobScraper et gérez vos choix."
    },
    legal: {
      title: "Mentions légales JobScraper",
      description: "Consultez les informations relatives à l'éditeur, l'hébergement, au contact et à la propriété intellectuelle de JobScraper."
    },
    refunds: {
      title: "Politique d'annulation et de remboursement JobScraper",
      description: "Consultez les règles de renouvellement, d'annulation, de remboursement et les droits obligatoires des consommateurs."
    }
  }
};

export function publicPageMetadata(page: PublicPage, locale: string, path: string): Metadata {
  const localized = copy[locale === "fr" ? "fr" : "en"][page];
  return {
    title: {
      absolute: localized.title
    },
    description: localized.description,
    alternates: {
      canonical: path
    },
    openGraph: {
      type: "website",
      url: path,
      siteName: "JobScraper",
      title: localized.title,
      description: localized.description
    },
    twitter: {
      card: "summary",
      title: localized.title,
      description: localized.description
    }
  };
}

export function privatePageMetadata(title: string): Metadata {
  return {
    title,
    robots: {
      index: false,
      follow: false,
      nocache: true
    }
  };
}

export function siteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  try {
    return new URL(configured || "https://jobscraper-omega.vercel.app");
  } catch {
    return new URL("https://jobscraper-omega.vercel.app");
  }
}
