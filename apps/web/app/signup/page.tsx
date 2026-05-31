import Link from "next/link";

import { AuthPanel } from "@/components/auth-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function SignUpPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Start free</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-normal">Create your JobScraper account</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Set preferences, upload a CV, choose job sources, and let the application CRM do the heavy lifting.
          </p>
        </div>
        <AuthPanel mode="sign-up" />
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary">
            Login
          </Link>
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
