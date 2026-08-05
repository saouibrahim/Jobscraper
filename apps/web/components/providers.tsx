"use client";

import { ClerkProvider } from "@clerk/nextjs";

import { AppFeedbackProvider } from "@/components/app-feedback";
import { GoogleAnalytics } from "@/components/google-analytics";
import { MotionProvider } from "@/components/motion-provider";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { palette } from "@/lib/design-tokens";

const appHomeUrl = "/workspace";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionProvider>
        <ConfiguredProviders>{children}</ConfiguredProviders>
      </MotionProvider>
    </ThemeProvider>
  );
}

function ConfiguredProviders({ children }: { children: React.ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const { theme } = useTheme();
  const tokens = palette[theme === "dark" ? "dark" : "light"];

  if (!publishableKey) {
    return (
      <AppFeedbackProvider>
        {children}
        <GoogleAnalytics />
      </AppFeedbackProvider>
    );
  }

  return (
    <AppFeedbackProvider>
      <ClerkProvider
        publishableKey={publishableKey}
        appearance={{
          // Clerk cannot parse var() when deriving its own shades, so colours
          // come from the mirrored literals; anything Clerk renders as a plain
          // element is styled with token classes below and stays theme-live.
          variables: {
            colorBackground: tokens.card,
            colorText: tokens.foreground,
            colorTextSecondary: tokens.mutedForeground,
            colorInputBackground: tokens.card,
            colorInputText: tokens.foreground,
            colorPrimary: tokens.primary,
            colorDanger: tokens.danger,
            colorNeutral: tokens.foreground,
            borderRadius: "0.75rem",
            fontFamily: "var(--font-sans)"
          },
          elements: {
            rootBox: "w-full",
            cardBox: "w-full rounded-3xl border border-border bg-card shadow-3 overflow-hidden",
            card: "bg-transparent border-0 rounded-none shadow-none px-8 py-9",
            // The page already carries a heading; Clerk's would duplicate it.
            header: "hidden",
            footer: "bg-transparent border-0 border-t border-border px-8 py-5",
            footerAction: "bg-transparent",
            socialButtonsBlockButton:
              "h-11 rounded-full border border-border bg-card text-foreground hover:bg-muted transition-colors",
            socialButtonsBlockButtonText: "text-sm font-medium",
            dividerLine: "bg-border",
            dividerText: "text-[12.5px] text-muted-foreground",
            formFieldLabel: "text-[13.5px] font-medium tracking-tight text-foreground",
            formFieldInput:
              "h-11 rounded-xl border border-border bg-card px-3.5 text-sm shadow-1 focus-visible:border-primary",
            formButtonPrimary:
              "h-11 rounded-full bg-primary text-primary-foreground text-sm font-medium normal-case tracking-tight shadow-2 hover:bg-primary-hover",
            footerActionText: "text-[13.5px] text-muted-foreground",
            footerActionLink: "text-[13.5px] font-medium text-primary hover:text-primary-hover",
            identityPreviewEditButton: "text-primary",
            formResendCodeLink: "text-primary"
          }
        }}
        signInUrl="/login"
        signUpUrl="/signup"
        signInFallbackRedirectUrl={appHomeUrl}
        signUpFallbackRedirectUrl={appHomeUrl}
      >
        {children}
      </ClerkProvider>
      <GoogleAnalytics />
    </AppFeedbackProvider>
  );
}
