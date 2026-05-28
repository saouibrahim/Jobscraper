"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { createSource, type SourceCreatePayload } from "@/lib/client-api";

export function SourceCreateForm() {
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setStatus(null);

    try {
      await createSource({
        name: String(form.get("name") ?? ""),
        type: String(form.get("type") ?? "company_site") as SourceCreatePayload["type"],
        url: String(form.get("url") ?? ""),
        cadence_minutes: Number(form.get("cadence_minutes") || 1440),
        tags: splitList(String(form.get("tags") ?? "")),
        is_active: form.get("is_active") === "on"
      });
      setStatus("Source created. Refresh the page to see it in the server-rendered list.");
      event.currentTarget.reset();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to create source");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-5 grid gap-4 rounded-lg border border-border bg-card p-5 shadow-soft lg:grid-cols-[1fr_140px_1fr_120px_auto] lg:items-end">
      <label className="grid gap-2 text-sm font-medium">
        Name
        <input name="name" required placeholder="Company career page" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Type
        <select name="type" defaultValue="company_site" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10">
          <option value="company_site">Company</option>
          <option value="job_board">Job board</option>
          <option value="ats">ATS</option>
          <option value="rss">RSS</option>
          <option value="api">API</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        URL
        <input name="url" type="url" required placeholder="https://example.com/careers" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Cadence
        <input name="cadence_minutes" type="number" min="15" defaultValue="1440" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <button className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" disabled={isSubmitting}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add
      </button>
      <label className="grid gap-2 text-sm font-medium lg:col-span-2">
        Tags
        <input name="tags" placeholder="remote, backend, europe" className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" />
      </label>
      <label className="flex items-center gap-2 text-sm lg:col-span-3">
        <input name="is_active" type="checkbox" defaultChecked className="h-4 w-4" />
        Enable source immediately
      </label>
      {status ? <p className="text-sm text-muted-foreground lg:col-span-5">{status}</p> : null}
    </form>
  );
}

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
