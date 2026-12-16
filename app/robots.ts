import type { MetadataRoute } from "next";

/** Search is held across releases. Do not advertise a host or sitemap. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
