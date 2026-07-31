import { Mail, MapPin, MessageSquareText, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/contact-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Card } from "@/components/ui/card";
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
      <section className="mx-auto grid max-w-6xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
        <div>
          <p className="text-sm font-medium text-deep-blue">{t("eyebrow")}</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tightest sm:text-[3.25rem] sm:leading-[1.06]">
            {t("title")}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {t("body")}
          </p>

          <div className="mt-10 grid gap-3">
            {[
              { icon: Mail, label: t("email"), value: supportEmail },
              { icon: MapPin, label: t("coverage"), value: t("coverageValue") },
              { icon: ShieldCheck, label: t("responsible"), value: t("responsibleValue") },
              { icon: MessageSquareText, label: t("response"), value: t("responseValue") }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} className="flex gap-4 p-5">
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-[14.5px] font-medium tracking-tight">{item.label}</p>
                    <p className="mt-1 text-[14.5px] text-muted-foreground">{item.value}</p>
                  </div>
                </Card>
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
