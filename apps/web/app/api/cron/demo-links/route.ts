import { NextRequest, NextResponse } from "next/server";

import { demoJobLinks } from "@/lib/demo-job-links";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const results = await Promise.all(
    Object.entries(demoJobLinks).map(async ([company, url]) => ({
      company,
      url,
      available: await isAvailable(url)
    }))
  );
  const unavailable = results.filter((result) => !result.available);

  if (unavailable.length > 0) {
    console.error("Demo careers links unavailable", unavailable);
  }

  return NextResponse.json({
    checked_at: new Date().toISOString(),
    checked: results.length,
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
