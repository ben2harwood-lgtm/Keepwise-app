import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sensitiveAreas, supersededOrder } from "../../contracts/release-authority";
import { parseReleaseEvidence } from "../../contracts/release-evidence";

const review = {
  reviewer: "Example checker", role: "subject", scope: "Page layout",
  date: "2026-12-15", outcome: "approved", findings: [],
};
const record = {
  capabilityId: "KW001", capabilityVersion: 1, sourceCommit: "ac".repeat(20),
  artifactHash: "cd".repeat(32), author: "Example builder", independentChecker: review.reviewer,
  checks: [{ id: "check-1", kind: "functional", verdict: "passed", artifact: "artifact-1" }],
  reviews: [review], limitations: [], disableSwitch: "feature-1", state: "publicly-available",
  approval: { owner: "Example owner", at: "2026-12-15T12:00:00Z", recordId: "decision-1" },
};
const reviewModels = { author: "Codex", independentChecker: "Claude" };

describe("release authority", () => {
  it("keeps ordinary evidence and unrelated seasonal references valid", () => {
    const ordinary = { ...record, limitations: ["Christmas gift guide. Next check in January."] };
    expect(parseReleaseEvidence(ordinary)).toEqual(ordinary);
  });

  it.each([
    "4 Dec master", "Master plan 4 December 2026", "2026-12-04-master",
    "4 Dec KeepWise master plan", "master-plan-rev-3.2-2026-12-04",
    "Master plan dated 4 Dec", "04-12-2026-master", "access starts on 18 January",
    "BEN%5FSWITCH%5FON%5FSTEPS.md", "757114f:app/terms/page.tsx",
    "manual re-purchase", "renew by buying again", "does not renew by itself",
    "Christmas/January access", "Christmas / January", "Access from 18 Jan 2027",
    "https://github.com/ben2harwood-lgtm/Keepwise-app/blob/a53c5982a473d9f87d0e194a9a8c58388b7f3761/docs/launch/SUBSCRIPTIONS.md",
    "Access opens at Christmas", "January access",
    "18 January 2027", "4 Jan 2027", "2027-01-18", "FOUNDING_ACCESS_START",
    "[steps](../launch/BEN_SWITCH_ON_STEPS.md#switch-on)", "Ben’s switch-on steps",
  ])("rejects a nested citation to %s even alongside a current decision", (citation) => {
    expect(supersededOrder(citation)).not.toBeNull();
    expect(parseReleaseEvidence({ ...record, limitations: [citation] })).toBeNull();
    const findings = ["Access starts at payment", citation];
    const evidence = { ...record, reviewModels, reviews: [{ ...review, scope: "Payment wording", findings }] };
    expect(parseReleaseEvidence(evidence)).toBeNull();
  });

  it("checks approval IDs, artifacts and drafts too", () => {
    const approval = { ...record.approval, recordId: "ben_switch_on_steps" };
    expect(parseReleaseEvidence({ ...record, approval })).toBeNull();
    const checks = [{ ...record.checks[0], artifact: "master-2026-12-04" }];
    expect(parseReleaseEvidence({ ...record, checks, state: "draft" })).toBeNull();
  });

  it.each([
    ["emergency", "/emergency", "safeguarding"], ["safeguarding", "Child safety", "safeguarding"],
    ["legal", "Terms and privacy", "subject"], ["payment", "Checkout and billing", "subject"],
  ])("requires an independent, scoped Tier 2 approval for %s", (area, path, role) => {
    const sensitive = { ...record, limitations: [path] };
    expect(parseReleaseEvidence(sensitive)).toBeNull();
    expect(parseReleaseEvidence({ ...sensitive, reviewModels })).toBeNull();
    const reviews = [{ ...review, role, scope: area }];
    const checked = { ...sensitive, reviews, reviewModels };
    expect(parseReleaseEvidence(checked)).toEqual(checked);
    expect(parseReleaseEvidence({ ...sensitive, reviews })).toBeNull();
    expect(parseReleaseEvidence({ ...checked, reviews: [{ ...reviews[0], role: "publication" }] })).toBeNull();
    expect(parseReleaseEvidence({ ...sensitive, wordingAreas: [], state: "mechanism-accepted" })).toBeNull();
    expect(parseReleaseEvidence({ ...checked, reviewModels: { author: "Codex", independentChecker: "Codex" } })).toBeNull();
    expect(parseReleaseEvidence({ ...checked, reviews: [{ ...reviews[0], reviewer: record.author }] })).toBeNull();
  });

  it("requires Codex to review Claude-built sensitive wording under the lane rules", () => {
    const evidence = { ...record, reviews: [{ ...review, scope: "Payment" }] };
    const models = { author: "Claude", independentChecker: "Astra" };
    expect(parseReleaseEvidence({ ...evidence, reviewModels: models })).toBeNull();
    const checked = { ...evidence, reviewModels: { author: "Claude", independentChecker: "Codex" } };
    expect(parseReleaseEvidence(checked)).toEqual(checked);
  });

  it("requires coverage of every declared area and preserves holds", () => {
    const evidence = { ...record, wordingAreas: ["legal", "payment"], reviewModels };
    const legal = { ...review, scope: "Legal" };
    const payment = { ...review, scope: "Payment" };
    expect(parseReleaseEvidence({ ...evidence, reviews: [legal] })).toBeNull();
    expect(parseReleaseEvidence({ ...evidence, reviews: [legal, { ...payment, outcome: "held" }] })).toBeNull();
    const covered = { ...evidence, reviews: [legal, payment] };
    expect(parseReleaseEvidence(covered)).toEqual(covered);
  });
});

// Runs in the existing CI unit-test job, including for docs-only PRs.
it("checks every release card and evidence record in docs/release", () => {
  const root = "docs/release";
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).map((name) => join(root, name))
    .filter((path) => statSync(path).isFile());
  expect(files.length).toBeGreaterThan(0);
  for (const path of files) {
    const body = readFileSync(path, "utf8");
    if (path.endsWith(".md")) {
      const order = supersededOrder(body);
      expect(order, `${path} cites ${order}. See scripts/gate/README.md`).toBeNull();
      // Planning cards can describe held work. They cannot sign off sensitive copy.
      if (sensitiveAreas(body).length) {
        expect(body, `${path} needs Tier 2 JSON evidence for release`).toContain("This card switches nothing on.");
      }
    } else {
      expect(path).toMatch(/\.json$/);
      expect(parseReleaseEvidence(JSON.parse(body)), `Invalid release evidence in ${path}`).not.toBeNull();
    }
  }
});
