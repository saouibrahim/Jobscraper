"use client";

import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

export function ContactForm() {
  const [status, setStatus] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("Thanks, we received your message. The production email provider can be connected next.");
    event.currentTarget.reset();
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
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-soft"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        Send message
      </button>
      {status ? (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </div>
      ) : null}
    </form>
  );
}
