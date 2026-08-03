import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand-mark";
import { CookieSettingsButton } from "@/components/cookie-settings-button";

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.app";
  const productLinks = [
    { href: "/pricing", label: t("pricing") },
    { href: "/about", label: t("about") },
    { href: "/contact", label: t("contact") }
  ];
  const legalLinks = [
    { href: "/legal-notice", label: t("legalNotice") },
    { href: "/privacy", label: t("privacy") },
    { href: "/terms", label: t("terms") },
    { href: "/cookies", label: t("cookies") },
    { href: "/refund-policy", label: t("refunds") }
  ];

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 text-[14.5px] sm:px-6 md:grid-cols-[1.3fr_0.7fr_0.7fr] lg:px-8">
        <div>
          <div className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
            <BrandMark compact />
            <span>JobScraper</span>
          </div>
          <p className="mt-4 max-w-sm leading-relaxed text-muted-foreground">{t("description")}</p>
          <a
            className="mt-4 inline-block rounded font-medium text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            href={`mailto:${supportEmail}`}
          >
            {supportEmail}
          </a>
        </div>

        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
            {t("product")}
          </p>
          <div className="mt-4 grid gap-3 text-muted-foreground">
            {productLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                {item.label}
              </Link>
            ))}
            <CookieSettingsButton compact />
          </div>
        </div>

        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
            {t("legal")}
          </p>
          <div className="mt-4 grid gap-3 text-muted-foreground">
            {legalLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
