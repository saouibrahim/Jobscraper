import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand-mark";
import { CookieSettingsButton } from "@/components/cookie-settings-button";

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";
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
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-[1.2fr_0.8fr_0.8fr] lg:px-8">
        <div>
          <div className="flex items-center gap-3 font-semibold text-foreground">
            <BrandMark compact />
            <span>JobScraper</span>
          </div>
          <p className="mt-3 max-w-md leading-6 text-muted-foreground">
            {t("description")}
          </p>
          <a className="mt-3 inline-block font-semibold text-primary" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
        </div>

        <div>
          <p className="font-semibold text-foreground">{t("product")}</p>
          <div className="mt-3 grid gap-2 text-muted-foreground">
            {productLinks.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ))}
            <CookieSettingsButton compact />
          </div>
        </div>

        <div>
          <p className="font-semibold text-foreground">{t("legal")}</p>
          <div className="mt-3 grid gap-2 text-muted-foreground">
            {legalLinks.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
