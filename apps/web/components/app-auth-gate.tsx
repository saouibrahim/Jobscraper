"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";

const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000;
const LAST_ACTIVITY_KEY = "jobscraper.lastActivityAt";

function clerkConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

export function AppAuthGate({ children }: { children: React.ReactNode }) {
  if (!clerkConfigured()) {
    return <LocalAppAuthGate>{children}</LocalAppAuthGate>;
  }

  return <ClerkAppAuthGate>{children}</ClerkAppAuthGate>;
}

function ClerkAppAuthGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const { signOut } = useClerk();
  const logout = useCallback(async () => {
    clearLocalAuthState();
    await signOut({ redirectUrl: "/login?reason=inactive" });
  }, [signOut]);

  useInactivityLogout(Boolean(isLoaded && userId), logout);

  useEffect(() => {
    if (!isLoaded || userId) {
      return;
    }

    const currentPath = `${window.location.pathname}${window.location.search}`;
    const loginUrl = new URL("/login", window.location.origin);
    loginUrl.searchParams.set("redirect_url", currentPath);
    window.location.replace(loginUrl.toString());
  }, [isLoaded, userId]);

  useEffect(() => {
    if (!isLoaded || !userId) {
      return;
    }
    const remembered = window.localStorage.getItem("jobscraper.rememberMe") !== "false";
    const sameBrowserSession = window.sessionStorage.getItem("jobscraper.browserSession") === "active";
    if (!remembered && !sameBrowserSession) {
      void logout();
    }
  }, [isLoaded, logout, userId]);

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

function LocalAppAuthGate({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const logout = useCallback(async () => {
    clearLocalAuthState();
    window.location.replace("/login?reason=inactive");
  }, []);

  useEffect(() => {
    const session =
      window.localStorage.getItem("jobscraper.session") ??
      window.sessionStorage.getItem("jobscraper.session");
    if (!session) {
      window.location.replace("/login");
      return;
    }
    queueMicrotask(() => setIsReady(true));
  }, []);

  useInactivityLogout(isReady, logout);

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
        Loading your account...
      </div>
    );
  }

  return <>{children}</>;
}

function useInactivityLogout(enabled: boolean, logout: () => void | Promise<void>) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let lastWrite = 0;
    let loggingOut = false;
    const storage = activityStorage();

    const expireIfInactive = () => {
      const lastActivity = Number(storage.getItem(LAST_ACTIVITY_KEY) ?? "0");
      if (lastActivity && Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS && !loggingOut) {
        loggingOut = true;
        void logout();
      }
    };

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWrite < 15_000) {
        return;
      }
      lastWrite = now;
      storage.setItem(LAST_ACTIVITY_KEY, String(now));
    };

    expireIfInactive();
    recordActivity();
    const events: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }));
    const interval = window.setInterval(expireIfInactive, 30_000);

    return () => {
      events.forEach((eventName) => window.removeEventListener(eventName, recordActivity));
      window.clearInterval(interval);
    };
  }, [enabled, logout]);
}

function activityStorage() {
  return window.localStorage.getItem("jobscraper.rememberMe") === "false"
    ? window.sessionStorage
    : window.localStorage;
}

function clearLocalAuthState() {
  window.localStorage.removeItem("jobscraper.session");
  window.sessionStorage.removeItem("jobscraper.session");
  window.localStorage.removeItem(LAST_ACTIVITY_KEY);
  window.sessionStorage.removeItem(LAST_ACTIVITY_KEY);
  window.sessionStorage.removeItem("jobscraper.browserSession");
}
