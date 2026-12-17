import type { MetadataRoute } from "next";
import { liveSearchOrigin } from "../lib/search";
import { sitemapPaths } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  const origin = liveSearchOrigin();
  if (!origin) return { rules: { userAgent: "*", disallow: "/" } };
  // Without the end anchor, allowing the homepage also allows every child.
  return {
    rules: { userAgent: "*", disallow: "/", allow: sitemapPaths().map(path => path + "$") },
    sitemap: origin + "/sitemap.xml",
  };
}
