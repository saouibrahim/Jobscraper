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
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-56 h-[32rem] bg-[radial-gradient(52%_60%_at_50%_44%,hsl(var(--primary)/0.09),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-sm font-medium text-deep-blue">{t("startFree")}</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tightest sm:text-5xl">
              {t("signupTitle")}
            </h1>
            <p className="mt-5 leading-relaxed text-muted-foreground">{t("signupBody")}</p>
          </div>

          <div className="mt-12">
            <AuthPanel mode="sign-up" />
          </div>

          <p className="mt-8 text-center text-[14.5px] text-muted-foreground">
            {t("alreadyAccount")}{" "}
            <Link
              href="/login"
              className="rounded font-medium text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
            >
              {t("login")}
            </Link>
          </p>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
