import { NextRequest, NextResponse } from "next/server";

import { fetchLiveDemoJobs } from "@/lib/live-demo-jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const searches = await Promise.all(
    [
      ["Product Engineer", "France"],
      ["Product Engineer", "United States"],
      ["Data Analyst", "United Kingdom"],
      ["UX Designer", "Germany"]
    ].map(([role, country]) => fetchLiveDemoJobs(role, country, 4))
  );
  const jobs = Array.from(
    new Map(searches.flatMap((search) => search.jobs).map((job) => [job.applyUrl, job])).values()
  );
  const results = await Promise.all(
    jobs.map(async (job) => ({
      company: job.company,
      title: job.title,
      url: job.applyUrl,
      available: await isAvailable(job.applyUrl)
    }))
  );
  const unavailable = results.filter((result) => !result.available);

  if (unavailable.length > 0) {
    console.error("Demo careers links unavailable", unavailable);
  }

  return NextResponse.json({
    checked_at: new Date().toISOString(),
    checked: results.length,
    feeds_available: Math.max(...searches.map((search) => search.feedsAvailable), 0),
    unavailable
  });
}

async function isAvailable(url: string) {
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000)
    });
    if (response.status === 403 || response.status === 405) {
      response = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-0" },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(8_000)
      });
    }
    return response.ok;
  } catch {
    return false;
  }
}
