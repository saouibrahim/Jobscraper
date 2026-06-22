import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("login", await getLocale(), "/login");
}

export default async function LoginPage() {
  const t = await getTranslations("Auth");
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("welcomeBack")}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal">{t("loginTitle")}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t("loginBody")}
          </p>
        </div>
        <AuthPanel mode="sign-in" />
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("newHere")}{" "}
          <Link href="/signup" className="font-semibold text-primary">
            {t("createAccount")}
          </Link>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
