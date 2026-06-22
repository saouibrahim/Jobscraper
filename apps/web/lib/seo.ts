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
      title: "JobScraper | Automated Job Search and Application CRM",
      description: "Find relevant public job listings, rank opportunities against your CV, and track applications in one focused workspace."
    },
    pricing: {
      title: "JobScraper Pricing | Free and Pro Job Search Plans",
      description: "Compare JobScraper Free, Pro, and organization plans for automated job discovery, CV matching, and application tracking."
    },
    about: {
      title: "About JobScraper | Powerful Job Search Automation",
      description: "Learn how JobScraper reduces manual job-board searching with responsible public sourcing, CV matching, and application organization."
    },
    contact: {
      title: "Contact JobScraper Support",
      description: "Contact JobScraper for account, billing, CV analysis, job listing, or organization support."
    },
    login: {
      title: "Log In to JobScraper",
      description: "Securely access your JobScraper job listings, CV analysis, preferences, and application pipeline."
    },
    signup: {
      title: "Create a JobScraper Account",
      description: "Start using JobScraper to find relevant jobs, compare CV compatibility, and organize your applications."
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
      description: "Trouvez des offres publiques pertinentes, classez-les selon votre CV et suivez vos candidatures dans un espace clair."
    },
    pricing: {
      title: "Tarifs JobScraper | Offres Gratuite et Pro",
      description: "Comparez les offres JobScraper pour la recherche automatique, la compatibilité CV-offre et le suivi des candidatures."
    },
    about: {
      title: "À propos de JobScraper | Automatisation de la recherche d'emploi",
      description: "Découvrez comment JobScraper réduit la recherche manuelle grâce aux sources publiques, au classement par CV et au suivi."
    },
    contact: {
      title: "Contacter l'assistance JobScraper",
      description: "Contactez JobScraper pour votre compte, la facturation, l'analyse de CV, les offres ou une solution pour votre organisation."
    },
    login: {
      title: "Se connecter à JobScraper",
      description: "Accédez en toute sécurité à vos offres, analyses de CV, préférences et candidatures JobScraper."
    },
    signup: {
      title: "Créer un compte JobScraper",
      description: "Commencez à trouver des offres pertinentes, comparer leur compatibilité avec votre CV et organiser vos candidatures."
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
