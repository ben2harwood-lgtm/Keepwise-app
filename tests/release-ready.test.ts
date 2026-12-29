import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forTheRealSite, launchChecked, leftOn, plainEnv, settingsCode } from "../scripts/release-ready.mjs";
import ready from "../scripts/gate/vitest.ready";
import { dashboardApprovals } from "../lib/household/approval.mjs";
import { missingSettings } from "./gate/launch-settings";

const saved = (text: string) => { const note = join(mkdtempSync(join(tmpdir(), "kw-ready-")), "note.json"); writeFileSync(note, text); return note; };
const at = (note: string, commit = "abc", changes = "") => ({ note, commit: () => commit, changes: () => changes, settings: () => "s" });
const pass = (over: object = {}) => saved(JSON.stringify({ commit: "abc", release: "r1", settings: "s", at: new Date().toISOString(), ...over }));

describe("a build for keepwise.uk needs every launch check to have passed", () => {
  it("takes only the exact commit and release that passed, with nothing changed since", () => {
    const note = pass();
    expect(launchChecked("r1", at(note))).toBe(true);
    expect(launchChecked("r1", at(note, "abd"))).toBe(false);
    expect(launchChecked("r1", at(note, "abc", " M lib/holding.ts"))).toBe(false);
    expect(launchChecked("r0", at(note))).toBe(false);
    expect(launchChecked("r1", at(note, "abc", "?? app/new/page.tsx"))).toBe(false);
    expect(launchChecked("r1", at("/nowhere/note.json"))).toBe(false);
    // Other settings, an old pass, or one dated ahead.
    for (const over of [{ settings: "t" }, { settings: undefined }, { at: undefined }, { at: new Date(Date.now() - 90_000_000).toISOString() }, { at: new Date(Date.now() + 90_000_000).toISOString() }]) {
      expect(launchChecked("r1", at(pass(over))), JSON.stringify(over)).toBe(false);
    }
    for (const text of ["", "{}", "null", '{"release":"r1"}']) expect(launchChecked("r1", at(saved(text))), text).toBe(false);
    expect(launchChecked("r1", { note, commit: () => { throw new Error("no git"); }, changes: () => "" })).toBe(false);
  });

  it("tells builds with different settings apart, but not by the setting that opens the site", () => {
    const base = { KEEPWISE_RELEASE: "r1", NEXT_PUBLIC_ICO_NUMBER: "Z1" };
    expect(settingsCode({ ...base, KEEPWISE_HOLDING: "off", HOME: "/x" } as never)).toBe(settingsCode({ NEXT_PUBLIC_ICO_NUMBER: "Z1", KEEPWISE_RELEASE: "r1" } as never));
    for (const extra of [{ NEXT_PUBLIC_CODE_WORD_SHARE: "1" }, { NEXT_PUBLIC_ICO_NUMBER: "" }, { APP_URL: "https://keepwise.uk" }, { PLUS_ON_SALE: "1" }]) {
      expect(settingsCode({ ...base, ...extra } as never), JSON.stringify(extra)).not.toBe(settingsCode(base as never));
    }
  });

  it("needs a new pass when the support address or the deletion settings change, and never holds the secret itself (roll-106 Q11 J01-4)", () => {
    const env = { SUPPORT_EMAIL: "hello@keepwise.uk", RETENTION_ERASE: "1", RETENTION_TIMER_SECRET: "a" };
    const code = (change: object) => settingsCode({ ...env, ...change } as never);
    expect(code({ RETENTION_TIMER_SECRET: "b" })).toBe(code({}));
    for (const change of [{ SUPPORT_EMAIL: "x@y.example" }, { SUPPORT_EMAIL: "" }, { RETENTION_ERASE: "" }, { RETENTION_ERASE: "0" }, { RETENTION_TIMER_SECRET: "" }]) expect(code(change)).not.toBe(code({}));
  });
  it("keeps the real settings away from the tests, which set their own", () => {
    expect(plainEnv({ PATH: "/bin", RETENTION_ERASE: "1", RETENTION_TIMER_SECRET: "x", SUPPORT_EMAIL: "a@b.example", SUPABASE_URL: "x", RESEND_API_KEY: "x", STRIPE_SECRET_KEY: "x",
      APPLE_KEY: "x", APP_URL: "https://keepwise.uk", KEEPWISE_RELEASE: "r1", NEXT_PUBLIC_APP_URL: "x", PLUS_ON_SALE: "1",
      NOTICES_JOB_SECRET: "x", ERASURE_RECEIPT_SECRET: "x", BILLING_MODE: "live", PLAN_KEPT_SECRET: "x" } as never)).toEqual({ PATH: "/bin" });
  });
  it("knows the real address however it is written", () => {
    for (const address of ["https://keepwise.uk", "https://KEEPWISE.UK/", "https://www.keepwise.uk", "https://keepwise.uk.:443"]) {
      expect(forTheRealSite({ APP_URL: address } as never), address).toBe(true);
      expect(forTheRealSite({ NEXT_PUBLIC_APP_URL: address } as never), address).toBe(true);
    }
    for (const address of ["", undefined, "keepwise", "https://notkeepwise.uk", "https://keepwise.uk.example", "http://localhost:3000"]) expect(forTheRealSite({ APP_URL: address } as never), String(address)).toBe(false);
  });

  it("refuses the full launch while Apple's review setting is on", () => {
    expect(leftOn({ KEEPWISE_REVIEW_PURCHASE: "1" } as never)).toEqual(["KEEPWISE_REVIEW_PURCHASE"]);
    expect([leftOn({} as never), leftOn({ KEEPWISE_REVIEW_PURCHASE: "" } as never)]).toEqual([[], []]);
  });

  it("stops a live build that hasn't passed", () => {
    const run = (extra: object) => spawnSync(process.execPath, ["--input-type=module", "-e",
      'import c from "./next.config.mjs"; try { await c("phase-production-build"); console.log("BUILT"); } catch (e) { console.log(e.message); }'],
    { encoding: "utf8", env: { ...process.env, KEEPWISE_RELEASE: "r1", APP_URL: "", NEXT_PUBLIC_APP_URL: "", KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "", ...extra } }).stdout;
    // This copy can only have passed if someone ran the checks here on this very commit.
    if (!launchChecked("r1")) for (const name of ["APP_URL", "NEXT_PUBLIC_APP_URL"]) expect(run({ [name]: "https://keepwise.uk" })).toContain("hasn't passed every launch check");
    expect(execFileSync("git", ["check-ignore", ".release-ready.json"], { encoding: "utf8" }).trim()).toBe(".release-ready.json");
  });
});

describe("the settings the full launch needs (Astra H09)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const long = (mark: string) => mark.repeat(40);
  const FULL: Record<string, string> = {
    APP_URL: "https://keepwise.uk", NEXT_PUBLIC_APP_URL: "https://keepwise.uk", KEEPWISE_RELEASE: "r1", KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "", KEEPWISE_APPLE_IAP: "",
    SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", SUPABASE_ANON_KEY: "made-up-anon", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "made-up-service",
    ERASURE_RECEIPT_SECRET: long("a"), RETENTION_TIMER_SECRET: long("b"), RETENTION_JOB_SECRET: long("c"),
    NOTICES_SENDER: "resend", NOTICES_FROM: "KeepWise <hello@keepwise.uk>", NOTICES_REPLY_TO: "", RESEND_API_KEY: "re_madeup12345", RESEND_WEBHOOK_SECRET: `whsec_${long("A")}`,
    NOTICES_TOKEN_SECRET: long("d"), NOTICES_JOB_SECRET: long("e"), PLAN_KEPT_SECRET: long("f"),
    BILLING_MODE: "live", STRIPE_SECRET_KEY: ["sk", "live", "madeup"].join("_"), STRIPE_WEBHOOK_SECRET: `whsec_${long("B")}`,
    STRIPE_PRICE_SYSTEM: "price_1", STRIPE_PRICE_MONTH: "price_2", STRIPE_PRICE_PLUS_YEAR: "price_3", STRIPE_PRICE_GIFT: "price_4",
  };
  const missing = (change: Record<string, string> = {}) => { for (const [name, value] of Object.entries({ ...FULL, ...change })) vi.stubEnv(name, value); return missingSettings(); };

  it("is content with all of them", () => expect(missing()).toEqual([]));

  it.each(["APP_URL", "NEXT_PUBLIC_APP_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "ERASURE_RECEIPT_SECRET", "NOTICES_SENDER", "NOTICES_FROM", "RESEND_API_KEY",
    "RESEND_WEBHOOK_SECRET", "NOTICES_TOKEN_SECRET", "NOTICES_JOB_SECRET", "BILLING_MODE", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_SYSTEM", "STRIPE_PRICE_MONTH"])("names %s when it is missing, and nothing else", (name) => {
    expect(missing({ [name]: "" })).toEqual([name]);
  });

  it("names what is set but wrong, and never shows a value", () => {
    for (const [name, value] of [["APP_URL", "https://www.keepwise.uk"], ["SUPABASE_URL", "http://localhost:54321"], ["ERASURE_RECEIPT_SECRET", "short"], ["ERASURE_RECEIPT_SECRET", FULL.SUPABASE_SERVICE_ROLE_KEY],
      ["RETENTION_JOB_SECRET", FULL.RETENTION_TIMER_SECRET], ["BILLING_MODE", "test"], ["STRIPE_SECRET_KEY", ["sk", "test", "madeup"].join("_")], ["RESEND_API_KEY", "wrong"], ["STRIPE_PRICE_MONTH", "prod_1"]] as const) {
      const list = missing({ [name]: value });
      expect(list, name).toHaveLength(1);
      expect(list[0], name).toContain(name);
      expect(list[0], name).not.toContain(value);
      vi.unstubAllEnvs();
    }
  });

  it("needs Apple's settings, for the real shop, once the iPhone app sells", () => {
    const apple = { KEEPWISE_APPLE_IAP: "1", APPLE_IAP_ENVIRONMENT: "Production", APPLE_IAP_APP_ID: "123", APPLE_IAP_KEY_ID: "ABCDE12345", APPLE_IAP_ISSUER_ID: "00000000-0000-4000-8000-000000000000", APPLE_IAP_KEY: "made up PRIVATE KEY" };
    expect(missing(apple)).toEqual([]);
    expect(missing({ ...apple, APPLE_IAP_KEY: "" })).toEqual(["APPLE_IAP_KEY"]);
    expect(missing({ ...apple, APPLE_IAP_ENVIRONMENT: "Sandbox" })).toEqual(["APPLE_IAP_ENVIRONMENT"]);
  });

  it("gives the launch check the signed groups, as the build has them, whatever the environment says", () => {
    expect(ready.test?.env).toEqual({ KEEPWISE_DASHBOARD_COPY: dashboardApprovals() });
  });
});
