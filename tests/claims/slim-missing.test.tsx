import React from "react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// The slim register holds approved claims only. Here it holds none at all, so every id any page looks up is missing.
// Each reader must then hide its line: no throw, and no raw claim id on the page.
vi.mock("../../lib/trust/claims-slim.generated.json", () => ({ default: { claims: [] }, claims: [] }));
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), connection: vi.fn() }));
vi.mock("../../lib/access", async original => ({
  ...await original<typeof import("../../lib/access")>(), getCurrentUser: vi.fn(async () => null),
}));
vi.mock("../../lib/auth/session", () => ({
  getAdultSession: async () => ({ status: "authenticated", user: { id: "adult" } }),
}));

const ROOT = process.cwd();
const RAW_ID = /CLM-\d/;

afterEach(() => vi.unstubAllEnvs());

/** Every runtime file that reads the slim register. The missing-claim cases below cover each one. */
const READERS = [
  "app/library/conversations/page.tsx",
  "app/guides/ChristmasPhone.tsx",
  "app/privacy/page.tsx",
  "components/MemberExample.tsx",
  "components/TrustNotes.tsx",
  "components/guides/FreshnessMark.tsx",
  "components/notices/RecheckReminder.tsx",
  "content/guides/scam-texts.ts",
  "lib/apple-iap/copy.ts",
  "lib/household/offline-copy.ts",
  "lib/plus-interest.ts",
  "lib/research/briefs.ts",
  "lib/research/library.ts",
  "lib/trust/claims.ts",
];

function runtimeReaders() {
  const found: string[] = [];
  for (const dir of ["app", "components", "lib", "content", "features", "contracts", "middleware.ts"]) {
    const files = statSync(join(ROOT, dir)).isDirectory()
      ? readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" }).map(f => join(dir, f))
      : [dir];
    for (const file of files) {
      if (!/\.(tsx?|jsx?|mjs)$/.test(file) || !statSync(join(ROOT, file)).isFile()) continue;
      if (/claims-slim\.generated\.json/.test(readFileSync(join(ROOT, file), "utf8"))) found.push(file);
    }
  }
  return found.sort();
}

describe("a claim missing from the slim register", () => {
  it("covers every runtime reader of the slim file", () => {
    expect(runtimeReaders()).toEqual([...READERS].sort());
  });

  it("every claim id a reader looks up is either approved or handled as missing", async () => {
    const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
    const registered = new Map<string, string>(register.claims.map((c: { id: string; status: string }) => [c.id, c.status]));
    const { slimClaims } = await import("../../scripts/generate-claims-slim.mjs");
    const slim = new Set(slimClaims(register).map((c: { id: string }) => c.id));
    for (const file of READERS) {
      for (const [id] of readFileSync(join(ROOT, file), "utf8").matchAll(/CLM-\d+(?:-\d+)*/g)) {
        // A real register id, not a typo that would hide a line forever.
        expect(registered.has(id), `${file}: ${id}`).toBe(true);
        // In the slim file exactly when approved. Anything else is missing, and READERS hides its line (tests below).
        expect(slim.has(id), `${file}: ${id}`).toBe(registered.get(id) === "approved");
      }
    }
  });

  it("hides the gated trust, privacy and member lines without throwing or showing an id", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    const { PrivacySummary, icoRegistration } = await import("../../components/TrustNotes");
    const { MemberExample } = await import("../../components/MemberExample");
    const { RecheckReminder } = await import("../../components/notices/RecheckReminder");
    const Privacy = (await import("../../app/privacy/page")).default;

    expect(PrivacySummary({ accounts: true, membership: true })).toBeNull();
    expect(icoRegistration("to be confirmed")).toBeNull();

    const member = render(<MemberExample />);
    expect(member).toContain("Fictional member example");
    expect(member).not.toContain("Membership cost and renewal");

    const reminder = render(<RecheckReminder title="A guide" path="/guides/a-guide" />);
    expect(reminder).not.toContain("shared calendar");
    // A saved file can sync to other devices, so no version of this line may say otherwise.
    expect(readFileSync("components/notices/RecheckReminderForm.tsx", "utf8")).not.toMatch(/sent anywhere\./);

    const privacy = render(await Privacy());
    expect(privacy).not.toMatch(/Privacy at a glance|receipt cookie stays|Plus interest requests/);

    for (const html of [member, reminder, privacy]) expect(html).not.toMatch(RAW_ID);
  });

  it("keeps the gated guides, Plus panel, freshness marks and offline lines closed", async () => {
    for (const key of ["KEEPWISE_CHRISTMAS_PHONE", "KEEPWISE_SCAM_TEXT_PAGES", "KEEPWISE_FRESHNESS_MARKS", "PLUS_IN_DEVELOPMENT"]) {
      vi.stubEnv(key, "1");
    }
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    const { christmasPhoneOpen } = await import("../../app/guides/ChristmasPhone");
    const { publishedScamTexts } = await import("../../content/guides/scam-texts");
    const { showFreshnessMarks } = await import("../../components/guides/FreshnessMark");
    const { showPlusPanel, withdrawalCopy } = await import("../../lib/plus-interest");
    const { applePaywallCopy, applePaywallGatedCopy } = await import("../../lib/apple-iap/copy");
    const { offlinePlanCopy } = await import("../../lib/household/offline-copy");

    expect(christmasPhoneOpen()).toBe(false);
    expect(publishedScamTexts()).toEqual([]);
    expect(await showFreshnessMarks()).toBe(false);
    expect(showPlusPanel()).toBe(false);
    expect(withdrawalCopy()).toBeNull();
    expect(offlinePlanCopy()).toEqual({});
    expect(applePaywallCopy()).toBeNull();
    expect(Object.values(applePaywallGatedCopy()).every(line => line === null)).toBe(true);
  });

  it("publishes no research study, brief or digest", async () => {
    const { getLibrarySources, getLibrarySourcesForChecks } = await import("../../lib/research/library");
    const { approvedBrief, approvedDigests } = await import("../../lib/research/briefs");
    const { TOPICS } = await import("../../lib/research/topics");
    expect(getLibrarySourcesForChecks().length).toBeGreaterThan(0);
    expect(getLibrarySources()).toEqual([]);
    for (const t of TOPICS) expect(approvedBrief(t.id)).toBeUndefined();
    expect(approvedDigests()).toEqual([]);
  });

  it("signs off nothing in the trust page gates", async () => {
    const { trustPageClaim, claimSignedOff, trustClaim } = await import("../../lib/trust/claims");
    expect(trustPageClaim("CLM-001", "any wording")).toBe(false);
    expect(claimSignedOff("CLM-001")).toBe(false);
    expect(trustClaim("any wording", "/about")).toBe(false);
  });
});
