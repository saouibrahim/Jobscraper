"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, CheckCircle2, CircleAlert, Crown, ExternalLink, Globe2, LoaderCircle, MapPin, Search, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { m } from "motion/react";

import { useAppFeedback } from "@/components/app-feedback";
import { trackAnalyticsEvent } from "@/components/google-analytics";
import { MotionDialog } from "@/components/motion-primitives";
import {
  discoverJobSources,
  getPreferences,
  getProfile,
  getTenant,
  saveJobSources,
  type JobSourceChoice,
  type TenantPlan
} from "@/lib/client-api";
import { STARTER_SOURCE_LIMIT } from "@/lib/permissions";
import { customerSafeErrorMessage, errorDetail, reportSupportEvent } from "@/lib/support";

export function SourceRecommendations({
  existingSourceCount,
  onComplete
}: {
  existingSourceCount: number;
  onComplete?: () => void;
}) {
  const t = useTranslations("Sources");
  const router = useRouter();
  const { notify } = useAppFeedback();
  const [country, setCountry] = useState("France");
  const [city, setCity] = useState("Paris");
  const [region, setRegion] = useState("");
  const [keywords, setKeywords] = useState("data scientist, machine learning engineer");
  const [remoteAllowed, setRemoteAllowed] = useState(true);
  const [targetLocations, setTargetLocations] = useState<string[]>([]);
  const [sources, setSources] = useState<JobSourceChoice[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectionLimit, setSelectionLimit] = useState(STARTER_SOURCE_LIMIT);
  const [planName, setPlanName] = useState("Free");
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const [sourceDialog, setSourceDialog] = useState<"limits" | "full" | null>(null);
  const [sourcesSaved, setSourcesSaved] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadSetup() {
      const [preferences, profile] = await Promise.all([
        getPreferences().catch(() => null),
        getProfile().catch(() => null)
      ]);
      const tenant = profile ? await getTenant(profile.tenant_id).catch(() => null) : null;
      if (!mounted) {
        return;
      }
      if (tenant || profile) {
        const limit = planLimit(tenant?.plan ?? "starter");
        setSelectionLimit(limit);
        setPlanName(planLabel(tenant?.plan ?? "starter"));
      }
      setPreferencesReady(Boolean(preferences?.target_titles?.length && preferences.target_locations?.length && preferences.skills?.length));
      setTargetLocations(preferences?.target_locations ?? []);
      if (preferences?.target_locations?.[0]) {
        const location = parsePreferredLocation(preferences.target_locations);
        setCountry(location.country || "France");
        setCity(location.city);
        setRegion(location.region);
      }
      if (preferences?.target_titles?.length) {
        setKeywords(preferences.target_titles.slice(0, 3).join(", "));
      }
      setRemoteAllowed(preferences?.remote_preference?.includes("remote") ?? true);
    }
    loadSetup().catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const parsedKeywords = useMemo(() => parseKeywords(keywords), [keywords]);
  const availableSourceSlots = Math.max(0, selectionLimit - existingSourceCount);
  const savedSourceLimitReached = existingSourceCount >= selectionLimit;

  async function findSources() {
    if (!preferencesReady) {
      setStatus({ type: "info", message: t("preferencesRequired") });
      return;
    }
    if (!country.trim() || !parsedKeywords.length) {
      setStatus({ type: "info", message: t("countryKeywordRequired") });
      return;
    }

    setIsDiscovering(true);
    setStatus(null);
    try {
      const result = await discoverJobSources({
        country: country.trim(),
        city: city.trim() || null,
        region: region.trim() || null,
        locations: targetLocations,
        keywords: parsedKeywords,
        remote_allowed: remoteAllowed
      });
      setSources(result.sources);
      setSelected(
        result.sources
          .filter((source) => source.recommended && isSelectable(source))
          .slice(0, availableSourceSlots)
          .map((source) => source.id)
      );
      setStatus({
        type: availableSourceSlots ? "success" : "info",
        message: availableSourceSlots
          ? `Found ${result.sources.length} public source option(s). You can save ${availableSourceSlots} more on your ${planName} plan.`
          : `Found ${result.sources.length} public source option(s), but your ${planName} plan is at its saved-source limit. Delete one below before adding another.`
      });
      trackAnalyticsEvent("source_discovery_completed", {
        source_count: result.sources.length,
        available_slots: availableSourceSlots
      });
    } catch (error) {
      const message = sourceActionErrorMessage(error);
      void reportSupportEvent({
        type: "error",
        title: "Location source discovery failed",
        message: errorDetail(error),
        severity: "medium",
        context: { country, city, region, locations: targetLocations, keywords: parsedKeywords }
      });
      setStatus(null);
      notify({
        kind: "error",
        title: "Sources could not be found",
        message
      });
    } finally {
      setIsDiscovering(false);
    }
  }

  async function saveSelectedSources() {
    if (selected.length > availableSourceSlots) {
      setSourceDialog("full");
      return;
    }
    if (!selected.length) {
      if (availableSourceSlots === 0) {
        setSourceDialog("full");
        return;
      }
      notify({
        kind: "info",
        title: t("chooseSourceTitle"),
        message: t("chooseAtLeastOne")
      });
      return;
    }
    setIsSaving(true);
    setStatus(null);
    try {
      const result = await saveJobSources({
        country: country.trim(),
        city: city.trim() || null,
        region: region.trim() || null,
        locations: targetLocations,
        keywords: parsedKeywords,
        remote_allowed: remoteAllowed,
        selected_sources: selected
      });
      onComplete?.();
      setSourcesSaved(true);
      notify({
        kind: "success",
        title: t("savedToastTitle"),
        message: t("savedToast", { count: result.saved_count })
      });
      trackAnalyticsEvent("sources_saved", {
        source_count: result.saved_count,
        plan: planName.toLowerCase()
      });
    } catch (error) {
      const message = sourceActionErrorMessage(error);
      void reportSupportEvent({
        type: "error",
        title: "Saving job sources failed",
        message: errorDetail(error),
        severity: "high",
        context: { selected, country, city, region, locations: targetLocations, keywords: parsedKeywords }
      });
      setStatus(null);
      notify({
        kind: "error",
        title: "Sources were not saved",
        message
      });
    } finally {
      setIsSaving(false);
    }
  }

  function toggle(source: JobSourceChoice) {
    if (!isSelectable(source)) {
      setStatus({ type: "info", message: t("needsConfiguration", { source: source.name }) });
      return;
    }
    setSelected((current) => {
      if (current.includes(source.id)) {
        return current.filter((item) => item !== source.id);
      }
      if (availableSourceSlots === 0 || current.length >= availableSourceSlots) {
        setSourceDialog("full");
        return current;
      }
      setStatus(null);
      return [...current, source.id];
    });
  }

  return (
    <>
    <section className="mb-5 rounded-lg border border-border bg-card p-5 shadow-soft">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{t("eyebrow")}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-normal">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("intro")}
          </p>
          <div className="mt-5 grid gap-3">
            <div className="flex flex-wrap gap-2">
              {targetLocations.length ? (
                targetLocations.map((location) => (
                  <span key={location} className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium">
                    <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                    {location}
                  </span>
                ))
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  {t("locationNotSet")}
                </span>
              )}
              {parsedKeywords.map((keyword) => (
                <span key={keyword} className="rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium">
                  {keyword}
                </span>
              ))}
              {remoteAllowed ? (
                <span className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent">{t("remoteIncluded")}</span>
              ) : null}
            </div>
            <Link href="/app/job-preferences" className="w-fit text-sm font-semibold text-primary hover:underline">
              {t("editPreferences")}
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={findSources} disabled={isDiscovering} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {isDiscovering ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
              {isDiscovering ? t("finding") : t("findSources")}
            </button>
            <button
              type="button"
              onClick={saveSelectedSources}
              disabled={isSaving || selected.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold disabled:opacity-60"
            >
              {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              {isSaving ? t("saving") : t("saveSources")}
            </button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {t("planUsage", {
              plan: planName,
              limit: selectionLimit,
              current: existingSourceCount,
              remaining: availableSourceSlots
            })}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{t("choices")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("selected", { count: selected.length })}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceDialog("limits")}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold"
              >
              <Crown className="h-4 w-4 text-accent" aria-hidden="true" />
                {t("sourceLimits")}
              </button>
              {sources.length ? (
                <button
                  type="button"
                  onClick={saveSelectedSources}
                  disabled={isSaving || selected.length === 0}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  {isSaving ? t("saving") : t("saveSources")}
                </button>
              ) : null}
              <Globe2 className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {sources.length ? (
              sources.map((source) => {
                const isSelected = selected.includes(source.id);
                const disabled = !isSelectable(source);
                return (
                  <m.article
                    key={source.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={disabled ? undefined : { y: -3 }}
                    className={`min-h-36 rounded-lg border p-4 text-left transition active:scale-[0.98] ${
                      isSelected ? "border-primary bg-primary/10" : "border-border bg-background/70 hover:border-primary/50"
                    } ${disabled ? "opacity-60" : ""}`}
                  >
                    <button type="button" onClick={() => toggle(source)} className="w-full text-left">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">{source.name}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">{source.type.replace("_", " ")}</p>
                        </div>
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                          {isSelected ? <Check className="h-4 w-4" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">{source.reason}</p>
                      <span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${availabilityClass(source.availability_status)}`}>
                        {availabilityLabel(source.availability_status, t)}
                      </span>
                    </button>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      {t("openPublicSource")}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </m.article>
                );
              })
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-background/70 p-5 text-sm text-muted-foreground md:col-span-2">
                {t("empty")}
              </div>
            )}
          </div>
        </div>
      </div>

      {status ? (
        <p className={`mt-4 rounded-lg border px-3 py-2 text-sm ${statusClass(status.type)}`}>
          {status.message}
        </p>
      ) : null}
    </section>
    <MotionDialog
      open={Boolean(sourceDialog)}
      labelledBy="source-plan-title"
      panelClassName="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft"
    >
          <div className="flex items-start justify-between gap-4">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${sourceDialog === "full" ? "bg-danger/10 text-danger" : "bg-accent/10 text-accent"}`}>
              {sourceDialog === "full" ? <CircleAlert className="h-5 w-5" aria-hidden="true" /> : <Crown className="h-5 w-5" aria-hidden="true" />}
            </div>
            <button type="button" onClick={() => setSourceDialog(null)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-border" aria-label={t("close")}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <h2 id="source-plan-title" className="mt-4 text-lg font-semibold">
            {sourceDialog === "full"
              ? savedSourceLimitReached
                ? t("savedLimitTitle")
                : t("selectionFullTitle")
              : t("sourceLimits")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {sourceDialog === "full"
              ? savedSourceLimitReached
                ? t("savedLimitBody", { plan: planName, count: existingSourceCount })
                : t("selectionFullBody", { plan: planName })
              : t("limitsBody", { plan: planName, count: selectionLimit })}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {sourceDialog === "full" && savedSourceLimitReached ? (
              <>
                <button type="button" onClick={() => setSourceDialog(null)} className="h-10 rounded-lg border border-border px-4 text-sm font-semibold">
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceDialog(null);
                    document.getElementById("saved-sources")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-sm font-semibold text-white"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t("manageSaved")}
                </button>
              </>
            ) : sourceDialog === "full" ? (
              <button type="button" onClick={() => setSourceDialog(null)} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
                {t("reviewSelection")}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setSourceDialog(null)} className="h-10 rounded-lg border border-border px-4 text-sm font-semibold">
                  {t("close")}
                </button>
                <Link href="/pricing" className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
                  {t("viewPro")}
                </Link>
              </>
            )}
          </div>
    </MotionDialog>
    <MotionDialog
      open={sourcesSaved}
      labelledBy="sources-saved-title"
      panelClassName="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-soft"
    >
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="sources-saved-title" className="mt-4 text-lg font-semibold">{t("savedTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t("savedBody")}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setSourcesSaved(false)}
              className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold"
            >
              {t("stay")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/app/listings")}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {t("goToListings")}
            </button>
          </div>
    </MotionDialog>
    </>
  );
}

function planLimit(plan: TenantPlan) {
  if (plan === "scale") {
    return 24;
  }
  if (plan === "growth") {
    return 10;
  }
  return STARTER_SOURCE_LIMIT;
}

function planLabel(plan: TenantPlan) {
  if (plan === "growth") {
    return "Pro";
  }
  if (plan === "scale") {
    return "Enterprise";
  }
  return "Free";
}

function parseKeywords(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}

const knownCountries = new Set([
  "austria",
  "belgium",
  "canada",
  "china",
  "czech republic",
  "denmark",
  "finland",
  "france",
  "germany",
  "india",
  "indonesia",
  "ireland",
  "italy",
  "japan",
  "luxembourg",
  "malaysia",
  "netherlands",
  "philippines",
  "poland",
  "portugal",
  "qatar",
  "saudi arabia",
  "singapore",
  "south korea",
  "spain",
  "sweden",
  "switzerland",
  "taiwan",
  "thailand",
  "uae",
  "united arab emirates",
  "united kingdom",
  "united states",
  "united states of america",
  "vietnam"
]);

const usStates = new Set([
  "california",
  "colorado",
  "florida",
  "georgia",
  "illinois",
  "massachusetts",
  "new york",
  "north carolina",
  "texas",
  "virginia",
  "washington"
]);

function parsePreferredLocation(locations: string[]) {
  const first = locations[0]?.trim() ?? "";
  let parts = first.split(",").map((part) => part.trim()).filter(Boolean);
  const legacyParts = locations.slice(0, 3).map((part) => part.trim()).filter(Boolean);

  if (
    parts.length === 1 &&
    legacyParts.length > 1 &&
    knownCountries.has(legacyParts[legacyParts.length - 1].toLowerCase())
  ) {
    parts = legacyParts;
  }

  if (parts.length >= 3) {
    return {
      city: parts[0],
      region: parts.slice(1, -1).join(", "),
      country: parts[parts.length - 1]
    };
  }

  if (parts.length === 2) {
    const [firstPart, secondPart] = parts;
    if (isUnitedStates(secondPart) && usStates.has(firstPart.toLowerCase())) {
      return { city: "", region: firstPart, country: secondPart };
    }
    return { city: firstPart, region: "", country: secondPart };
  }

  if (parts.length === 1 && knownCountries.has(parts[0].toLowerCase())) {
    return { city: "", region: "", country: parts[0] };
  }

  return { city: first === "Remote" ? "" : first, region: "", country: "" };
}

function isUnitedStates(value: string) {
  return ["united states", "united states of america", "usa", "us"].includes(value.toLowerCase());
}

function isSelectable(source: JobSourceChoice) {
  return source.availability_status === "available";
}

function availabilityLabel(
  status: JobSourceChoice["availability_status"],
  t: ReturnType<typeof useTranslations<"Sources">>
) {
  const labels: Record<JobSourceChoice["availability_status"], string> = {
    available: t("available"),
    requires_configuration: t("ownerSetup"),
    requires_api_config_or_available: t("ownerSetup"),
    restricted: t("restricted"),
    unavailable: t("unavailable")
  };
  return labels[status];
}

function availabilityClass(status: JobSourceChoice["availability_status"]) {
  if (status === "available") {
      return "bg-accent/10 text-accent";
  }
  if (status === "requires_api_config_or_available" || status === "requires_configuration") {
      return "bg-primary/10 text-primary";
  }
      return "bg-danger/10 text-danger";
}

function statusClass(type: "success" | "error" | "info") {
  if (type === "success") {
      return "border-accent/30 bg-accent/10 text-accent";
  }
  if (type === "error") {
      return "border-danger/30 bg-danger/10 text-danger";
  }
  return "border-border bg-background text-muted-foreground";
}

function sourceActionErrorMessage(error: unknown) {
  const detail = errorDetail(error);
  const normalized = detail.toLowerCase();

  if (
    normalized.includes("saved source") ||
    normalized.includes("source(s)") ||
    normalized.includes("delete an existing source")
  ) {
    return detail;
  }
  if (normalized.includes("authentication") || normalized.includes("session")) {
    return "Your session has expired. Sign in again, then retry saving your sources.";
  }
  if (normalized.includes("preferences")) {
    return "Complete your target titles, locations, and skills in Preferences before saving sources.";
  }
  if (
    normalized.includes("rewarded ad") ||
    normalized.includes("ad-supported scrape") ||
    normalized.includes("no-ad fallback")
  ) {
    return detail;
  }
  if (normalized.includes("not available for this search")) {
    return "One of the selected sources is no longer available. Find sources again and choose from the refreshed list.";
  }
  return customerSafeErrorMessage;
}
