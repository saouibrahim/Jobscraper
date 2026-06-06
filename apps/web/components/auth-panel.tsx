"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { Github, LockKeyhole, Mail } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";

import { LoadingOverlay } from "@/components/loading-overlay";
import { LoginForm } from "@/components/login-form";

export function AuthPanel({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const redirectProps = {
    fallbackRedirectUrl: "/app",
    forceRedirectUrl: "/app",
    oauthFlow: "redirect" as const
  };

  useEffect(() => {
    window.sessionStorage.setItem("jobscraper.browserSession", "active");
  }, []);

  function showAuthLoading(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    if (!target?.closest("button,a")) {
      return;
    }
    window.localStorage.setItem("jobscraper.rememberMe", String(rememberMe));
    window.sessionStorage.setItem("jobscraper.browserSession", "active");
    setIsAuthLoading(true);
    window.setTimeout(() => setIsAuthLoading(false), 9000);
  }

  if (hasClerk) {
    return (
      <div className="grid justify-center gap-3" onClickCapture={showAuthLoading}>
        {isAuthLoading ? (
          <LoadingOverlay message={mode === "sign-in" ? "Signing you in" : "Creating your account"} />
        ) : null}
        {mode === "sign-in" ? (
          <SignIn routing="hash" signUpUrl="/signup" signUpForceRedirectUrl="/app" signUpFallbackRedirectUrl="/app" {...redirectProps} />
        ) : (
          <SignUp routing="hash" signInUrl="/login" signInForceRedirectUrl="/app" signInFallbackRedirectUrl="/app" {...redirectProps} />
        )}
        {mode === "sign-in" ? (
          <label className="mx-auto flex w-full max-w-[400px] items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => {
                setRememberMe(event.target.checked);
                window.localStorage.setItem("jobscraper.rememberMe", String(event.target.checked));
              }}
              className="h-4 w-4 accent-primary"
            />
            Remember me on this device
          </label>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-normal">OAuth sign-in</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Add Clerk keys to enable Google, GitHub, Microsoft, or passwordless login. Local development keeps the demo session available.
        </p>
        <div className="mt-5 grid gap-2">
          {[
            { label: "Continue with Google", icon: Mail },
            { label: "Continue with GitHub", icon: Github }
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
