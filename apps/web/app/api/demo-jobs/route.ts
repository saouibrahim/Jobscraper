import { NextRequest, NextResponse } from "next/server";

import { fetchLiveDemoJobs } from "@/lib/live-demo-jobs";

const allowedRoles = new Set(["Product Engineer", "Data Analyst", "Marketing Manager", "UX Designer"]);
const allowedCountries = new Set(["France", "United States", "United Kingdom", "Germany"]);

export async function GET(request: NextRequest) {
  const role = request.nextUrl.searchParams.get("role") ?? "Product Engineer";
  const country = request.nextUrl.searchParams.get("country") ?? "France";
  if (!allowedRoles.has(role) || !allowedCountries.has(country)) {
    return NextResponse.json({ detail: "Unsupported demo filter." }, { status: 400 });
  }

  const result = await fetchLiveDemoJobs(role, country);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" }
  });
}
