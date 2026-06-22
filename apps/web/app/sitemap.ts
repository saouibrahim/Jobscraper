import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const routes = [
    "",
    "/pricing",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/cookies",
    "/legal-notice",
    "/refund-policy"
  ];
  return routes.map((route, index) => ({
    url: new URL(route || "/", base).toString(),
    lastModified: new Date(),
    changeFrequency: index === 0 ? "daily" : "monthly",
    priority: index === 0 ? 1 : route === "/pricing" ? 0.9 : 0.6
  }));
}
