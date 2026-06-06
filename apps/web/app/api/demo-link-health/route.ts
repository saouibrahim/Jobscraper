import { NextRequest, NextResponse } from "next/server";

import { demoJobLinks } from "@/lib/demo-job-links";

export async function GET(request: NextRequest) {
  const company = request.nextUrl.searchParams.get("company") ?? "";
  const url = demoJobLinks[company];
  if (!url) {
    return NextResponse.json({ available: false }, { status: 404 });
  }

  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      next: { revalidate: 86_400 }
    });
    if (response.status === 403 || response.status === 405) {
      response = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-0" },
        redirect: "follow",
        next: { revalidate: 86_400 }
      });
    }
    return NextResponse.json({ available: response.ok, url });
  } catch {
    return NextResponse.json({ available: false, url });
  }
}
