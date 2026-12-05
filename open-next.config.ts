import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Launch pages read Supabase over https; no paid cache bindings are needed.
export default {
  ...defineCloudflareConfig({}),
  // Same as JobGuard: webpack build for the Worker; the normal Next build is unchanged.
  buildCommand: "npx next build --webpack",
};
