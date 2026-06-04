import { Mail, MapPin, MessageSquareText, ShieldCheck } from "lucide-react";

import { ContactForm } from "@/components/contact-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function ContactPage() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@jobscraper.ai";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Contact</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal sm:text-5xl">Contact JobScraper support.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
            Ask for help with your account, billing, CV analysis, sources, listings, or an enterprise solution for a school or placement team.
          </p>

          <div className="mt-8 grid gap-3">
            {[
              { icon: Mail, label: "Email", value: supportEmail },
              { icon: MapPin, label: "Coverage", value: "Europe, United States, Asia, Middle East, and remote roles" },
              { icon: ShieldCheck, label: "Responsible sourcing", value: "Public job pages, official APIs, and accessible career pages only" },
              { icon: MessageSquareText, label: "Response", value: "Usually within one business day" }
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
