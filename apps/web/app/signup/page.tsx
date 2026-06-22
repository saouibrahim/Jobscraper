import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { publicPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("signup", await getLocale(), "/signup");
}

export default async function SignUpPage() {
  const t = await getTranslations("Auth");
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("startFree")}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal">{t("signupTitle")}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t("signupBody")}
          </p>
        </div>
        <AuthPanel mode="sign-up" />
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("alreadyAccount")}{" "}
          <Link href="/login" className="font-semibold text-primary">
            {t("login")}
          </Link>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
