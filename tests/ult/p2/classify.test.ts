import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_PROBE_RESULT_FILE_CHARS } from "@/contracts/probe-result";
import { cloudflareFamiliesAdapter, type DnsCheckAdapter } from "@/features/dns-check/adapter/cloudflare-families";
import acceptance from "@/features/dns-check/fixtures/acceptance.json";
import blocked from "@/features/dns-check/fixtures/blocked.json";
import { classifyProbeResultFile } from "@/features/dns-check/logic/classify";

const syntheticAdapter: DnsCheckAdapter = {
  ...cloudflareFamiliesAdapter,
  supportedBuilds: [{
    osBuild: acceptance.syntheticOsBuild,
    cachePolicyVersion: cloudflareFamiliesAdapter.cachePolicy.version,
    evidence: "synthetic-fixture",
  }],
};

const fixtures = new URL("../../../features/dns-check/fixtures/", import.meta.url);
const classifySynthetic = (probe: unknown) => classifyProbeResultFile(JSON.stringify(probe), syntheticAdapter);

describe("ULT-P2 set-up check decisions", () => {
  it.each(acceptance.cases)("$id", ({ file, expectedOutcome, expectedReason, withdrawn }) => {
    const input = file === null ? null : readFileSync(new URL(file, fixtures), "utf8");
    const decision = classifyProbeResultFile(input, { ...syntheticAdapter, withdrawn: withdrawn === true });
    expect(decision).toMatchObject({ outcome: expectedOutcome, reasonCode: expectedReason });

    if (decision.outcome !== "could-not-verify") {
      const { startedAt, finishedAt } = JSON.parse(input!);
      expect(decision).toEqual({
        outcome: expectedOutcome,
        reasonCode: expectedReason,
        classifierVersion: "0.1.0",
        scope: {
          method: "mac-system-resolver",
          addressFamily: "ipv4",
          testId: "cloudflare-families-malware",
          osBuild: acceptance.syntheticOsBuild,
          startedAt,
          finishedAt,
          untestedPaths: ["ipv6", "browser", "router", "other-devices"],
        },
        adviceIds: decision.outcome === "block-observed" ? []
          : ["dns-confirm-preset", "dns-confirm-active-service", "dns-rerun"],
        evidence: "synthetic-fixture",
      });
    }
  });

  it("rejects healthy-looking files under the shipped empty Mac support matrix", () => {
    for (const file of ["blocked.json", "ordinary.json"]) {
      const input = readFileSync(new URL(file, fixtures), "utf8");
      expect(classifyProbeResultFile(input)).toMatchObject({
        outcome: "could-not-verify",
        reasonCode: "unsupported-os",
        adviceIds: ["dns-use-guided-setup"],
      });
    }
  });

  it.each([
    ["unsupported adapter", { adapterId: "another-adapter" }, "unsupported-adapter"],
    ["different version", { adapterVersion: "0.2.0" }, "unsupported-adapter"],
    ["different test", { testId: "unapproved-test" }, "invalid-probe-result"],
    ["another syntactically valid build", { osBuild: "00A1" }, "unsupported-os"],
    ["unrecognised cache policy", { cachePolicyVersion: "arbitrary-v0" }, "unsupported-cache-policy"],
    ["uncertain environment", { environment: "unknown" }, "environment-unknown"],
    ["cancelled", { completion: "cancelled" }, "probe-cancelled"],
    ["unsupported probe", { completion: "unsupported" }, "probe-unsupported"],
    ["probe error", { completion: "error" }, "probe-error"],
    ["overlong run", { finishedAt: "2026-11-27T14:32:12.001Z" }, "run-budget-exceeded"],
    ["reversed dates", { finishedAt: "2026-11-27T14:31:59.999Z" }, "invalid-probe-result"],
    ["unexpected top-level metadata", { supportedBuilds: syntheticAdapter.supportedBuilds }, "invalid-probe-result"],
    ["unexpected nested metadata", { controls: { ...blocked.controls, connection: "synthetic" } }, "invalid-probe-result"],
  ])("fails closed with a blocking or ordinary answer: %s", (_, overrides, reasonCode) => {
    for (const resolution of ["blocking-signature", "ordinary"]) {
      expect(classifySynthetic({ ...blocked, ...overrides, resolution }))
        .toMatchObject({ outcome: "could-not-verify", reasonCode });
    }
  });

  it("requires the fixed test to have run", () => {
    expect(classifySynthetic({ ...blocked, resolution: "not-run" })).toMatchObject({
      outcome: "could-not-verify",
      reasonCode: "resolution-not-run",
    });
  });

  it.each([
    ["dns", "failed", "dns-control-failed"],
    ["dns", "timeout", "dns-control-timeout"],
    ["dns", "not-run", "dns-control-not-run"],
    ["https", "failed", "https-control-failed"],
    ["https", "timeout", "https-control-timeout"],
    ["https", "not-run", "https-control-not-run"],
  ])("requires each control independently when %s is %s", (control, state, reasonCode) => {
    for (const resolution of ["blocking-signature", "ordinary"]) {
      const controls = { ...blocked.controls, [control]: state };
      expect(classifySynthetic({ ...blocked, resolution, controls })).toMatchObject({
        outcome: "could-not-verify",
        reasonCode,
        adviceIds: ["dns-check-connectivity", "dns-rerun"],
      });
    }
  });

  it("requires exact cache policy evidence on the supported build", () => {
    const supportedBuilds = [{ ...syntheticAdapter.supportedBuilds[0], cachePolicyVersion: "different-v0" }];
    const result = classifyProbeResultFile(JSON.stringify(blocked), { ...syntheticAdapter, supportedBuilds });
    expect(result).toMatchObject({ outcome: "could-not-verify", reasonCode: "unsupported-cache-policy" });
  });

  it("does not accept an unknown OS as a supported build", () => {
    const supportedBuilds = [{ ...syntheticAdapter.supportedBuilds[0], osBuild: "unknown" }];
    const input = JSON.stringify({ ...blocked, osBuild: "unknown" });
    expect(classifyProbeResultFile(input, { ...syntheticAdapter, supportedBuilds })).toMatchObject({
      outcome: "could-not-verify",
      reasonCode: "unsupported-os",
    });
  });

  it.each([
    "{",
    "[]",
    "{}",
    blocked,
    JSON.stringify(blocked).padEnd(MAX_PROBE_RESULT_FILE_CHARS + 1),
  ])("rejects malformed, non-text or oversized file input %#", (input) => {
    expect(classifyProbeResultFile(input, syntheticAdapter)).toMatchObject({
      outcome: "could-not-verify",
      reasonCode: "invalid-probe-result",
      scope: null,
    });
  });

  it("preserves the run's original timestamps across repeated evaluation", () => {
    const first = classifySynthetic(blocked);
    const again = classifySynthetic(blocked);
    expect(again).toEqual(first);
    expect(again.scope?.finishedAt).toBe(blocked.finishedAt);
  });
});
