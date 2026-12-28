import React from "react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Page, { metadata } from "../app/member-example/page";
import { PUBLIC_PAGES, sitemapPaths } from "../app/sitemap";
import { MemberExample } from "../components/MemberExample";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { isLaunchPath } from "../lib/launch";
import { planPrices } from "../lib/offer";
import { isFreeSitePath } from "../lib/release";
import { serve as middleware } from "../middleware";
import { registerClaims } from "./setup/pending-claims";
import { waitingUntouchedOrApproved } from "./helpers/switch-state";

const path = "/member-example";
afterEach(() => vi.unstubAllEnvs());

it("keeps the comparison outside release lists and returns 404 by default, in R0 and in R1", () => {
  expect(isFreeSitePath(path)).toBe(false);
  expect(isLaunchPath(path)).toBe(false);
  for (const key of ["KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY"]) vi.stubEnv(key, "");
  for (const release of ["", "r0", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(middleware(new NextRequest(new URL(path, "https://example.invalid"))).status).toBe(404);
  }
});

it("holds the page itself even when middleware is bypassed and forbids indexing", () => {
  expect(metadata.robots).toEqual({ index: false, follow: false });
  expect(() => Page()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
});

it("keeps the route out of search and unlinked from site code and content", () => {
  expect(PUBLIC_PAGES).not.toContain(path);
  expect(sitemapPaths()).not.toContain(path);
  const references = [];
  for (const root of ["app", "components", "lib", "features", "content"]) {
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (!/\.(tsx?|jsx?|mdx?|json)$/.test(file) || file === "claims/register.json" || file === "trust/claims-slim.generated.json" || !statSync(join(root, file)).isFile()) continue;
      if (readFileSync(join(root, file), "utf8").includes(path)) references.push(join(root, file));
    }
  }
  expect(references).toEqual([]);
});

it("pairs the free checklist task with a visibly fictional completed household agreement", () => {
  const html = renderToStaticMarkup(<MemberExample />);
  expect(html).toContain("<h2>Free task</h2>");
  expect(html).toContain("Agree where the phone stays overnight and how to stop at bedtime.");
  expect(html).toContain("<h2>Fictional member example</h2>");
  expect(html).toContain("Completed");
  expect(html).toContain("made-up Willow household");
  expect(html).toContain("kitchen shelf");
  expect(html).not.toMatch(/<(a|button|form|input)\b/);
  const pending = registerClaims().filter(c => c.surfaces.includes(path));
  expect(pending.length).toBeGreaterThan(0);
  // The page stays closed (approvedForRelease = false); its lines wait for Ben, or are approved by name and date.
  for (const claim of pending) {
    expect(waitingUntouchedOrApproved(claim as never), claim.id).toBe(true);
    expect(html).toContain(claim.wording);
  }
  expect(new Set(pending.map((c) => c.status)).size).toBe(1);
});

it.each([["", "CLM-063"], ["1", "CLM-062"]])("uses only approved price and renewal copy with PLUS_ON_SALE=%s", (plus, priceId) => {
  vi.stubEnv("PLUS_ON_SALE", plus);
  vi.stubEnv("PRICING_VARIANT", "two-tier");
  const html = renderToStaticMarkup(<MemberExample />);
  const terms = [priceId, "CLM-059", "CLM-066"].map(id => {
    const claim = claims.find(c => c.id === id);
    expect(claim?.status).toBe("approved");
    return claim!.wording;
  });
  expect(html).toContain(terms.join(" "));
  expect(terms[0]).toBe(planPrices());
  expect(html).toContain(`<p>${terms.join(" ")}</p>`);
});
