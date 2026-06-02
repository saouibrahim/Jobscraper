import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher(["/app(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    return NextResponse.next();
  }

  if (isProtectedRoute(req)) {
    try {
      const session = await auth();
      if (!session.userId) {
        return session.redirectToSignIn({ returnBackUrl: req.url });
      }
    } catch {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("auth_error", "1");
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/app/:path*"]
};
