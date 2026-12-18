// KW-APPCARDS: dark route. Default-OFF flag, never in production, noindex, not on the launch list, sitemap or robots,
// and new wording registered as pending-ben claims in CLM-1500 and up.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import register from "../../content/claims/register.json";
import { appCardsCopy } from "../../lib/appcards/copy";
import { appCardsEnabled } from "../../lib/appcards/flag";
import { isLaunchPath } from "../../lib/launch";

const ROOT = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

describe("app cards flag", () => {
  it("is off by default", () => {
    expect(appCardsEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(appCardsEnabled({ NODE_ENV: "test", APP_CARDS_PREVIEW: "0" })).toBe(false);
  });

  it("opens only on a local development or test server", () => {
    expect(appCardsEnabled({ NODE_ENV: "development", APP_CARDS_PREVIEW: "1" })).toBe(true);
    expect(appCardsEnabled({ NODE_ENV: "production", APP_CARDS_PREVIEW: "1" })).toBe(false);
    expect(appCardsEnabled({ APP_CARDS_PREVIEW: "1" })).toBe(false);
    expect(appCardsEnabled({ NODE_ENV: "development", APP_CARDS_PREVIEW: "1", KEEPWISE_RELEASE: "r0" })).toBe(false);
    expect(appCardsEnabled({ NODE_ENV: "development", APP_CARDS_PREVIEW: "1", KEEPWISE_PREVIEW: "1" })).toBe(false);
  });
});

describe("app cards route", () => {
  const page = read("app/library/app-cards/page.tsx");

  it("404s when the flag is off, then requires library access", () => {
    expect(page).toMatch(/if \(!appCardsEnabled\(\)\) notFound\(\);\s*await requireLibraryAccess\(\);/);
  });

  it("is noindex", () => {
    expect(page).toContain("robots: { index: false, follow: false }");
  });

  it("is not on the launch list, sitemap or robots", () => {
    expect(isLaunchPath("/library/app-cards")).toBe(false);
    expect(read("lib/launch.ts")).not.toContain("app-cards");
    expect(read("app/sitemap.ts")).not.toContain("app-cards");
    expect(read("app/robots.ts")).not.toContain("app-cards");
  });

  it("does not open the scam checker", () => {
    for (const file of ["app/library/app-cards/page.tsx", "app/library/app-cards/AppCardsView.tsx", "lib/appcards/flag.ts"]) {
      expect(read(file)).not.toMatch(/CHECKER_OPEN|request-check|\/library\/check/);
    }
  });
});

describe("app cards claims", () => {
  const ours = register.claims.filter((c) => /^CLM-(\d{4})$/.test(c.id) && Number(c.id.slice(4)) >= 1500 && Number(c.id.slice(4)) < 1600);

  it("registers each page line as a pending-ben claim in its own range", () => {
    const lines = [appCardsCopy.intro, appCardsCopy.checkInApp, appCardsCopy.sourceRead, appCardsCopy.sourceFetched,
      appCardsCopy.lastChecked, appCardsCopy.recheckDue, appCardsCopy.withdrawn];
    for (const line of lines) expect(ours.map((c) => c.wording), line).toContain(line);
    for (const c of ours) {
      expect(c.status).toBe("pending-ben");
      expect(c).not.toHaveProperty("approvedBy");
      expect(c.sources).toEqual(["lib/appcards/copy.ts"]);
    }
  });
});
