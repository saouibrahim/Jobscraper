"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, Send } from "lucide-react";

import { customerSafeErrorMessage, reportSupportEvent } from "@/lib/support";

export function ContactForm() {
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
      setStatus("Thanks, we received your message. We will reply as soon as possible.");
      form.reset();
    } catch {
      setStatusKind("error");
      setStatus(customerSafeErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="grid gap-4">
        <label className="grid gap-2 text-sm font-medium">
          Name
          <input
            name="name"
            required
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            required
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Topic
          <select
            name="topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          >
            <option value="support">Support</option>
            <option value="billing">Billing</option>
            <option value="sources">Source or listing issue</option>
            <option value="enterprise">Enterprise solution</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Message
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
        {isSubmitting ? "Sending..." : "Send message"}
      </button>
      {status ? (
        <div
          className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
            statusKind === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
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
