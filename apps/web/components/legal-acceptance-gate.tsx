"use client";

import { useClerk } from "@clerk/nextjs";
import { FileCheck2, LoaderCircle, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { acceptLegalTerms, getLegalAcceptance } from "@/lib/client-api";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

type GateState = "loading" | "required" | "accepted" | "error";

export function LegalAcceptanceGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>("loading");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [processingAcknowledged, setProcessingAcknowledged] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadAcceptance = useCallback(async () => {
    setState("loading");
    setMessage(null);
    try {
      const acceptance = await getLegalAcceptance();
      setState(acceptance.is_current ? "accepted" : "required");
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Legal acceptance status failed to load",
        message: errorDetail(error),
        severity: "high"
      });
      setMessage(customerSafeErrorMessage);
      setState("error");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadAcceptance(), 0);
    return () => window.clearTimeout(timer);
  }, [loadAcceptance]);

  async function accept() {
    if (!termsAccepted || !processingAcknowledged) {
      setMessage("Please confirm both required items before continuing.");
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    try {
      await acceptLegalTerms();
      setState("accepted");
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "Legal acceptance could not be saved",
        message: errorDetail(error),
        severity: "high"
      });
      setMessage(customerSafeErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (state === "accepted") {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-navy/80 p-4 backdrop-blur-sm">
      <section
        className="my-4 w-full max-w-2xl rounded-lg border border-border bg-card p-5 text-card-foreground shadow-soft sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-acceptance-title"
      >
        {state === "loading" ? (
          <div className="flex min-h-64 flex-col items-center justify-center text-center">
            <LoaderCircle className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
            <p className="mt-4 text-sm font-semibold">Preparing your account</p>
            <p className="mt-1 text-sm text-muted-foreground">Checking the agreements linked to your account.</p>
          </div>
        ) : state === "error" ? (
          <div className="flex min-h-64 flex-col items-center justify-center text-center">
            <ShieldCheck className="h-9 w-9 text-danger" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-semibold">We could not verify your agreements</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{message}</p>
            <button
              type="button"
              onClick={() => void loadAcceptance()}
              className="mt-5 h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 id="legal-acceptance-title" className="mt-5 text-2xl font-semibold tracking-normal">
              Review JobScraper&apos;s terms
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Before using the CRM, please review the agreements that govern the service and explain how your job-search data is processed.
            </p>

            <div className="mt-5 grid gap-3 rounded-lg border border-border bg-background/70 p-4 text-sm leading-6 text-muted-foreground">
              <p>
                JobScraper processes your account identity, job preferences, CV content and analysis, selected sources, listings,
                application activity, and security logs to provide and protect the service.
              </p>
              <p>
                Service providers may include Clerk, Vercel, Railway, Supabase, Stripe, storage providers, and the AI provider selected
                by JobScraper. Optional analytics and advertising remain controlled separately through Cookie settings.
              </p>
              <div className="flex flex-wrap gap-3 font-semibold">
                <Link href="/terms" target="_blank" className="text-primary hover:underline">
                  Terms of Service
                </Link>
                <Link href="/privacy" target="_blank" className="text-primary hover:underline">
                  Privacy Policy
                </Link>
                <Link href="/cookies" target="_blank" className="text-primary hover:underline">
                  Cookie Policy
                </Link>
              </div>
            </div>

            <div className="mt-5 grid gap-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span className="text-sm leading-6">
                  I agree to the Terms of Service and confirm that I have read the Privacy Policy. <span className="text-danger">*</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
                <input
                  type="checkbox"
                  checked={processingAcknowledged}
                  onChange={(event) => setProcessingAcknowledged(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span className="text-sm leading-6">
                  I understand that JobScraper must process the data I submit to analyze my CV, find jobs, rank matches, and track applications.{" "}
                  <span className="text-danger">*</span>
                </span>
              </label>
            </div>

            {message ? <p className="mt-4 text-sm font-medium text-danger">{message}</p> : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <LegalExitButton />
              <button
                type="button"
                onClick={() => void accept()}
                disabled={!termsAccepted || !processingAcknowledged || isSubmitting}
                className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Accept and continue"}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function LegalExitButton() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <button
        type="button"
        onClick={() => {
          window.localStorage.removeItem("jobscraper.session");
          window.sessionStorage.removeItem("jobscraper.session");
          window.location.assign("/");
        }}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold transition hover:bg-muted"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Sign out
      </button>
    );
  }

  return <ClerkLegalExitButton />;
}

function ClerkLegalExitButton() {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      onClick={() => void signOut({ redirectUrl: "/" })}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold transition hover:bg-muted"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      Sign out
    </button>
  );
}
