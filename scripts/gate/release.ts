import { supportedRelease } from "../../lib/account-release.mjs";
import assert from "node:assert/strict";
import { sitemapPaths } from "../../app/sitemap";
import { isLaunchPath, LAUNCH_PATHS } from "../../lib/launch";
import { FREE_SITE_PATHS, isFreeSitePath } from "../../lib/release";
import { publicRoutes } from "./rendered-claims.mjs";

// Compare Next's compiled flags with the requested build before opening the browser.
export function releaseWalk(release: string | undefined, env: Record<string, string>, prerendered: object) {
  assert(supportedRelease(release), "Expected an explicit r0 or r1 build");
  assert.equal(env.KEEPWISE_RELEASE, release);
  for (const flag of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) assert.equal(env[flag], "", flag);
  assert(!isLaunchPath("/request-check"), "Request checker must stay closed");

  const free = release === "r0";
  const routes: string[] = publicRoutes(prerendered);
  const open = routes.filter(path => !free || isFreeSitePath(path));
  for (const path of [...FREE_SITE_PATHS, ...sitemapPaths(!free)]) assert(open.includes(path), "Missing " + path);
  for (const path of ["/pricing", "/checkout/system", "/sign-in"]) {
    assert(routes.includes(path), "Missing " + path);
    assert.equal(open.includes(path), !free, path);
  }

  const closed = new Set(["/family-pact", "/course", "/library/academy", "/library/playbooks/grooming",
    "/checkout/stay-current", "/api/events", "/admin"]);
  if (free) {
    for (const path of [...routes, ...LAUNCH_PATHS, "/auth/request"]) {
      if (!isFreeSitePath(path)) closed.add(path);
    }
  }
  return { open, closed: [...closed] };
}
