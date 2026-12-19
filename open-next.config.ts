import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Launch pages read Supabase over https; no paid cache bindings are needed.
// Prerendered pages (generateStaticParams, e.g. /apps/* and /guides/*) are read from the Worker's own static
// assets. Without an incremental cache those pages return 404 on Cloudflare. Free: no KV or R2 binding.
export default {
  ...defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache, enableCacheInterception: true }),
  // Same as JobGuard: webpack build for the Worker; the normal Next build is unchanged.
  buildCommand: "npx next build --webpack",
};
