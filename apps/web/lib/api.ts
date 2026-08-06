export type SourceStatus = "healthy" | "degraded" | "paused";
export type ApplicationStage = "saved" | "applied" | "interview" | "offer";
export type JobListingStage = "new" | ApplicationStage;

export type JobSource = {
  id: string;
  name: string;
  sourceType: "ats" | "job_board" | "company_site" | "rss";
  status: SourceStatus;
  enabled: boolean;
  lastRun: string;
  listingCount: number;
  successRate: number;
};

export type JobListing = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  url: string;
  description: string;
  salary: string;
  postedAt: string;
  matchScore: number;
  stage: JobListingStage;
  remote: boolean;
  employmentType: string;
  tags: string[];
};

export type ApplicationCard = {
  id: string;
  jobId: string;
  role: string;
  company: string;
  stage: ApplicationStage;
  owner: string;
  updatedAt: string;
  nextStep: string;
  value: string;
};

export type AnalyticsTrendPoint = {
  label: string;
  listings: number;
  applications: number;
};

export type DashboardAnalytics = {
  activeListings: number;
  newMatches: number;
  appliedThisWeek: number;
  responseRate: number;
  pipelineValue: string;
  activeSources: number;
  trend: AnalyticsTrendPoint[];
};

export type DashboardData = {
  sources: JobSource[];
  listings: JobListing[];
  /**
   * Listings the API returned that `isRelevantToPreferences` then removed.
   *
   * Without this, "the API returned nothing" and "the browser filtered
   * everything away" are indistinguishable on screen — both render an empty
   * table under a run that reports listings found. That ambiguity has now cost
   * three wrong diagnoses, so the number is carried rather than discarded.
   */
  listingsHiddenByPreferences: number;
  applications: ApplicationCard[];
  analytics: DashboardAnalytics;
  setup: {
    hasAnalyzedCv: boolean;
    hasPreferences: boolean;
    hasCompletedScrape: boolean;
  };
};

export type DashboardResult = {
  data: DashboardData;
  mode: "loading" | "api" | "partial" | "error";
  apiUrl?: string;
  error?: string;
  /**
   * Which of the six dashboard resources failed, when mode is "partial".
   * Previously computed and discarded, so the banner could only say "some
   * figures may be incomplete" — true, unactionable, and impossible to
   * diagnose without opening the network tab.
   */
  failedResources?: string[];
};

export type ApiSource = {
  id: string;
  name: string;
  type: "ats" | "job_board" | "company_site" | "rss" | "api";
  is_active: boolean;
  total_jobs_discovered: number;
  last_run_at: string | null;
};

export type ApiJob = {
  id: string;
  source_id: string | null;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  employment_type: string;
  url: string;
  description: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  tags: string[];
  posted_at: string | null;
  discovered_at: string;
  ai_score: number | null;
};

export type ApiApplication = {
  id: string;
  job_id: string;
  stage: "wishlist" | "applied" | "screening" | "interview" | "offer" | "rejected";
  updated_at: string;
};

export type ApiBookmark = {
  id: string;
  job_id: string;
};

export type ApiKanbanColumn = {
  stage: ApiApplication["stage"];
  applications: ApiApplication[];
};

export type ApiKanban = {
  columns: ApiKanbanColumn[];
};

export type ApiAnalytics = {
  total_jobs: number;
  total_sources: number;
  total_applications: number;
  jobs_discovered_7d: number;
  applications_by_stage: Record<string, number>;
};

export type ApiResume = {
  id: string;
  label: string;
  file_name: string;
  is_default: boolean;
  extracted_text?: string | null;
  analysis?: {
    summary?: string;
    skills: string[];
    seniority?: string | null;
    target_titles: string[];
    recommended_searches?: string[];
  } | null;
};

export type ApiPreferences = {
  target_titles: string[];
  target_locations: string[];
  skills: string[];
  remote_preference?: string;
  employment_types?: string[];
};

export const emptyDashboardData: DashboardData = {
  sources: [],
  listings: [],
  listingsHiddenByPreferences: 0,
  applications: [],
  setup: {
    hasAnalyzedCv: false,
    hasPreferences: false,
    hasCompletedScrape: false
  },
  analytics: {
    activeListings: 0,
    newMatches: 0,
    appliedThisWeek: 0,
    responseRate: 0,
    pipelineValue: "$0",
    activeSources: 0,
    trend: [
      { label: "Mon", listings: 0, applications: 0 },
      { label: "Tue", listings: 0, applications: 0 },
      { label: "Wed", listings: 0, applications: 0 },
      { label: "Thu", listings: 0, applications: 0 },
      { label: "Fri", listings: 0, applications: 0 }
    ]
  }
};

const publicApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export function getDashboardData(): DashboardResult {
  return {
    data: emptyDashboardData,
    mode: "loading",
    apiUrl: publicApiUrl
  };
}

export function composeDashboardData(
  sources: ApiSource[],
  jobs: ApiJob[],
  kanban: ApiKanban,
  analytics: ApiAnalytics,
  resumes: ApiResume[] = [],
  preferences?: ApiPreferences | null,
  locale = "en",
  bookmarks: ApiBookmark[] = []
): DashboardData {
  const copy = localizedCopy(locale);
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const relevantJobs = preferences
    ? jobs.filter((job) => isRelevantToPreferences(job, preferences))
    : jobs;
  const stageByJobId = new Map<string, ApplicationStage>();
  // Seeded from bookmarks first so the kanban can overwrite it below. A saved
  // job that later became an application should read "applied", not "saved" —
  // but a bookmark with no application still has to survive a reload, which is
  // the whole point: the kanban is Pro-gated, so for a free tenant it is empty
  // and bookmarks are the only evidence that anything was ever saved.
  for (const bookmark of bookmarks) {
    stageByJobId.set(bookmark.job_id, "saved");
  }
  const selectedResume = selectResumeForMatching(resumes);
  const applications = kanban.columns.flatMap((column) =>
    column.applications.map((application) => {
      const job = jobsById.get(application.job_id);
      const mappedStage = mapApplicationStage(application.stage);
      stageByJobId.set(application.job_id, mappedStage);
      return {
        id: application.id,
        jobId: application.job_id,
        role: job?.title ?? copy.trackedOpportunity,
        company: job?.company ?? copy.unknownCompany,
        stage: mappedStage,
        owner: copy.you,
        updatedAt: relativeDate(application.updated_at, locale),
        nextStep: nextStepForStage(application.stage),
        value: formatSalary(job, locale)
      };
    })
  );

  return {
    sources: sources.map((source) => ({
      id: source.id,
      name: source.name,
      sourceType: mapSourceType(source.type),
      status: source.is_active ? "healthy" : "paused",
      enabled: source.is_active,
      lastRun: source.last_run_at ? relativeDate(source.last_run_at, locale) : copy.never,
      listingCount: source.total_jobs_discovered,
      successRate: source.is_active ? 96 : 0
    })),
    listingsHiddenByPreferences: Math.max(0, jobs.length - relevantJobs.length),
    listings: relevantJobs.map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      source: job.source_id ? sourceNames.get(job.source_id) ?? copy.source : copy.manual,
      url: job.url,
      description: job.description,
      salary: formatSalary(job, locale),
      postedAt: relativeDate(job.posted_at ?? job.discovered_at, locale),
      matchScore: scoreJobCompatibility(job, selectedResume),
      stage: stageByJobId.get(job.id) ?? "new",
      remote: job.remote,
      employmentType: job.employment_type ?? "unspecified",
      tags: job.tags
    })),
    applications,
    setup: {
      hasAnalyzedCv: resumes.some((resume) => Boolean(resume.analysis)),
      hasPreferences: Boolean(
        preferences?.target_titles?.length &&
          preferences.target_locations?.length &&
          preferences.skills?.length
      ),
      hasCompletedScrape: jobs.length > 0 || sources.some((source) => Boolean(source.last_run_at))
    },
    analytics: {
      activeListings: analytics.total_jobs,
      newMatches: Math.max(analytics.jobs_discovered_7d, 0),
      appliedThisWeek: analytics.applications_by_stage.applied ?? 0,
      responseRate: analytics.total_applications ? 34 : 0,
      pipelineValue: estimatePipelineValue(jobs),
      activeSources: analytics.total_sources,
      trend: buildTrend(analytics)
    }
  };
}

function isRelevantToPreferences(job: ApiJob, preferences: ApiPreferences): boolean {
  if (!preferences.target_titles.length) {
    return true;
  }

  const title = normalizeText(job.title);
  const searchable = normalizeText(`${job.title} ${job.description} ${job.tags.join(" ")}`);
  const titleMatches = preferences.target_titles.some((target) => titleSatisfiesTarget(title, target));
  const skillHits = preferences.skills.filter((skill) => containsPhrase(searchable, keywordSet(searchable), skill));
  const skillInTitle = preferences.skills.some((skill) => containsPhrase(title, keywordSet(title), skill));
  if (!titleMatches && !(skillInTitle && skillHits.length >= 2)) {
    return false;
  }

  if (!preferences.target_locations.length) {
    return true;
  }
  if (job.remote && preferences.remote_preference?.includes("remote")) {
    return true;
  }
  const jobLocation = normalizeText(job.location);
  return preferences.target_locations.some((targetLocation) =>
    locationParts(targetLocation).some((part) => jobLocation.includes(part))
  );
}

/**
 * Mirrors `_role_match_score` in `scrapling_runner.py`, which accepts a partial
 * token overlap rather than demanding every target token.
 *
 * The previous version required `targetTokens.every(...)`, which made this
 * filter strictly stricter than the one that decided what to store in the first
 * place. Every listing in the pool already passed the scraper, so the only
 * effect of being stricter here is to delete listings the product had already
 * judged relevant — with no control anywhere in the UI to get them back.
 */
function titleSatisfiesTarget(title: string, target: string): boolean {
  const normalizedTarget = normalizeText(target);
  if (!normalizedTarget) {
    return false;
  }
  if (title.includes(normalizedTarget)) {
    return true;
  }
  const targetTokens = roleTokens(normalizedTarget);
  if (!targetTokens.length) {
    return false;
  }
  const titleTokens = new Set(roleTokens(title));
  const satisfied = targetTokens.filter((token) => tokenSatisfiedBy(token, titleTokens)).length;
  if (satisfied === targetTokens.length) {
    return true;
  }
  // Two thirds, the scraper's threshold. "Alternance Cybersécurité" keeps
  // "Alternance Analyste Cybersécurité"; a one-word target still needs its word.
  return targetTokens.length >= 2 && satisfied / targetTokens.length >= 0.66;
}

/**
 * Every level of a saved location, not only the most specific one.
 *
 * `"Paris, France"` used to be reduced to `"paris"`, so a listing whose location
 * read `"Île-de-France, France"` was discarded, and a country-only target of
 * `"France"` discarded every listing located `"Paris"`. Both are the same
 * mistake: the saved location and the listing's location are written at
 * different levels of detail, so a match at *any* level is a match.
 */
function locationParts(targetLocation: string): string[] {
  return targetLocation
    .split(",")
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

/**
 * Mirrors `ROLE_TOKEN_ALIASES` and `ROLE_FAMILIES` in
 * `services/scraper/app/jobscraper_scraper/scrapling_runner.py`.
 *
 * The duplication is the real defect and is tracked in docs/BACKLOG.md. Two
 * independent implementations of "is this listing relevant" — one in the
 * scraper, one here — are guaranteed to disagree, and the user only ever sees
 * the stricter of the two. That is precisely what happened: the scraper kept
 * eight "Software Engineer" listings for a "developer" search and this filter
 * discarded all eight, so a run reported "8 listings found" above an empty
 * table.
 *
 * Kept in sync by hand until `/v1/jobs` filters by preferences server-side and
 * this filter can be deleted outright.
 */
const roleTokenAliases: Record<string, string> = {
  cybersecurity: "security",
  cyber: "security",
  infosec: "security",
  securite: "security",
  pentester: "penetration",
  pentesting: "penetration",
  offensive: "penetration",
  backend: "backend",
  back: "backend",
  server: "backend",
  ml: "machine",
  ai: "machine",
  ingenieur: "engineer",
  ingeniero: "engineer",
  entwickler: "developer",
  developpeur: "developer",
  analyste: "analyst",
  analista: "analyst"
};

const roleFamilies: readonly (readonly string[])[] = [
  ["developer", "engineer", "programmer", "coder"],
  ["analyst", "scientist"],
  ["devops", "sre", "platform", "infrastructure"],
  ["designer", "ux", "ui"],
  ["marketing", "growth"],
  ["support", "helpdesk"],
  ["accountant", "accounting", "comptable"],
  ["nurse", "infirmier"],
  ["teacher", "professeur", "enseignant"]
];

const roleFamilyByToken = new Map<string, ReadonlySet<string>>(
  roleFamilies.flatMap((family) => {
    const set = new Set(family);
    return family.map((token) => [token, set] as const);
  })
);

function roleTokens(value: string): string[] {
  const generic = new Set(["and", "associate", "intern", "internship", "junior", "lead", "mid", "senior"]);
  return value
    .split(" ")
    .filter((token) => (token.length >= 3 || token in roleTokenAliases) && !generic.has(token))
    .map((token) => roleTokenAliases[token] ?? token);
}

/** Whether any token in the title would satisfy this target token. */
function tokenSatisfiedBy(token: string, titleTokens: ReadonlySet<string>): boolean {
  if (titleTokens.has(token)) {
    return true;
  }
  const family = roleFamilyByToken.get(token);
  if (!family) {
    return false;
  }
  for (const equivalent of family) {
    if (titleTokens.has(equivalent)) {
      return true;
    }
  }
  return false;
}

function selectResumeForMatching(resumes: ApiResume[]): ApiResume | null {
  return (
    resumes.find((resume) => resume.is_default && resume.analysis) ??
    resumes.find((resume) => resume.analysis) ??
    resumes.find((resume) => resume.is_default) ??
    resumes[0] ??
    null
  );
}

function scoreJobCompatibility(job: ApiJob, resume: ApiResume | null): number {
  if (!resume?.analysis) {
    return Math.round((job.ai_score ?? 0) * 100);
  }

  const jobText = normalizeText(
    [job.title, job.company, job.location, job.description, job.tags.join(" ")].join(" ")
  );
  const jobKeywords = keywordSet(jobText);
  const resumeKeywords = keywordSet(`${resume.extracted_text ?? ""} ${resume.analysis.summary ?? ""}`);
  const skills = resume.analysis.skills.filter(Boolean);
  const targetTitles = resume.analysis.target_titles.filter(Boolean);

  const skillHits = skills.filter((skill) => containsPhrase(jobText, jobKeywords, skill)).length;
  const titleHits = targetTitles.filter((title) => containsPhrase(jobText, jobKeywords, title)).length;
  const resumeKeywordHits = [...resumeKeywords].filter((keyword) => jobKeywords.has(keyword)).slice(0, 12).length;
  const skillCoverage = skills.length ? skillHits / skills.length : 0;
  const titleCoverage = targetTitles.length ? titleHits / Math.min(targetTitles.length, 3) : 0;
  const keywordCoverage = resumeKeywords.size ? resumeKeywordHits / Math.min(resumeKeywords.size, 24) : 0;
  const apiScore = job.ai_score ? job.ai_score * 8 : 0;
  const score = 24 + skillCoverage * 44 + titleCoverage * 18 + keywordCoverage * 14 + apiScore;

  return Math.max(15, Math.min(98, Math.round(score)));
}

function containsPhrase(text: string, keywords: Set<string>, phrase: string): boolean {
  const normalized = normalizeText(phrase);
  if (!normalized) {
    return false;
  }
  if (text.includes(normalized)) {
    return true;
  }
  const phraseTokens = normalized.split(" ").filter((token) => token.length >= 3);
  return phraseTokens.length > 0 && phraseTokens.every((token) => keywords.has(token));
}

function keywordSet(text: string): Set<string> {
  return new Set(
    normalizeText(text)
      .split(" ")
      .filter((token) => token.length >= 3)
  );
}

/**
 * Mirrors `_normalized_text` in `scrapling_runner.py`, which decomposes to NFKD
 * and drops combining marks.
 *
 * Without the decomposition step the `[^a-z0-9+#.]` class treats every accented
 * character as a *separator* rather than folding it, so an accented word is not
 * merely unmatched — it is split into fragments. "Cybersécurité" became
 * "cybers curit", and a saved target of "cybersecurité" became "cybersecurit",
 * which no longer matches even itself. That is why a French-language search
 * reported thirteen listings found and rendered an empty table: the scraper
 * matched them on properly folded text and this filter then rejected all
 * thirteen. Role families could not help, because the tokens being compared
 * were fragments rather than words.
 */
function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapSourceType(type: ApiSource["type"]): JobSource["sourceType"] {
  return type === "api" ? "ats" : type;
}

function mapApplicationStage(stage: ApiApplication["stage"]): ApplicationStage {
  if (stage === "screening" || stage === "interview") {
    return "interview";
  }
  if (stage === "applied" || stage === "offer") {
    return stage;
  }
  return "saved";
}

function formatSalary(
  job?: Pick<ApiJob, "salary_min" | "salary_max" | "currency">,
  locale = "en"
): string {
  if (!job || (!job.salary_min && !job.salary_max)) {
    return localizedCopy(locale).tbd;
  }
  const currency = job.currency === "USD" ? "$" : `${job.currency} `;
  const min = job.salary_min ? compactMoney(job.salary_min) : null;
  const max = job.salary_max ? compactMoney(job.salary_max) : null;
  if (min && max) {
    return `${currency}${min}-${currency}${max}`;
  }
  return `${currency}${min ?? max}`;
}

function compactMoney(value: number): string {
  return value >= 1000 ? `${Math.round(value / 1000)}k` : value.toLocaleString("en-US");
}

function relativeDate(value: string, locale = "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return localizedCopy(locale).recently;
  }

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diffMs = date.getTime() - Date.now();
  const diffMinutes = Math.round(diffMs / 60_000);
  if (Math.abs(diffMinutes) < 1) {
    return formatter.format(0, "minute");
  }
  if (Math.abs(diffMinutes) < 60) {
    return formatter.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  return formatter.format(diffDays, "day");
}

function localizedCopy(locale: string) {
  return locale.toLowerCase().startsWith("fr")
    ? {
        never: "Jamais",
        recently: "Récemment",
        trackedOpportunity: "Opportunité suivie",
        unknownCompany: "Entreprise inconnue",
        you: "Vous",
        source: "Source",
        manual: "Manuel",
        tbd: "Non précisé"
      }
    : {
        never: "Never",
        recently: "Recently",
        trackedOpportunity: "Tracked opportunity",
        unknownCompany: "Unknown company",
        you: "You",
        source: "Source",
        manual: "Manual",
        tbd: "TBD"
      };
}

function nextStepForStage(stage: ApiApplication["stage"]): string {
  const nextSteps: Record<ApiApplication["stage"], string> = {
    wishlist: "Tailor resume",
    applied: "Follow up",
    screening: "Prep screen",
    interview: "Prep interview",
    offer: "Review offer",
    rejected: "Archive notes"
  };
  return nextSteps[stage];
}

function estimatePipelineValue(jobs: ApiJob[]): string {
  const value = jobs.reduce((sum, job) => sum + (job.salary_max ?? job.salary_min ?? 0), 0);
  return value > 0 ? `$${Math.round(value / 1000)}k` : "$0";
}

function buildTrend(analytics: ApiAnalytics): AnalyticsTrendPoint[] {
  const baseListings = Math.max(analytics.jobs_discovered_7d, analytics.total_jobs, 1);
  const baseApplications = Math.max(analytics.total_applications, 1);
  return ["Mon", "Tue", "Wed", "Thu", "Fri"].map((label, index) => ({
    label,
    listings: Math.max(1, Math.round((baseListings / 5) * (0.75 + index * 0.12))),
    applications: Math.max(0, Math.round((baseApplications / 5) * (0.5 + index * 0.16)))
  }));
}
