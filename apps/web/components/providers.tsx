"use client";

import { ClerkProvider } from "@clerk/nextjs";

import { AppFeedbackProvider } from "@/components/app-feedback";
import { GoogleAnalytics } from "@/components/google-analytics";
import { MotionProvider } from "@/components/motion-provider";
import { ThemeProvider, useTheme } from "@/components/theme-provider";

const appHomeUrl = "/app";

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
          variables: {
            colorBackground: theme === "dark" ? "#111827" : "#FFFFFF",
            colorText: theme === "dark" ? "#F8FAFC" : "#111827",
            colorTextSecondary: theme === "dark" ? "#94A3B8" : "#64748B",
            colorInputBackground: theme === "dark" ? "#0B1220" : "#FFFFFF",
            colorInputText: theme === "dark" ? "#F8FAFC" : "#111827",
            colorPrimary: "#2563EB",
            colorDanger: "#EF4444",
            borderRadius: "0.5rem"
          }
        }}
        signInUrl="/login"
        signUpUrl="/signup"
        signInForceRedirectUrl={appHomeUrl}
        signUpForceRedirectUrl={appHomeUrl}
        signInFallbackRedirectUrl={appHomeUrl}
        signUpFallbackRedirectUrl={appHomeUrl}
      >
        {children}
      </ClerkProvider>
      <GoogleAnalytics />
    </AppFeedbackProvider>
  );
}
