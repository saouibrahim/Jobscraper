"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { Github, LockKeyhole, Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AuthPanel({ mode }: { mode: "sign-in" | "sign-up" }) {
  const t = useTranslations("Auth");
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const redirectProps = {
    fallbackRedirectUrl: "/workspace",
    oauthFlow: "redirect" as const
  };

  if (hasClerk) {
    return (
      <div className="mx-auto grid w-full max-w-[27rem] gap-3">
        {mode === "sign-in" ? (
          <SignIn
            routing="hash"
            signUpUrl="/signup"
            signUpFallbackRedirectUrl="/workspace"
            fallback={<AuthMountFallback label={t("loadingSignIn")} />}
            {...redirectProps}
          />
        ) : (
          <SignUp
            routing="hash"
            signInUrl="/login"
            signInFallbackRedirectUrl="/workspace"
            fallback={<AuthMountFallback label={t("loadingSignUp")} />}
            {...redirectProps}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <Card className="p-8">
        <span className="grid size-11 place-items-center rounded-xl border border-accent-border bg-accent text-accent-foreground">
          <LockKeyhole className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-6 text-2xl font-medium tracking-tighter">{t("oauthTitle")}</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("oauthBody")}</p>
        <div className="mt-6 grid gap-2.5">
          {[
            { label: t("continueGoogle"), icon: Mail },
            { label: t("continueGithub"), icon: Github }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Button key={item.label} type="button" variant="outline" size="lg" disabled>
                <Icon aria-hidden="true" />
                {item.label}
              </Button>
            );
          })}
        </div>
      </Card>
      <LoginForm />
    </div>
  );
}

/**
 * Occupies the widget's footprint while Clerk mounts so the page does not jump.
 * Height matches Clerk's rendered card; `check-auth-integration` asserts both
 * <SignIn> and <SignUp> keep this fallback.
 */
function AuthMountFallback({ label }: { label: string }) {
  return (
    <div
      className="grid min-h-[29rem] w-full gap-4 rounded-3xl border border-border bg-card px-8 py-9 shadow-3"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-56" />
      <div className="mt-2 grid gap-2.5">
        <Skeleton className="h-11 rounded-full" />
        <Skeleton className="h-11 rounded-full" />
      </div>
      <Skeleton className="mt-2 h-px w-full rounded-none" />
      <div className="grid gap-2.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-11 rounded-full" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
