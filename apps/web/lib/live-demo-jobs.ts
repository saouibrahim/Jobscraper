import "server-only";

export type LiveDemoJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  applyUrl: string;
  relevanceScore: number;
  posted: string;
  salary: string;
  tags: string[];
};

type NormalizedJob = Omit<LiveDemoJob, "relevanceScore"> & {
  searchableText: string;
};

const feeds = [
  {
    id: "mercury-greenhouse",
    url: "https://boards-api.greenhouse.io/v1/boards/mercury/jobs?content=true",
    parse: parseGreenhouse
  },
  {
    id: "360learning-lever",
    url: "https://api.lever.co/v0/postings/360learning?mode=json",
    parse: parseLever
  },
  {
    id: "ashby-public-board",
    url: "https://api.ashbyhq.com/posting-api/job-board/Ashby?includeCompensation=true",
    parse: parseAshby
  },
  {
    id: "smartrecruiters-public-board",
    url: "https://api.smartrecruiters.com/v1/companies/smartrecruiters/postings?limit=100",
    parse: parseSmartRecruiters
  }
] as const;

const roleTerms: Record<string, string[]> = {
  "Product Engineer": ["product engineer", "software engineer", "full stack", "frontend", "backend", "developer"],
  "Data Analyst": ["data analyst", "analytics", "business intelligence", "bi engineer", "data engineer"],
  "Marketing Manager": ["marketing manager", "growth marketing", "product marketing", "demand generation", "marketing"],
  "UX Designer": ["ux designer", "product designer", "design systems", "user experience", "research designer"]
};

const countryTerms: Record<string, string[]> = {
  France: ["france", "paris", "lyon", "bordeaux", "nantes", "toulouse", "lille"],
  "United States": [
    "united states",
    "usa",
    "new york",
    "san francisco",
    "california",
    "seattle",
    "texas",
    "boston",
    "chicago",
    "remote us",
    "remote - us"
  ],
  "United Kingdom": ["united kingdom", "uk", "london", "manchester", "cambridge", "oxford"],
  Germany: ["germany", "berlin", "munich", "hamburg", "frankfurt"]
};

export async function fetchLiveDemoJobs(role: string, country: string, limit = 2) {
  const settled = await Promise.allSettled(
    feeds.map(async (feed) => {
      const response = await fetch(feed.url, {
        headers: { Accept: "application/json", "User-Agent": "JobScraper-Demo/1.0" },
        next: { revalidate: 3_600 },
        signal: AbortSignal.timeout(8_000)
      });
      if (!response.ok) {
        throw new Error(`${feed.id} returned ${response.status}`);
      }
      return feed.parse(await response.json());
    })
  );

  const jobs = settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const scored = jobs
    .map((job) => ({
      job,
      relevanceScore: calculateRelevance(job, role, country),
      countryMatch: matchesLocationTerms(job, countryTerms[country] ?? [country.toLowerCase()]),
      roleMatch: matchesRoleTerms(job, roleTerms[role] ?? [role.toLowerCase()])
    }))
    .filter((item) => isSafePublicJobUrl(item.job.applyUrl))
    .sort((left, right) => right.relevanceScore - left.relevanceScore);

  const exact = scored.filter((item) => item.countryMatch && item.roleMatch);
  const sameRole = scored.filter((item) => item.roleMatch);
  const sameCountry = scored.filter((item) => item.countryMatch);
  const selected = (
    exact.length > 0
      ? exact
      : sameRole.length > 0
        ? sameRole
        : sameCountry.length > 0
          ? sameCountry
          : scored
  ).slice(0, limit);
  return {
    jobs: selected.map(({ job, relevanceScore }) => toPublicJob(job, relevanceScore)),
    exactMatch: exact.length > 0,
    feedsAvailable: settled.filter((result) => result.status === "fulfilled").length,
    checkedAt: new Date().toISOString()
  };
}

function matchesRoleTerms(job: NormalizedJob, terms: string[]) {
  const text = [job.title, ...job.tags].join(" ").toLowerCase();
  return terms.some((term) => text.includes(term));
}

function matchesLocationTerms(job: NormalizedJob, terms: string[]) {
  const location = job.location.toLowerCase();
  return terms.some((term) => {
    if (term === "uk" || term === "usa") {
      return new RegExp(`\\b${term}\\b`, "i").test(location);
    }
    return location.includes(term);
  });
}

function toPublicJob(job: NormalizedJob, relevanceScore: number): LiveDemoJob {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    source: job.source,
    applyUrl: job.applyUrl,
    relevanceScore,
    posted: job.posted,
    salary: job.salary,
    tags: job.tags
  };
}

export function isSafePublicJobUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      [
        "job-boards.greenhouse.io",
        "boards.greenhouse.io",
        "jobs.lever.co",
        "jobs.ashbyhq.com",
        "jobs.smartrecruiters.com"
      ].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}

function calculateRelevance(job: NormalizedJob, role: string, country: string) {
  const text = job.searchableText.toLowerCase();
  const title = job.title.toLowerCase();
  const roleMatches = (roleTerms[role] ?? [role.toLowerCase()]).filter((term) => text.includes(term));
  const countryMatches = (countryTerms[country] ?? [country.toLowerCase()]).filter((term) => text.includes(term));
  const titleScore = roleMatches.some((term) => title.includes(term)) ? 45 : roleMatches.length > 0 ? 30 : 8;
  const locationScore = countryMatches.length > 0 ? 30 : 5;
  const freshnessScore = job.posted === "Recently published" ? 10 : 15;
  return Math.min(96, titleScore + locationScore + freshnessScore + Math.min(job.tags.length * 2, 6));
}

function parseGreenhouse(payload: unknown): NormalizedJob[] {
  const jobs = isRecord(payload) && Array.isArray(payload.jobs) ? payload.jobs : [];
  return jobs.flatMap((value) => {
    if (!isRecord(value) || typeof value.absolute_url !== "string" || typeof value.title !== "string") {
      return [];
    }
    const location = isRecord(value.location) && typeof value.location.name === "string" ? value.location.name : "Location not published";
    const departments = Array.isArray(value.departments)
      ? value.departments.flatMap((item) => (isRecord(item) && typeof item.name === "string" ? [item.name] : []))
      : [];
    return [
      normalize({
        id: `greenhouse-${String(value.id ?? value.absolute_url)}`,
        title: value.title,
        company: "Mercury",
        location,
        source: "Greenhouse",
        applyUrl: value.absolute_url,
        posted: formatDate(value.updated_at),
        salary: "Salary shown on listing when published",
        tags: departments.slice(0, 3),
        description: typeof value.content === "string" ? value.content : ""
      })
    ];
  });
}

function parseLever(payload: unknown): NormalizedJob[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  return payload.flatMap((value) => {
    if (!isRecord(value) || typeof value.hostedUrl !== "string" || typeof value.text !== "string") {
      return [];
    }
    const categories = isRecord(value.categories) ? value.categories : {};
    const tags = [categories.team, categories.department, categories.commitment].filter(
      (item): item is string => typeof item === "string"
    );
    return [
      normalize({
        id: `lever-${String(value.id ?? value.hostedUrl)}`,
        title: value.text,
        company: "360Learning",
        location: typeof categories.location === "string" ? categories.location : "Location not published",
        source: "Lever",
        applyUrl: value.hostedUrl,
        posted: formatDate(value.createdAt),
        salary: formatLeverSalary(value.salaryRange),
        tags: tags.slice(0, 3),
        description: typeof value.descriptionPlain === "string" ? value.descriptionPlain : ""
      })
    ];
  });
}

function parseAshby(payload: unknown): NormalizedJob[] {
  const jobs = isRecord(payload) && Array.isArray(payload.jobs) ? payload.jobs : [];
  return jobs.flatMap((value) => {
    if (
      !isRecord(value) ||
      value.isListed === false ||
      typeof value.jobUrl !== "string" ||
      typeof value.title !== "string"
    ) {
      return [];
    }
    const tags = [value.department, value.team, value.employmentType].filter(
      (item): item is string => typeof item === "string"
    );
    const compensation = isRecord(value.compensation)
      ? value.compensation.scrapeableCompensationSalarySummary
      : undefined;
    return [
      normalize({
        id: `ashby-${String(value.id ?? value.jobUrl)}`,
        title: value.title,
        company: "Ashby",
        location: typeof value.location === "string" ? value.location : "Location not published",
        source: "Ashby",
        applyUrl: value.jobUrl,
        posted: formatDate(value.publishedAt),
        salary: typeof compensation === "string" ? compensation : "Salary shown on listing when published",
        tags: tags.slice(0, 3),
        description: typeof value.descriptionPlain === "string" ? value.descriptionPlain : ""
      })
    ];
  });
}

function parseSmartRecruiters(payload: unknown): NormalizedJob[] {
  const jobs = isRecord(payload) && Array.isArray(payload.content) ? payload.content : [];
  return jobs.flatMap((value) => {
    if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") {
      return [];
    }
    const company = isRecord(value.company) && typeof value.company.name === "string"
      ? value.company.name
      : "SmartRecruiters";
    const locationObject = isRecord(value.location) ? value.location : {};
    const location = [locationObject.city, locationObject.region, locationObject.country]
      .filter((item): item is string => typeof item === "string")
      .join(", ");
    const tags = [value.department, value.typeOfEmployment].filter(
      (item): item is string => typeof item === "string"
    );
    const slug = value.name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
    return [
      normalize({
        id: `smartrecruiters-${value.id}`,
        title: value.name,
        company,
        location: location || "Location not published",
        source: "SmartRecruiters",
        applyUrl: `https://jobs.smartrecruiters.com/SmartRecruiters/${value.id}-${slug}`,
        posted: formatDate(value.releasedDate),
        salary: "Salary shown on listing when published",
        tags: tags.slice(0, 3),
        description: ""
      })
    ];
  });
}

function normalize(job: Omit<NormalizedJob, "searchableText"> & { description: string }): NormalizedJob {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    source: job.source,
    applyUrl: job.applyUrl,
    posted: job.posted,
    salary: job.salary,
    tags: job.tags,
    searchableText: stripHtml(
      [job.title, job.company, job.location, job.description, ...job.tags].join(" ")
    )
  };
}

function formatDate(value: unknown) {
  const numeric = typeof value === "number" ? value : Number.NaN;
  const date = typeof value === "string"
    ? new Date(value)
    : Number.isFinite(numeric)
      ? new Date(numeric)
      : null;
  if (!date || Number.isNaN(date.getTime())) {
    return "Recently published";
  }
  return `Updated ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date)}`;
}

function formatLeverSalary(value: unknown) {
  if (!isRecord(value)) {
    return "Salary shown on listing when published";
  }
  const min = typeof value.min === "number" ? value.min : null;
  const max = typeof value.max === "number" ? value.max : null;
  const currency = typeof value.currency === "string" ? value.currency : "";
  if (min === null || max === null) {
    return "Salary shown on listing when published";
  }
  return `${currency} ${Math.round(min).toLocaleString()}-${Math.round(max).toLocaleString()}`.trim();
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
