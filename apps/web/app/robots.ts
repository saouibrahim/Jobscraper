import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/workspace/",
        "/applications",
        "/job-preferences",
        "/listings",
        "/profile",
        "/resumes",
        "/settings",
        "/api/"
      ]
    },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString()
  };
}
