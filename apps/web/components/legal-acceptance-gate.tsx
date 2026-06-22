"use client";

import { useClerk } from "@clerk/nextjs";
import { FileCheck2, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { acceptLegalTerms, getLegalAcceptance } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";
import { WorkspaceLoading } from "@/components/workspace-loading";

type GateState = "loading" | "required" | "accepted" | "error";

export function LegalAcceptanceGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("LegalGate");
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
      setMessage(t("genericError"));
      setState("error");
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadAcceptance(), 0);
    return () => window.clearTimeout(timer);
  }, [loadAcceptance]);

  async function accept() {
    if (!termsAccepted || !processingAcknowledged) {
      setMessage(t("confirmBoth"));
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
      setMessage(t("genericError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (state === "accepted") {
    return <>{children}</>;
  }

  if (state === "loading") {
    return <WorkspaceLoading fullScreen message={t("prepare")} />;
  }

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-navy/80 p-4 backdrop-blur-sm">
      <section
        className="my-4 w-full max-w-2xl rounded-lg border border-border bg-card p-5 text-card-foreground shadow-soft sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-acceptance-title"
      >
        {state === "error" ? (
          <div className="flex min-h-64 flex-col items-center justify-center text-center">
            <ShieldCheck className="h-9 w-9 text-danger" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-semibold">{t("verifyErrorTitle")}</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{message}</p>
            <button
              type="button"
              onClick={() => void loadAcceptance()}
              className="mt-5 h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              {t("tryAgain")}
            </button>
          </div>
        ) : (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 id="legal-acceptance-title" className="mt-5 text-2xl font-semibold tracking-normal">
              {t("title")}
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {t("intro")}
            </p>

            <div className="mt-5 grid gap-3 rounded-lg border border-border bg-background/70 p-4 text-sm leading-6 text-muted-foreground">
              <p>
                {t("processingOne")}
              </p>
              <p>
                {t("processingTwo")}
              </p>
              <div className="flex flex-wrap gap-3 font-semibold">
                <Link href="/terms" target="_blank" className="text-primary hover:underline">
                  {t("terms")}
                </Link>
                <Link href="/privacy" target="_blank" className="text-primary hover:underline">
                  {t("privacy")}
                </Link>
                <Link href="/cookies" target="_blank" className="text-primary hover:underline">
                  {t("cookies")}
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
                  {t("agreeTerms")} <span className="text-danger">*</span>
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
                  {t("agreeProcessing")}{" "}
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
                {isSubmitting ? t("saving") : t("accept")}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function LegalExitButton() {
  const t = useTranslations("LegalGate");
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
        {t("signOut")}
      </button>
    );
  }

  return <ClerkLegalExitButton />;
}

function ClerkLegalExitButton() {
  const t = useTranslations("LegalGate");
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      onClick={() => void signOut({ redirectUrl: "/" })}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold transition hover:bg-muted"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      {t("signOut")}
    </button>
  );
}
