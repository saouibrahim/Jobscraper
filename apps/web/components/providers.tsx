import { ClerkProvider } from "@clerk/nextjs";

import { AppFeedbackProvider } from "@/components/app-feedback";
import { GoogleAnalytics } from "@/components/google-analytics";

const appHomeUrl = "/app";

export function Providers({ children }: { children: React.ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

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
