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
  applications: ApplicationCard[];
  analytics: DashboardAnalytics;
};

export type DashboardResult = {
  data: DashboardData;
  mode: "api" | "error";
  apiUrl?: string;
  error?: string;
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

export const emptyDashboardData: DashboardData = {
  sources: [],
  listings: [],
  applications: [],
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

const serverApiUrl = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL)?.replace(/\/+$/, "");
const publicApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

async function apiGet<T>(path: string): Promise<T> {
  if (!serverApiUrl) {
    throw new Error("API_URL or NEXT_PUBLIC_API_URL is not configured");
  }

  const response = await fetch(`${serverApiUrl}${path}`, {
    headers: {
      Accept: "application/json"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`API request failed with ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as T;
}

export async function getDashboardData(): Promise<DashboardResult> {
  try {
    const [sources, jobs, kanban, analytics] = await Promise.all([
      apiGet<ApiSource[]>("/v1/sources"),
      apiGet<ApiJob[]>("/v1/jobs"),
      apiGet<ApiKanban>("/v1/applications/kanban"),
      apiGet<ApiAnalytics>("/v1/analytics/overview")
    ]);

    return {
      data: composeDashboardData(sources, jobs, kanban, analytics),
      mode: "api",
      apiUrl: publicApiUrl ?? serverApiUrl
    };
  } catch (error) {
    return {
      data: emptyDashboardData,
      mode: "error",
      apiUrl: publicApiUrl ?? serverApiUrl,
      error: error instanceof Error ? error.message : "Unable to reach API"
    };
  }
}

export function composeDashboardData(
  sources: ApiSource[],
  jobs: ApiJob[],
  kanban: ApiKanban,
  analytics: ApiAnalytics
): DashboardData {
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const stageByJobId = new Map<string, ApplicationStage>();
  const applications = kanban.columns.flatMap((column) =>
    column.applications.map((application) => {
      const job = jobsById.get(application.job_id);
      const mappedStage = mapApplicationStage(application.stage);
      stageByJobId.set(application.job_id, mappedStage);
      return {
        id: application.id,
        jobId: application.job_id,
        role: job?.title ?? "Tracked opportunity",
        company: job?.company ?? "Unknown company",
        stage: mappedStage,
        owner: "You",
        updatedAt: relativeDate(application.updated_at),
        nextStep: nextStepForStage(application.stage),
        value: formatSalary(job)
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
      lastRun: source.last_run_at ? relativeDate(source.last_run_at) : "Never",
      listingCount: source.total_jobs_discovered,
      successRate: source.is_active ? 96 : 0
    })),
    listings: jobs.map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      source: job.source_id ? sourceNames.get(job.source_id) ?? "Source" : "Manual",
      url: job.url,
      description: job.description,
      salary: formatSalary(job),
      postedAt: relativeDate(job.posted_at ?? job.discovered_at),
      matchScore: Math.round((job.ai_score ?? 0.82) * 100),
      stage: stageByJobId.get(job.id) ?? "new",
      remote: job.remote,
      tags: job.tags
    })),
    applications,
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

function formatSalary(job?: Pick<ApiJob, "salary_min" | "salary_max" | "currency">): string {
  if (!job || (!job.salary_min && !job.salary_max)) {
    return "TBD";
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

function relativeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(0, Math.round(diffMs / 60_000));
  if (diffMinutes < 1) {
    return "Now";
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} min ago`;
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} hr ago`;
  }
  const diffDays = Math.round(diffHours / 24);
  return diffDays === 1 ? "Yesterday" : `${diffDays} days ago`;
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
