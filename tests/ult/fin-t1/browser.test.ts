import { describe, it } from "vitest";

// A3's unit run must not start a browser without host admission, a pinned app
// origin and a synthetic authenticated session. The host runs this explicitly.
describe.skipIf(!process.env.FIN_T1_APP_URL)("FIN-T1 pinned actual app", () => {
  it("clears pending photos and isolates cancelled decode returns from replacements", async () => {
    await import("./browser.mjs");
  }, 120_000);
});
