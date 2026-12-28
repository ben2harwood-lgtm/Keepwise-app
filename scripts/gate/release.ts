import { supportedRelease } from "../../lib/account-release.mjs";
import assert from "node:assert/strict";
import { sitemapPaths } from "../../app/sitemap";
import { isLaunchPath, LAUNCH_PATHS } from "../../lib/launch";
import { FREE_SITE_PATHS, isFreeSitePath, isSalesPath } from "../../lib/release";
import { publicRoutes } from "./rendered-claims.mjs";

// Compare Next's compiled flags with the requested build before opening the browser.
export function releaseWalk(release: string | undefined, env: Record<string, string>, prerendered: object) {
  assert(supportedRelease(release), "Expected an explicit r0, r0m or r1 build");
  assert.equal(env.KEEPWISE_RELEASE, release);
  for (const flag of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) assert.equal(env[flag], "", flag);
  assert(!isLaunchPath("/request-check"), "Request checker must stay closed");

  const free = release === "r0";
  // Members, no checkout: everything but the routes that can start or change a payment.
  const membersOnly = release === "r0m";
  const served = (path: string) => free ? isFreeSitePath(path) : !(membersOnly && isSalesPath(path));
  const routes: string[] = publicRoutes(prerendered);
  const open = routes.filter(served);
  for (const path of [...FREE_SITE_PATHS, ...sitemapPaths(!free)]) assert(open.includes(path), "Missing " + path);
  for (const path of ["/pricing", "/checkout/system", "/sign-in"]) {
    assert(routes.includes(path), "Missing " + path);
    assert.equal(open.includes(path), served(path), path);
  }

  const closed = new Set(["/family-pact", "/library/playbooks/grooming", "/checkout/stay-current", "/api/events", "/admin"]);
  // The course and the academy close until their own launch switch opens them (lib/launch.ts, lib/academy/open.mjs), and always on r0.
  for (const path of ["/course", "/library/academy"]) if (free || !isLaunchPath(path)) closed.add(path);
  if (free) {
    for (const path of [...routes, ...LAUNCH_PATHS, "/auth/request"]) {
      if (!isFreeSitePath(path)) closed.add(path);
    }
  }
  if (membersOnly) {
    for (const path of [...routes, ...LAUNCH_PATHS, "/api/billing/checkout", "/api/billing/webhook", "/api/billing/gift",
      "/api/account/membership", "/api/account/refund"]) {
      if (isSalesPath(path)) closed.add(path);
    }
  }
  return { open, closed: [...closed] };
}
