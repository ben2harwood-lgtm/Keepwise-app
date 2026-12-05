import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { rehearsalBoundary, syntheticFixture, renewalRehearsal } from "../scripts/local-stack/renewal-rehearsal.mjs";

const local = { NODE_ENV: "test", MEMBERSHIP_ACCESS_DAYS: "365", APP_URL: "http://localhost:3999" };

describe("synthetic renewal rehearsal boundaries (offline)", () => {
  it("accepts only its UUID fixture namespace", () => {
    expect(syntheticFixture("renewal-rehearsal-12345678-1234-4234-8234-123456789abc@example.test")).toContain("@example.test");
    for (const email of ["adult@example.test", "parent@example.com", "renewal-rehearsal-x@example.test",
      "renewal-rehearsal-12345678-1234-4234-8234-123456789abc@example.test.evil"]) {
      expect(() => syntheticFixture(email)).toThrow("fresh renewal-rehearsal");
    }
  });
  it("refuses production, hosted execution, preview unlocks, wrong periods and remote URLs", () => {
    expect(() => rehearsalBoundary(local)).not.toThrow();
    for (const delta of [{ NODE_ENV: "production" }, { NODE_ENV: "staging" }, { VERCEL_ENV: "preview" },
      { MEMBERSHIP_ACCESS_DAYS: "" }, { MEMBERSHIP_ACCESS_DAYS: "364" }, { LIBRARY_PREVIEW: "1" },
      { SUPABASE_URL: "https://service.example.test" }, { APP_URL: "http://localhost.evil" },
      { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1@remote.example.test" },
      { APP_URL: "http://user:pass@localhost:3999" }]) {
      expect(() => rehearsalBoundary({ ...local, ...delta })).toThrow();
    }
  });
  it("refuses the environment before creating any fixture", async () => {
    let touched = false;
    await expect(renewalRehearsal({ createAdult: () => { touched = true; } }, async () => true,
      { ...local, NODE_ENV: "production" })).rejects.toThrow("local development");
    expect(touched).toBe(false);
  });
  it("refuses an existing or foreign adult before checkout", async () => {
    for (const adult of [
      { email: "existing@example.test", hasPaidPurchase: false, isAdmin: false },
      { hasPaidPurchase: true, isAdmin: false }, { hasPaidPurchase: false, isAdmin: true },
    ]) {
      let touched = false;
      await expect(renewalRehearsal({
        createAdult: async (email: string) => ({ email, ...adult }),
        checkout: () => { touched = true; },
      }, async () => true, local)).rejects.toThrow("new synthetic adult");
      expect(touched).toBe(false);
    }
  });
  it("the CLI loads the shared production refusal before doing any work", () => {
    expect(() => execFileSync(process.execPath, ["scripts/local-stack/renewal-rehearsal.mjs", "--renew"], {
      env: { ...process.env, NODE_ENV: "production" }, stdio: "pipe",
    })).toThrow(/development only/);
  });
  it("requires an explicit renewal choice before loading database code", () => {
    expect(() => execFileSync(process.execPath, ["scripts/local-stack/renewal-rehearsal.mjs"], {
      env: { PATH: process.env.PATH, MEMBERSHIP_ACCESS_DAYS: "365", NODE_ENV: "development" }, stdio: "pipe",
    })).toThrow(/explicitly choose a synthetic renewal/);
  });
  it("Node can load the real checkout, event and access functions without a database", () => {
    const output = execFileSync(process.execPath, ["--input-type=module", "-e",
      'import { appFunctions } from "./scripts/local-stack/renewal-rehearsal.mjs"; const app = await appFunctions(); console.log([typeof app.prepareCheckout, typeof app.resolveAdultSession, typeof app.persistBillingEvent].join(","));'],
    { env: { PATH: process.env.PATH, NODE_ENV: "test" }, encoding: "utf8", stdio: "pipe" });
    expect(output.trim()).toBe("function,function,function");
  });
});
