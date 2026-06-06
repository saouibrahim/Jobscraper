"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, PlugZap, Save, ShieldCheck } from "lucide-react";

import {
  getAIProviderSettings,
  getProfile,
  testAIProviderSettings,
  updateAIProviderSettings,
  type AIProvider,
  type AIProviderSettings,
  type UserProfile
} from "@/lib/client-api";
import { useAppFeedback } from "@/components/app-feedback";

const providerLabels: Record<AIProvider, string> = {
  local: "Local",
  openai: "OpenAI",
  anthropic: "Claude",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  custom: "Self-hosted"
};

const modelPlaceholders: Record<AIProvider, string> = {
  local: "local-resume-analyzer",
  openai: "gpt-4o-mini",
  anthropic: "claude-sonnet-4-5",
  mistral: "mistral-small-latest",
  deepseek: "deepseek-v4-flash",
  custom: "your-model-id"
};

export function AIProviderSettingsPanel() {
  const { notify } = useAppFeedback();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AIProviderSettings | null>(null);
  const [provider, setProvider] = useState<AIProvider>("local");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isPlatformAdmin = useMemo(() => {
    if (!profile) {
      return false;
    }
    return profile.permissions?.includes("platform:admin");
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const profileResponse = await getProfile();
        if (cancelled) {
          return;
        }
        setProfile(profileResponse);
        if (profileResponse.permissions?.includes("platform:admin")) {
          const settingsResponse = await getAIProviderSettings();
          if (!cancelled) {
            applySettings(settingsResponse);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setNotice({ type: "error", message: friendlyError(error) });
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  function applySettings(nextSettings: AIProviderSettings) {
    setSettings(nextSettings);
    setProvider(nextSettings.provider);
    setModel(nextSettings.model);
    setCustomBaseUrl(nextSettings.custom_base_url ?? "");
    setApiKey("");
    setClearApiKey(false);
  }

  async function save() {
    setIsSaving(true);
    setNotice(null);
    try {
      const nextSettings = await updateAIProviderSettings({
        provider,
        model: model.trim(),
        api_key: apiKey.trim() || undefined,
        clear_api_key: clearApiKey,
        custom_base_url: customBaseUrl.trim() || null
      });
      applySettings(nextSettings);
      setNotice({ type: "success", message: "AI provider updated." });
      notify({
        kind: "success",
        title: "AI provider saved",
        message: `${providerLabels[nextSettings.provider]} is now configured for approved platform AI features.`
      });
    } catch (error) {
      setNotice({ type: "error", message: friendlyError(error) });
      notify({
        kind: "error",
        title: "AI provider not saved",
        message: friendlyError(error)
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function testProvider() {
    setIsTesting(true);
    setNotice(null);
    try {
      const result = await testAIProviderSettings();
      setNotice({ type: result.ok ? "success" : "error", message: result.message });
    } catch (error) {
      setNotice({ type: "error", message: friendlyError(error) });
    } finally {
      setIsTesting(false);
    }
  }

  if (!profile) {
    return (
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <p className="text-sm text-muted-foreground">Loading AI provider settings...</p>
      </section>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Platform admin access required
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          The global AI key is managed by the SaaS owner and is only used through approved app features.
        </p>
      </section>
    );
  }

  if (!settings) {
    return (
      <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
        <p className="text-sm text-muted-foreground">Loading AI provider settings...</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Platform AI Provider</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">Global Admin Controls</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This shared provider powers CV analysis and other approved AI features for all users.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {settings.api_key_present ? "Global key stored" : "No global key stored"}
        </div>
      </div>

      <div className="mt-5 grid gap-5">
        <div className="grid gap-2">
          <span className="text-sm font-medium">Provider</span>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
            {settings.allowed_providers.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setProvider(item);
                  setModel((current) => current || modelPlaceholders[item]);
                }}
                className={`h-10 rounded-lg border px-3 text-sm font-semibold transition ${
                  provider === item
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {providerLabels[item]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Model
            <input
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder={modelPlaceholders[provider]}
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            API key
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <input
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder={settings.api_key_present ? "Leave blank to keep current key" : "Paste provider key"}
                type="password"
                className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
              />
            </div>
          </label>
        </div>

        {provider === "custom" ? (
          <label className="grid gap-2 text-sm font-medium">
            Self-hosted base URL
            <input
              value={customBaseUrl}
              onChange={(event) => setCustomBaseUrl(event.target.value)}
              placeholder="http://your-vps:8000/v1"
              className="h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
        ) : null}

        <label className="flex items-center gap-2 text-sm">
          <input
            checked={clearApiKey}
            onChange={(event) => setClearApiKey(event.target.checked)}
            type="checkbox"
            className="h-4 w-4"
          />
          Clear stored key for selected provider
        </label>

        {notice ? (
          <div
            className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
              notice.type === "success"
          ? "border-accent/30 bg-accent/10 text-accent"
          : "border-danger/30 bg-danger/10 text-danger"
            }`}
          >
            {notice.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{notice.message}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {isSaving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={testProvider}
            disabled={isTesting}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold disabled:opacity-60"
          >
            <PlugZap className="h-4 w-4" aria-hidden="true" />
            {isTesting ? "Testing..." : "Test"}
          </button>
        </div>
      </div>
    </section>
  );
}

function friendlyError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Request failed.";
  }
  try {
    const parsed = JSON.parse(error.message);
    return parsed.detail ?? error.message;
  } catch {
    return error.message;
  }
}
