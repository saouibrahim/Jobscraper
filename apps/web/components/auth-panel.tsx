"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { Github, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import { LoginForm } from "@/components/login-form";

export function AuthPanel({ mode }: { mode: "sign-in" | "sign-up" }) {
  const t = useTranslations("Auth");
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const redirectProps = {
    fallbackRedirectUrl: "/app",
    forceRedirectUrl: "/app",
    oauthFlow: "redirect" as const
  };

  if (hasClerk) {
    return (
      <div className="grid justify-center gap-3">
        {mode === "sign-in" ? (
          <SignIn
            routing="hash"
            signUpUrl="/signup"
            signUpForceRedirectUrl="/app"
            signUpFallbackRedirectUrl="/app"
            fallback={<AuthMountFallback label={t("loadingSignIn")} />}
            {...redirectProps}
          />
        ) : (
          <SignUp
            routing="hash"
            signInUrl="/login"
            signInForceRedirectUrl="/app"
            signInFallbackRedirectUrl="/app"
            fallback={<AuthMountFallback label={t("loadingSignUp")} />}
            {...redirectProps}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-normal">{t("oauthTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {t("oauthBody")}
        </p>
        <div className="mt-5 grid gap-2">
          {[
            { label: t("continueGoogle"), icon: Mail },
            { label: t("continueGithub"), icon: Github }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                disabled
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-muted-foreground opacity-70"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </section>
      <LoginForm />
    </div>
  );
}

function AuthMountFallback({ label }: { label: string }) {
  return (
    <div
      className="flex min-h-[28rem] w-full max-w-[25rem] items-center justify-center rounded-lg border border-border bg-card"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <LoaderCircle
        className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
