/**
 * The command scripts/reviewer-accounts.mjs (Q06 J01-16). What it writes is tested on the local stand-in database in
 * tests-db/reviewer-accounts.test.ts; here only the command line and the address rule. Made-up addresses only.
 */
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reviewerAddresses as scriptAddresses, madeUpRecord } from "../scripts/reviewer-accounts/set.mjs";
import { isReviewRecord, reviewerAddresses } from "../lib/auth/reviewer";

const ENV = { REVIEWER_NONE_EMAIL: "review-none4821@keepwise.uk", REVIEWER_EXPIRED_EMAIL: "review-expired4821@keepwise.uk",
  REVIEWER_ACTIVE_EMAIL: "review-active4821@keepwise.uk", REVIEWER_DELETION_EMAIL: "review-deletion4821@keepwise.uk" };
// A clean environment: no database settings, so nothing here can reach one.
const run = (args: string[], env: Record<string, string> = ENV) =>
  spawnSync(process.execPath, ["scripts/reviewer-accounts.mjs", ...args], { encoding: "utf8", env: { PATH: process.env.PATH ?? "", ...env } as unknown as NodeJS.ProcessEnv });
afterEach(() => { vi.unstubAllEnvs(); });

describe("the reviewer accounts command", () => {
  it("only says what it would do unless told --write", () => {
    const result = run([]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("none: review-none4821@keepwise.uk");
    expect(result.stdout).toContain("active: review-active4821@keepwise.uk");
    // Roll-92 Q03 J01-2: the account reviewers delete, so the others keep their states.
    expect(result.stdout).toContain("deletion: review-deletion4821@keepwise.uk");
    expect(result.stdout).toContain("Nothing changed");
  });
  it("takes no addresses on the command line and no other option", () => {
    for (const args of [["someone@example.test"], ["--write", "review-none4821@keepwise.uk"], ["--force"]]) {
      expect(run(args).status, args.join(" ")).toBe(2);
    }
  });
  it("refuses to start with no reviewer address, or none on keepwise.uk", () => {
    expect(run([], {}).status).toBe(2);
    expect(run(["--write"], { REVIEWER_NONE_EMAIL: "someone@example.test" }).status).toBe(2);
  });
  it("needs the database settings in the shell to write, and plain http only to this computer", () => {
    expect(run(["--write"]).stderr).toContain("SUPABASE_URL");
    const remote = run(["--write"], { ...ENV, SUPABASE_URL: "http://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "made-up" });
    expect([remote.status, remote.stderr.includes("https://")]).toEqual([2, true]);
  });
  it("refuses unless all four addresses are set, each different (roll-122 store Q02 J01-3)", () => {
    const one = run([], { REVIEWER_ACTIVE_EMAIL: ENV.REVIEWER_ACTIVE_EMAIL });
    expect([one.status, one.stdout.includes("none: NOT SET"), one.stderr.includes("All 4 reviewer addresses")]).toEqual([2, true, true]);
    expect(run(["--write"], { ...ENV, REVIEWER_DELETION_EMAIL: ENV.REVIEWER_ACTIVE_EMAIL }).status).toBe(2);
  });
});

describe("the script and the website agree", () => {
  it.each([
    ENV,
    { ...ENV, REVIEWER_ACTIVE_EMAIL: "Review-None4821@KeepWise.uk" },
    { REVIEWER_NONE_EMAIL: "someone@example.test", REVIEWER_ACTIVE_EMAIL: " review-active4821@keepwise.uk " },
    {},
  ])("on which addresses are reviewer accounts: %j", (env) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    expect(scriptAddresses(env)).toEqual(reviewerAddresses());
  });
  it("on what a made-up record looks like: Sandbox, own account only, never renewing, never Apple's number", () => {
    for (const slot of ["expired", "active"]) {
      const record = madeUpRecord(slot, "00000000-0000-4000-8000-000000000001", new Date("2026-12-28T12:00:00Z"));
      expect(record).toMatchObject({ environment: "Sandbox", own_only: true, auto_renew: false, notification: null, claimer: null });
      expect(isReviewRecord(record.original)).toBe(true);
      expect(record.transactions.every((t: { id: string; price_milli: null }) => isReviewRecord(t.id) && t.price_milli === null)).toBe(true);
    }
    expect(isReviewRecord("2000000123456789")).toBe(false);
  });
});
