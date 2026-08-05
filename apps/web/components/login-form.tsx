"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { LoadingOverlay } from "@/components/loading-overlay";
import { createDemoSession, saveSession } from "@/lib/client-api";

export function LoginForm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [name, setName] = useState("Ibrahim");
  const [email, setEmail] = useState("demo@jobscraper.local");
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    try {
      const session = await createDemoSession({ name, email });
      saveSession(session, rememberMe);
      setStatus(session.message);
      router.push("/workspace/job-preferences");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("unableSession"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {isSubmitting ? <LoadingOverlay message={t("signingIn")} /> : null}
      <form onSubmit={submit} className="mx-auto max-w-xl rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            {t("name")}
            <input
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            {t("email")}
            <input
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          {t("rememberMe")}
        </label>
        <button
          className="mt-5 h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          disabled={isSubmitting}
        >
          {isSubmitting ? t("creatingSession") : t("continue")}
        </button>
        {status ? <p className="mt-3 text-sm text-muted-foreground">{status}</p> : null}
      </form>
    </>
  );
}
