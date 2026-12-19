import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const jsonc = (path: string) => JSON.parse(readFileSync(path, "utf8").replace(/^\s*\/\/.*$/gm, ""));

describe("study site deploy kit", () => {
  const config = jsonc("wrangler.study.jsonc");
  it("is its own Worker, never production or preview", () => {
    expect(config.name).toBe("keepwise-study");
    expect(config.services[0].service).toBe("keepwise-study");
  });
  it("builds in study mode with test payments, no request logs and none of the forbidden settings", () => {
    expect(config.vars.KEEPWISE_STUDY).toBe("1");
    expect(config.vars.BILLING_MODE).toBe("test");
    expect(config.observability).toEqual({ enabled: false });
    for (const key of ["LAUNCH_ALL", "MEMBERSHIP_ACCESS_DAYS", "KEEPWISE_RELEASE", "NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "STRIPE_SECRET_KEY"]) {
      expect(config.vars).not.toHaveProperty(key);
    }
  });
  it("deploy script refuses the forbidden settings and accepts only a Stripe test key", () => {
    const script = readFileSync("scripts/study/deploy.sh", "utf8");
    for (const key of ["LAUNCH_ALL", "MEMBERSHIP_ACCESS_DAYS", "KEEPWISE_RELEASE", "NEXT_PUBLIC_PLAUSIBLE_DOMAIN"]) expect(script).toContain(key);
    expect(script).toContain("^sk_test_");
    expect(script).not.toMatch(/sk_live|rk_live/);
  });
  it("study.env holds no secrets", () => {
    const env = readFileSync("scripts/study/study.env", "utf8");
    expect(env).not.toMatch(/sk_(test|live)_|whsec_|sb_secret_|service_role/);
  });
  it("requires both company addresses, name and number before building for study deployment", () => {
    const script = readFileSync("scripts/study/deploy.sh", "utf8");
    const required = script.match(/for need in (.*?); do/)?.[1].split(" ");
    expect(required).toEqual(expect.arrayContaining(["NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER",
      "NEXT_PUBLIC_REGISTERED_OFFICE", "NEXT_PUBLIC_LEGAL_ADDRESS"]));
  });
});
