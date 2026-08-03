"use client";

import { createContext, useContext, useEffect, useState } from "react";

import {
  getPreferences,
  getProfile,
  getTenant,
  type TenantPlan,
  type UserProfile
} from "@/lib/client-api";

/**
 * One resolution of "who is this and what may they see" for the whole
 * workspace. Before this existed the nav bar and the Application Tracker gate
 * each ran `/v1/profile` + `/v1/tenants/{id}` on mount, so the nav item and the
 * tracker popped in independently on every load.
 */
export type WorkspaceSession = {
  profile: UserProfile | null;
  plan: TenantPlan;
  isPlatformAdmin: boolean;
  /** See `resolveSetupCompletion` — derived, not a persisted flag. */
  hasCompletedSetup: boolean;
};

export type WorkspaceSessionState = WorkspaceSession & { status: "loading" | "ready" };

const loadingState: WorkspaceSessionState = {
  status: "loading",
  profile: null,
  plan: "starter",
  isPlatformAdmin: false,
  hasCompletedSetup: true
};

// Module scope, not React state: the workspace routes each mount their own
// AppFrame, so a per-component cache would re-fetch on every navigation. The
// snapshot lets a remount render the resolved plan on its first frame.
let sessionPromise: Promise<WorkspaceSession> | null = null;
let resolvedSession: WorkspaceSession | null = null;

/**
 * Whether this account has finished first-run setup.
 *
 * There is no `setup_completed` column anywhere in the API, so this is derived:
 * an account has finished when it has named at least one target title, which is
 * the first required field of the preferences form and the one value the search
 * cannot run without. `ensure_identity_user` provisions every new Clerk account
 * with `target_titles: []`, so a genuinely new account reads as incomplete
 * without any migration.
 *
 * Deriving costs one thing, stated plainly: clearing every target title sends
 * you back through the wizard. That is rare, and its likeliest cause is
 * confusion, so re-running setup is arguably the right answer rather than a bug.
 *
 * It **fails open**. A preferences request that errors reports "complete",
 * because bouncing an established user into onboarding over a transient network
 * failure is far worse than letting a new account reach an empty dashboard once.
 */
async function resolveSetupCompletion(): Promise<boolean> {
  try {
    const preferences = await getPreferences();
    return preferences.target_titles.length > 0;
  } catch {
    return true;
  }
}

async function resolveSession(): Promise<WorkspaceSession> {
  try {
    const profile = await getProfile();
    const isPlatformAdmin = profile.permissions.includes("platform:admin");
    // A platform admin sees every Pro surface even if their own tenant record
    // is unreachable, so the tenant call is allowed to fail without taking the
    // whole session down with it.
    const [tenant, hasCompletedSetup] = await Promise.all([
      getTenant(profile.tenant_id).catch(() => null),
      resolveSetupCompletion()
    ]);
    return {
      profile,
      plan: tenant?.plan ?? (isPlatformAdmin ? "scale" : "starter"),
      isPlatformAdmin,
      hasCompletedSetup
    };
  } catch {
    return { profile: null, plan: "starter", isPlatformAdmin: false, hasCompletedSetup: true };
  }
}

export function loadWorkspaceSession(): Promise<WorkspaceSession> {
  if (!sessionPromise) {
    sessionPromise = resolveSession().then((session) => {
      if (session.profile) {
        resolvedSession = session;
      } else {
        // A failed resolve must not stick for the rest of the visit; the next
        // mount retries rather than serving the free plan forever.
        sessionPromise = null;
      }
      return session;
    });
  }
  return sessionPromise;
}

// Mounted providers, so a refresh reaches React and not just the module memo.
const subscribers = new Set<(session: WorkspaceSession) => void>();

/**
 * Call after anything that changes the session: saving first-run preferences,
 * a Stripe upgrade.
 *
 * This *must* push the new value into every mounted provider. Clearing the
 * module memo alone left the context holding the stale session, because the
 * provider's effect only runs while its status is "loading" — so a completed
 * setup still read `hasCompletedSetup: false`, and `SetupGate` bounced the user
 * from the end of the wizard back to its first step with their answers gone.
 * The same staleness silently applied to plan changes after a Stripe upgrade.
 */
export function refreshWorkspaceSession(): Promise<WorkspaceSession> {
  sessionPromise = null;
  resolvedSession = null;
  return loadWorkspaceSession().then((session) => {
    for (const notify of subscribers) {
      notify(session);
    }
    return session;
  });
}

const WorkspaceSessionContext = createContext<WorkspaceSessionState>(loadingState);

export function WorkspaceSessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WorkspaceSessionState>(() =>
    resolvedSession ? { status: "ready", ...resolvedSession } : loadingState
  );

  useEffect(() => {
    if (state.status === "ready") {
      return;
    }
    let cancelled = false;
    void loadWorkspaceSession().then((session) => {
      if (!cancelled) {
        setState({ status: "ready", ...session });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state.status]);

  // Separate from the effect above, which deliberately stops running once the
  // session is ready. Without this subscription a refresh would update the
  // module memo and never reach the rendered tree.
  useEffect(() => {
    const notify = (session: WorkspaceSession) => setState({ status: "ready", ...session });
    subscribers.add(notify);
    return () => {
      subscribers.delete(notify);
    };
  }, []);

  return (
    <WorkspaceSessionContext.Provider value={state}>{children}</WorkspaceSessionContext.Provider>
  );
}

export function useWorkspaceSession() {
  return useContext(WorkspaceSessionContext);
}

/** Whether the plan unlocks the Pro-only surfaces (today: Application Tracker). */
export function hasProAccess(session: WorkspaceSessionState) {
  return session.isPlatformAdmin || session.plan === "growth" || session.plan === "scale";
}
