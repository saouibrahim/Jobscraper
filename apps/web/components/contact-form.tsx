"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, Send } from "lucide-react";
import { useTranslations } from "next-intl";

import { reportSupportEvent } from "@/lib/support";

export function ContactForm() {
  const t = useTranslations("ContactPage");
  const [status, setStatus] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<"success" | "error">("success");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [topic, setTopic] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("topic") === "enterprise"
      ? "enterprise"
      : "support"
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "");
    const email = String(formData.get("email") ?? "");
    const message = String(formData.get("message") ?? "");
    const selectedTopic = String(formData.get("topic") ?? topic);

    try {
      const delivered = await reportSupportEvent({
        type: "help",
        title: selectedTopic === "enterprise" ? "Enterprise solution request" : "Customer support message",
        message,
        severity: "medium",
        userEmail: email,
        context: { name, topic: selectedTopic }
      });
      if (!delivered) {
        throw new Error("Support webhook delivery failed.");
      }
      setStatusKind("success");
      setStatus(t("received"));
      form.reset();
    } catch {
      setStatusKind("error");
      setStatus(t("error"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="grid gap-4">
        <label className="grid gap-2 text-sm font-medium">
          {t("name")}
          <input
            name="name"
            required
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("email")}
          <input
            name="email"
            type="email"
            required
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("topic")}
          <select
            name="topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          >
            <option value="support">{t("support")}</option>
            <option value="billing">{t("billing")}</option>
            <option value="sources">{t("listingIssue")}</option>
            <option value="enterprise">{t("enterprise")}</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("message")}
          <textarea
            name="message"
            required
            rows={5}
            className="resize-none rounded-lg border border-border bg-background px-3 py-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-soft"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {isSubmitting ? t("sending") : t("send")}
      </button>
      {status ? (
        <div
          className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
            statusKind === "success"
          ? "border-accent/30 bg-accent/10 text-accent"
          : "border-danger/30 bg-danger/10 text-danger"
          }`}
        >
          {statusKind === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{status}</span>
        </div>
      ) : null}
    </form>
  );
}
