"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, Send } from "lucide-react";
import { useTranslations } from "next-intl";

import { reportSupportEvent } from "@/lib/support";
import { fieldClass } from "@/components/ui/input";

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
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-8 shadow-1">
      <div className="grid gap-5">
        <label className="grid gap-2 text-[13.5px] font-medium tracking-tight">
          {t("name")}
          <input
            name="name"
            required
            className={`${fieldClass} h-11`}
          />
        </label>
        <label className="grid gap-2 text-[13.5px] font-medium tracking-tight">
          {t("email")}
          <input
            name="email"
            type="email"
            required
            className={`${fieldClass} h-11`}
          />
        </label>
        <label className="grid gap-2 text-[13.5px] font-medium tracking-tight">
          {t("topic")}
          <select
            name="topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            className={`${fieldClass} h-11`}
          >
            <option value="support">{t("support")}</option>
            <option value="billing">{t("billing")}</option>
            <option value="sources">{t("listingIssue")}</option>
            <option value="enterprise">{t("enterprise")}</option>
          </select>
        </label>
        <label className="grid gap-2 text-[13.5px] font-medium tracking-tight">
          {t("message")}
          <textarea
            name="message"
            required
            rows={5}
            className={`${fieldClass} resize-none py-3`}
          />
        </label>
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-[15px] font-medium text-primary-foreground shadow-2 transition-transform hover:bg-primary-hover disabled:opacity-60 motion-safe:hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {isSubmitting ? t("sending") : t("send")}
      </button>
      {status ? (
        <div
          className={`mt-5 flex items-start gap-2.5 rounded-xl border p-4 text-[14.5px] ${
            statusKind === "success"
              ? "border-success/25 bg-success/10 text-success"
              : "border-danger/25 bg-danger/10 text-danger"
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
