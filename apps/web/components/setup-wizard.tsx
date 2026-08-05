"use client";

import { Check, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { BrandMark } from "@/components/brand-mark";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { refreshWorkspaceSession } from "@/components/workspace-session";
import { startJobSearch, updateProfileSetup, uploadAndAnalyzeResume } from "@/lib/client-api";
import { errorDetail, reportSupportEvent } from "@/lib/support";

const steps = ["essentials", "cv", "scrape"] as const;
type Step = (typeof steps)[number];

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
 * First-run setup, rendered full-bleed at `/workspace/welcome` without the sidebar or
 * topbar: a brand-new account has nothing to navigate to, so a nav rail of
 * empty pages would only compete with the one thing worth doing here.
 *
 * Setup is marked complete when step 1 saves a target title — see
 * `resolveSetupCompletion` in components/workspace-session.tsx. That is
 * deliberate: an account that abandons at the CV step has still told us what to
 * search for, so dragging it back through the wizard would be punishment for
 * skipping an optional step.
 */
export function SetupWizard() {
  const t = useTranslations("Setup");
  const router = useRouter();
  const [step, setStep] = useState<Step>("essentials");

  const index = steps.indexOf(step);

  function advance() {
    const next = steps[index + 1];
    if (next) {
      setStep(next);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground sm:py-16">
      <div className="mx-auto w-full max-w-xl">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <div className="mt-8">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-sm font-medium tracking-tight">{t(stepTitleKey(step))}</p>
            <p className="text-[13px] text-muted-foreground">
              {t("stepLabel", { current: index + 1, total: steps.length })}
            </p>
          </div>
          <Progress
            className="mt-2.5"
            value={index + 1}
            max={steps.length}
            label={t("stepLabel", { current: index + 1, total: steps.length })}
          />
        </div>

        {step === "essentials" ? <EssentialsStep onDone={advance} /> : null}
        {step === "cv" ? <CvStep onDone={advance} /> : null}
        {step === "scrape" ? <ScrapeStep router={router} /> : null}
      </div>
    </main>
  );
}

function stepTitleKey(step: Step) {
  if (step === "cv") {
    return "stepCv";
  }
  if (step === "scrape") {
    return "stepScrape";
  }
  return "stepEssentials";
}

function EssentialsStep({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Setup");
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
      // re-resolved before any navigation or SetupGate bounces us back here.
      await refreshWorkspaceSession();
      onDone();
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
    <>
      <h1 className="mt-7 text-center text-3xl font-medium tracking-tighter sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mx-auto mt-3 max-w-lg text-center text-sm leading-relaxed text-muted-foreground">
        {t("intro")}
      </p>

      <Card className="mt-7 p-6 sm:p-7">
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
            {isSaving ? t("saving") : t("next")}
          </Button>
        </form>
      </Card>

      <p className="mt-4 text-center text-[13px] text-muted-foreground">{t("refine")}</p>
    </>
  );
}

/**
 * Skippable on purpose. A CV is what powers fit scoring, but blocking a first
 * run on a file the user may not have to hand is how you lose them at step two.
 *
 * The consent tick is here rather than on the preferences step because this is
 * the only step that processes the document: a CV routinely reveals health,
 * nationality or union membership, which GDPR Art. 9 treats as special
 * category. Skipping the step means no such data is processed and no consent is
 * needed — which is the main reason the step stays optional.
 *
 * The wording is plain-language and needs a lawyer's sign-off before launch;
 * see docs/legal/compliance-review.md.
 */
function CvStep({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Setup");
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [consented, setConsented] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function upload() {
    if (!file) {
      inputRef.current?.click();
      return;
    }
    if (!consented) {
      setMessage(t("cvNeedConsent"));
      return;
    }

    setIsUploading(true);
    setMessage(null);
    try {
      await uploadAndAnalyzeResume({ label: file.name, file, is_default: true });
      onDone();
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "First-run CV upload failed",
        message: errorDetail(error),
        severity: "medium"
      });
      setMessage(t("cvError"));
      setIsUploading(false);
    }
  }

  return (
    <>
      <h1 className="mt-7 text-center text-3xl font-medium tracking-tighter sm:text-4xl">
        {t("cvTitle")}
      </h1>
      <p className="mx-auto mt-3 max-w-lg text-center text-sm leading-relaxed text-muted-foreground">
        {t("cvBody")}
      </p>

      <Card className="mt-7 p-6 sm:p-7">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx"
          className="sr-only"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setMessage(null);
          }}
        />

        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={() => inputRef.current?.click()}
        >
          {file ? <Check aria-hidden="true" /> : <Upload aria-hidden="true" />}
          {file ? t("cvSelected", { name: file.name }) : t("cvChoose")}
        </Button>
        <p className="mt-2 text-center text-[13px] text-muted-foreground">{t("cvFormats")}</p>

        <label
          htmlFor="setup-cv-consent"
          className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-3.5 text-[13px] leading-relaxed transition-colors hover:bg-muted/60 has-[:focus-visible]:bg-muted/60"
        >
          <Checkbox
            id="setup-cv-consent"
            checked={consented}
            onCheckedChange={(next) => setConsented(next === true)}
            className="mt-0.5"
          />
          <span className="min-w-0">{t("cvConsent")}</span>
        </label>

        {message ? (
          <Alert variant="danger" className="mt-5">
            {message}
          </Alert>
        ) : null}

        <Button
          type="button"
          size="lg"
          className="mt-6 w-full"
          onClick={() => void upload()}
          disabled={isUploading}
        >
          {isUploading ? t("cvUploading") : t("next")}
        </Button>
        <Button type="button" variant="ghost" className="mt-2 w-full" onClick={onDone}>
          {t("skip")}
        </Button>
      </Card>
    </>
  );
}

/**
 * The payoff step. It lands on `/workspace/listings` rather than `/workspace`, because the
 * point of a first run is to see results, not a dashboard summarising results
 * you have not seen yet.
 */
function ScrapeStep({ router }: { router: ReturnType<typeof useRouter> }) {
  const t = useTranslations("Setup");
  const [isRunning, setIsRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setIsRunning(true);
    setMessage(null);
    try {
      await startJobSearch({});
      router.replace("/workspace/listings");
    } catch (error) {
      void reportSupportEvent({
        type: "error",
        title: "First-run job search could not be started",
        message: errorDetail(error),
        severity: "high"
      });
      setMessage(t("scrapeError"));
      setIsRunning(false);
    }
  }

  return (
    <>
      <h1 className="mt-7 text-center text-3xl font-medium tracking-tighter sm:text-4xl">
        {t("scrapeTitle")}
      </h1>
      <p className="mx-auto mt-3 max-w-lg text-center text-sm leading-relaxed text-muted-foreground">
        {t("scrapeBody")}
      </p>

      <Card className="mt-7 p-6 sm:p-7">
        {message ? (
          <Alert variant="danger" className="mb-5">
            {message}
          </Alert>
        ) : null}

        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={() => void run()}
          disabled={isRunning}
        >
          {isRunning ? t("scrapeRunning") : t("scrapeStart")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => router.replace("/workspace")}
        >
          {t("scrapeSkip")}
        </Button>
      </Card>
    </>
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
