import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

type GrantPayload = {
  session_id?: string;
  outcome?: "rewarded" | "no_fill";
};

export async function POST(request: Request) {
  const secret = process.env.REWARDED_AD_SERVER_SECRET?.trim();
  const apiUrl = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL)?.replace(/\/+$/, "");
  if (!secret || !apiUrl) {
    return NextResponse.json(
      { detail: "Rewarded ad verification is not configured." },
      { status: 503 }
    );
  }

  const { getToken, userId } = await auth();
  if (!userId) {
    return NextResponse.json({ detail: "Authentication is required." }, { status: 401 });
  }
  const token = await getToken();
  if (!token) {
    return NextResponse.json({ detail: "Authentication token is unavailable." }, { status: 401 });
  }

  const body = (await request.json()) as GrantPayload;
  if (!body.session_id || !["rewarded", "no_fill"].includes(body.outcome ?? "")) {
    return NextResponse.json({ detail: "Invalid rewarded ad completion." }, { status: 422 });
  }

  const response = await fetch(`${apiUrl}/v1/ads/rewarded/grant`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "x-jobscraper-ad-secret": secret
    },
    body: JSON.stringify(body),
    cache: "no-store"
  });
  const payload = await response.json().catch(() => ({
    detail: "Rewarded ad verification failed."
  }));
  return NextResponse.json(payload, { status: response.status });
}
