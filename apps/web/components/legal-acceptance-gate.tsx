"use client";

import { useClerk } from "@clerk/nextjs";
import { FileCheck2, LogOut } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from "@/components/ui/dialog";
import { acceptLegalTerms, getLegalAcceptance } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";
import { WorkspaceLoading } from "@/components/workspace-loading";

type GateState = "loading" | "required" | "accepted" | "error";

/**
 * The first screen a new account ever sees, and the one a returning account
 * sees again whenever the terms are revised.
 *
 * It is deliberately non-dismissible: there is nothing behind it to return to,
 * so the only exits are accepting or signing out. That is why `DialogContent`
 * runs with `hideClose` and both Escape and outside-clicks are blocked — an
 * affordance that cannot work is worse than no affordance. Radix still supplies
 * the focus trap and scroll lock, which the previous hand-rolled `<div
 * role="dialog">` did not, so focus could tab out into the workspace behind it.
 */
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
    <Dialog open>
      <DialogContent
        hideClose
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto"
      >
        {state === "error" ? (
          <ErrorState message={message} onRetry={() => void loadAcceptance()} />
        ) : (
          <>
            <span
              className="grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground"
              aria-hidden="true"
            >
              <FileCheck2 className="size-5" />
            </span>

            <DialogTitle className="mt-5 text-2xl">{t("title")}</DialogTitle>
            <DialogDescription>{t("intro")}</DialogDescription>

            <div className="mt-5 grid gap-3 rounded-2xl border border-border bg-background/70 p-4 text-sm leading-relaxed text-muted-foreground">
              <p>{t("processingOne")}</p>
              <p>{t("processingTwo")}</p>
              <div className="flex flex-wrap gap-4 font-medium">
                <LegalLink href="/terms">{t("terms")}</LegalLink>
                <LegalLink href="/privacy">{t("privacy")}</LegalLink>
                <LegalLink href="/cookies">{t("cookies")}</LegalLink>
              </div>
            </div>

            <div className="mt-5 grid gap-3">
              <ConsentRow
                id="legal-gate-terms"
                checked={termsAccepted}
                onCheckedChange={setTermsAccepted}
              >
                {t("agreeTerms")}
              </ConsentRow>
              <ConsentRow
                id="legal-gate-processing"
                checked={processingAcknowledged}
                onCheckedChange={setProcessingAcknowledged}
              >
                {t("agreeProcessing")}
              </ConsentRow>
            </div>

            {message ? (
              <Alert variant="danger" className="mt-4">
                {message}
              </Alert>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <LegalExitButton />
              <Button
                type="button"
                onClick={() => void accept()}
                disabled={!termsAccepted || !processingAcknowledged || isSubmitting}
              >
                {isSubmitting ? t("saving") : t("accept")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ErrorState({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  const t = useTranslations("LegalGate");

  return (
    <div className="flex min-h-64 flex-col items-center justify-center py-4 text-center">
      {/* The title stays mounted in both branches so Radix always has its
          accessible name, even when the status request is what failed. */}
      <DialogTitle className="text-xl">{t("verifyErrorTitle")}</DialogTitle>
      <DialogDescription className="max-w-md">{message}</DialogDescription>
      <Button type="button" variant="outline" className="mt-5" onClick={onRetry}>
        {t("tryAgain")}
      </Button>
    </div>
  );
}

function LegalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      {children}
    </Link>
  );
}

/**
 * Both consents are mandatory. The asterisk is decoration — `required` on the
 * control is what actually reaches assistive tech, since the old version
 * carried the obligation in a red glyph and nothing else.
 */
function ConsentRow({
  id,
  checked,
  onCheckedChange,
  children
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-3.5 text-sm leading-relaxed transition-colors hover:bg-muted/60 has-[:focus-visible]:bg-muted/60"
    >
      <Checkbox
        id={id}
        required
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        className="mt-0.5"
      />
      <span className="min-w-0">
        {children} <span className="text-danger" aria-hidden="true">*</span>
      </span>
    </label>
  );
}

function LegalExitButton() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <LocalLegalExitButton />;
  }
  return <ClerkLegalExitButton />;
}

function ExitControl({ onClick }: { onClick: () => void }) {
  const t = useTranslations("LegalGate");
  return (
    <Button type="button" variant="outline" onClick={onClick}>
      <LogOut aria-hidden="true" />
      {t("signOut")}
    </Button>
  );
}

function LocalLegalExitButton() {
  return (
    <ExitControl
      onClick={() => {
        window.localStorage.removeItem("jobscraper.session");
        window.sessionStorage.removeItem("jobscraper.session");
        window.location.assign("/");
      }}
    />
  );
}

function ClerkLegalExitButton() {
  const { signOut } = useClerk();
  return <ExitControl onClick={() => void signOut({ redirectUrl: "/" })} />;
}
