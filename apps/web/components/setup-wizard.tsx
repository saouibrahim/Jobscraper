"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { BrandMark } from "@/components/brand-mark";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { refreshWorkspaceSession } from "@/components/workspace-session";
import { updateProfileSetup } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";

/**
 * France-first, deliberately. `permanent`/`fixed_term`/`apprenticeship`/
 * `internship` are the API's names for CDI, CDD, alternance and stage, and the
 * French labels lead because those are the words the market actually uses.
 * The full eleven-option list stays on the Preferences page; a first run should
 * not open with a taxonomy.
 */
const contractOptions = [
  ["any", "contractAny"],
  ["permanent", "contractPermanent"],
  ["fixed_term", "contractFixedTerm"],
  ["apprenticeship", "contractApprenticeship"],
  ["internship", "contractInternship"]
] as const;

/** Comma-separated free text into the string[] the API expects. */
function toList(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * First-run setup. Rendered full-bleed at `/app/welcome`, without the sidebar
 * or topbar: a brand-new account has nothing to navigate to, so a nav rail of
 * empty pages would only compete with the one thing worth doing here.
 *
 * Saving a target title is what marks setup complete — see
 * `resolveSetupCompletion` in components/workspace-session.tsx.
 */
export function SetupWizard() {
  const t = useTranslations("Setup");
  const router = useRouter();

  const [titles, setTitles] = useState("");
  const [locations, setLocations] = useState("");
  const [skills, setSkills] = useState("");
  const [contracts, setContracts] = useState<string[]>(["any"]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function toggleContract(value: string, checked: boolean) {
    setContracts((current) =>
      checked ? [...current, value] : current.filter((entry) => entry !== value)
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetTitles = toList(titles);

    if (targetTitles.length === 0) {
      setMessage(t("missingTitles"));
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      await updateProfileSetup({
        profile: {},
        preferences: {
          target_titles: targetTitles,
          target_locations: toList(locations),
          skills: toList(skills),
          employment_types: contracts.length > 0 ? contracts : ["any"]
        }
      });
      // The gate reads completion from the shared session, so it has to be
      // re-resolved before navigating or SetupGate bounces us straight back.
      await refreshWorkspaceSession();
      router.replace("/app/listings");
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "First-run preferences could not be saved",
        message: errorDetail(error),
        severity: "high"
      });
      setMessage(t("genericError"));
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground sm:py-16">
      <div className="mx-auto w-full max-w-xl">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <h1 className="mt-8 text-center text-3xl font-medium tracking-tighter sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-center text-sm leading-relaxed text-muted-foreground">
          {t("intro")}
        </p>

        <Card className="mt-8 p-6 sm:p-7">
          <form onSubmit={submit} noValidate>
            <div className="grid gap-5">
              <Field
                id="setup-titles"
                label={t("titlesLabel")}
                hint={t("titlesHint")}
                value={titles}
                onChange={setTitles}
                required
                autoFocus
              />
              <Field
                id="setup-locations"
                label={t("locationsLabel")}
                hint={t("locationsHint")}
                value={locations}
                onChange={setLocations}
              />
              <Field
                id="setup-skills"
                label={t("skillsLabel")}
                hint={t("skillsHint")}
                value={skills}
                onChange={setSkills}
              />

              <fieldset className="min-w-0">
                <legend className="text-sm font-medium tracking-tight">{t("contractLabel")}</legend>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {t("contractHint")}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {contractOptions.map(([value, labelKey]) => (
                    <ContractChip
                      key={value}
                      id={`setup-contract-${value}`}
                      label={t(labelKey)}
                      checked={contracts.includes(value)}
                      onCheckedChange={(checked) => toggleContract(value, checked)}
                    />
                  ))}
                </div>
              </fieldset>
            </div>

            {message ? (
              <Alert variant="danger" className="mt-5">
                {message}
              </Alert>
            ) : null}

            <Button type="submit" size="lg" className="mt-6 w-full" disabled={isSaving}>
              {isSaving ? t("saving") : t("submit")}
            </Button>
          </form>
        </Card>

        <p className="mt-4 text-center text-[13px] text-muted-foreground">{t("refine")}</p>
      </div>
    </main>
  );
}

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  required = false,
  autoFocus = false
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  autoFocus?: boolean;
}) {
  const hintId = `${id}-hint`;

  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-describedby={hintId}
        // Single-purpose first-run screen: the first field is the only thing to
        // do here, so taking focus does not steal it from anything.
        autoFocus={autoFocus}
        className="mt-1.5"
      />
      <p id={hintId} className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

/** A checkbox wearing a chip, so the contract row reads as a set of choices. */
function ContractChip({
  id,
  label,
  checked,
  onCheckedChange
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className={[
        "flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[13.5px] font-medium tracking-tight transition-colors",
        checked
          ? "border-accent-border bg-accent text-accent-foreground"
          : "border-border bg-card text-muted-foreground hover:bg-muted"
      ].join(" ")}
    >
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onCheckedChange(next === true)} />
      {label}
    </label>
  );
}
