import { describe, it, expect } from "vitest";
import {
  SIGNPOST,
  SIGNPOST_SHA256,
  signpostHash,
  verifySignpost,
} from "../lib/signpost";

/**
 * Crisis-signpost integrity (spec §7.5 as rewritten; blueprint 99 §2.3).
 * The signpost is the one block that must NEVER drift unverified: this test is
 * the build-time half of the enforcement (verifySignpost() in the delivery
 * path is the runtime half). If this fails, someone changed the signpost
 * without re-verifying the routes against the live services — see lib/signpost.ts.
 */
describe("locked crisis-signpost constant", () => {
  it("matches its pinned hash exactly", () => {
    expect(signpostHash()).toBe(SIGNPOST_SHA256);
    expect(() => verifySignpost()).not.toThrow();
  });

  it("carries the externally verified routes (2026-07-03 log in 68)", () => {
    expect(SIGNPOST).toContain("999");
    expect(SIGNPOST).toContain("101");
    expect(SIGNPOST).toContain("ceop.police.uk/ceop-reporting/");
    expect(SIGNPOST).toContain("childline.org.uk");
    expect(SIGNPOST).toContain("0808 800 5000");
    expect(SIGNPOST).toContain("Mon–Fri 10am–4pm");
    expect(SIGNPOST).toContain("11am–4pm");
    expect(SIGNPOST).not.toMatch(/email any time/);
    expect(SIGNPOST).toContain("0800 1111");
    expect(SIGNPOST).not.toMatch(/Safety-Centre/i);
    expect(SIGNPOST).not.toMatch(/0800 068 4141/);
  });

  it("is signpost-only — routes, never incident handling", () => {
    expect(SIGNPOST).toMatch(/This plan does not — it points you to them\./);
    expect(SIGNPOST).not.toMatch(/keep evidence|screenshot|don't delete/i);
  });
});
