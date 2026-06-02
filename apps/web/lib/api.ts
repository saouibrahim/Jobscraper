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
  mode: "api" | "mock";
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

export const mockDashboardData: DashboardData = {
  sources: [
    {
      id: "src_greenhouse",
      name: "Greenhouse priority roles",
      sourceType: "ats",
      status: "healthy",
      enabled: true,
      lastRun: "9 min ago",
      listingCount: 418,
      successRate: 98
    },
    {
      id: "src_remoteok",
      name: "Remote engineering boards",
      sourceType: "job_board",
      status: "healthy",
      enabled: true,
      lastRun: "24 min ago",
      listingCount: 286,
      successRate: 94
    },
    {
      id: "src_seriesb",
      name: "Series B company watchlist",
      sourceType: "company_site",
      status: "degraded",
      enabled: true,
      lastRun: "1 hr ago",
      listingCount: 151,
      successRate: 82
    },
    {
      id: "src_public",
      name: "Public sector RSS feeds",
      sourceType: "rss",
      status: "paused",
      enabled: false,
      lastRun: "Yesterday",
      listingCount: 43,
      successRate: 76
    }
  ],
  listings: [
    {
      id: "job_001",
      title: "Senior Frontend Platform Engineer",
      company: "Northstar AI",
      location: "New York, NY",
      source: "Greenhouse",
      url: "https://example.com/jobs/senior-frontend-platform-engineer",
      description: "Own frontend platform systems, design-system architecture, and developer experience for B2B AI workflows.",
      salary: "$175k-$215k",
      postedAt: "Today",
      matchScore: 96,
      stage: "saved",
      remote: true,
      tags: ["React", "Design systems", "B2B SaaS"]
    },
    {
      id: "job_002",
      title: "Founding Product Engineer",
      company: "LedgerGrid",
      location: "Austin, TX",
      source: "Company site",
      url: "https://example.com/jobs/founding-product-engineer",
      description: "Build full-stack product features across fintech workflows, integrations, and early customer feedback loops.",
      salary: "$150k-$190k",
      postedAt: "Today",
      matchScore: 91,
      stage: "applied",
      remote: false,
      tags: ["Full stack", "Fintech", "Series A"]
    },
    {
      id: "job_003",
      title: "Revenue Systems Analyst",
      company: "Mercury Lane",
      location: "Remote US",
      source: "Lever",
      url: "https://example.com/jobs/revenue-systems-analyst",
      description: "Improve CRM reporting, revenue workflows, dashboards, and sales analytics automation.",
      salary: "$110k-$140k",
      postedAt: "Yesterday",
      matchScore: 88,
      stage: "interview",
      remote: true,
      tags: ["CRM", "RevOps", "SQL"]
    },
    {
      id: "job_004",
      title: "Staff Data Infrastructure Engineer",
      company: "CivicSignal",
      location: "Washington, DC",
      source: "RSS feed",
      url: "https://example.com/jobs/staff-data-infrastructure-engineer",
      description: "Lead Python data infrastructure, pipelines, and analytics systems for public-sector product teams.",
      salary: "$185k-$230k",
      postedAt: "2 days ago",
      matchScore: 84,
      stage: "saved",
      remote: true,
      tags: ["Python", "Pipelines", "Govtech"]
    },
    {
      id: "job_005",
      title: "Enterprise Customer Engineer",
      company: "Orbit CRM",
      location: "Chicago, IL",
      source: "Job board",
      url: "https://example.com/jobs/enterprise-customer-engineer",
      description: "Support enterprise customers with technical solution design, SaaS onboarding, and integrations.",
      salary: "$135k-$165k",
      postedAt: "3 days ago",
      matchScore: 81,
      stage: "offer",
      remote: false,
      tags: ["SaaS", "Solutions", "Enterprise"]
    }
  ],
  applications: [
    {
      id: "app_001",
      jobId: "job_001",
      role: "Senior Frontend Platform Engineer",
      company: "Northstar AI",
      stage: "saved",
      owner: "Ibrahim",
      updatedAt: "12 min ago",
      nextStep: "Tailor resume",
      value: "$195k"
    },
    {
      id: "app_002",
      jobId: "job_002",
      role: "Founding Product Engineer",
      company: "LedgerGrid",
      stage: "applied",
      owner: "Ibrahim",
      updatedAt: "Today",
      nextStep: "Follow up Friday",
      value: "$170k"
    },
    {
      id: "app_003",
      jobId: "job_003",
      role: "Revenue Systems Analyst",
      company: "Mercury Lane",
      stage: "interview",
      owner: "Ibrahim",
      updatedAt: "Yesterday",
      nextStep: "Panel prep",
      value: "$125k"
    },
    {
      id: "app_004",
      jobId: "job_005",
      role: "Enterprise Customer Engineer",
      company: "Orbit CRM",
      stage: "offer",
      owner: "Ibrahim",
      updatedAt: "2 days ago",
      nextStep: "Review comp",
      value: "$155k"
    }
  ],
  analytics: {
    activeListings: 898,
    newMatches: 74,
    appliedThisWeek: 12,
    responseRate: 34,
    pipelineValue: "$645k",
    activeSources: 12,
    trend: [
      { label: "Mon", listings: 88, applications: 3 },
      { label: "Tue", listings: 132, applications: 5 },
      { label: "Wed", listings: 119, applications: 4 },
      { label: "Thu", listings: 164, applications: 7 },
      { label: "Fri", listings: 147, applications: 6 }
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
      data: mockDashboardData,
      mode: "mock",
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
        owner: "Demo owner",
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
