import { Mail, MapPin, MessageSquareText, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/contact-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("contact", await getLocale(), "/contact");
}

export default async function ContactPage() {
  const t = await getTranslations("ContactPage");
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">{t("title")}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            {t("body")}
          </p>

          <div className="mt-8 grid gap-3">
            {[
              { icon: Mail, label: t("email"), value: supportEmail },
              { icon: MapPin, label: t("coverage"), value: t("coverageValue") },
              { icon: ShieldCheck, label: t("responsible"), value: t("responsibleValue") },
              { icon: MessageSquareText, label: t("response"), value: t("responseValue") }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex gap-3 rounded-lg border border-border bg-card p-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <ContactForm />
      </section>
      <SiteFooter />
    </main>
  );
}
