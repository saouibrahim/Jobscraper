"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect } from "react";

function clerkConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

export function AppAuthGate({ children }: { children: React.ReactNode }) {
  if (!clerkConfigured()) {
    return <>{children}</>;
  }

  return <ClerkAppAuthGate>{children}</ClerkAppAuthGate>;
}

function ClerkAppAuthGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded || userId) {
      return;
    }

    const currentPath = `${window.location.pathname}${window.location.search}`;
    const loginUrl = new URL("/login", window.location.origin);
    loginUrl.searchParams.set("redirect_url", currentPath);
    window.location.replace(loginUrl.toString());
  }, [isLoaded, userId]);

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        Loading your account...
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        Redirecting to login...
      </div>
    );
  }

  return <>{children}</>;
}
