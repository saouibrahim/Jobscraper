import { Building2 } from "lucide-react";
import Link from "next/link";

const productLinks = [
  { href: "/pricing", label: "Pricing" },
  { href: "/onboarding-guide", label: "Onboarding guide" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" }
];

const legalLinks = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refund-policy", label: "Refunds" }
];

export function SiteFooter() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-[1.2fr_0.8fr_0.8fr] lg:px-8">
        <div>
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            JobScraper
          </div>
          <p className="mt-3 max-w-md leading-6 text-muted-foreground">
            AI job search automation, CV analysis, source discovery, and application tracking for serious job seekers.
          </p>
          <a className="mt-3 inline-block font-semibold text-primary" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>
        </div>

        <div>
          <p className="font-semibold text-foreground">Product</p>
          <div className="mt-3 grid gap-2 text-muted-foreground">
            {productLinks.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="font-semibold text-foreground">Legal</p>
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
