import { ClerkProvider } from "@clerk/nextjs";

const appHomeUrl = "/app";

export function Providers({ children }: { children: React.ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return <>{children}</>;
  }

  return (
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
  );
}
