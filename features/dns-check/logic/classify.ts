import { parseProbeResultFile, type ProbeResult } from "@/contracts/probe-result";
import { cloudflareFamiliesAdapter, type DnsCheckAdapter } from "../adapter/cloudflare-families";

const rerun = ["dns-rerun"] as const;
const connectivity = ["dns-check-connectivity", "dns-rerun"] as const;

const inconclusive = {
  "no-probe-result": ["dns-use-guided-setup"],
  "invalid-probe-result": rerun,
  "unsupported-adapter": ["dns-use-guided-setup"],
  "adapter-withdrawn": ["dns-use-guided-setup"],
  "unsupported-os": ["dns-use-guided-setup"],
  "probe-unsupported": ["dns-use-guided-setup"],
  "probe-cancelled": rerun,
  "probe-error": rerun,
  "run-budget-exceeded": rerun,
  "environment-changed": ["dns-confirm-active-service", "dns-rerun"],
  "environment-unknown": rerun,
  "cache-stale": rerun,
  "cache-unknown": rerun,
  "unsupported-cache-policy": rerun,
  "dns-control-failed": connectivity,
  "dns-control-timeout": connectivity,
  "dns-control-not-run": connectivity,
  "https-control-failed": connectivity,
  "https-control-timeout": connectivity,
  "https-control-not-run": connectivity,
  "resolution-nxdomain": ["dns-check-alternate-resolver", "dns-rerun"],
  "resolution-servfail": connectivity,
  "resolution-unexpected": ["dns-check-alternate-resolver", "dns-rerun"],
  "resolution-timeout": connectivity,
  "resolution-not-run": rerun,
} as const;

const conclusive = {
  "blocking-signature": { outcome: "block-observed", adviceIds: [] },
  ordinary: {
    outcome: "expected-block-absent",
    adviceIds: ["dns-confirm-preset", "dns-confirm-active-service", "dns-rerun"],
  },
} as const;

const untestedPaths = ["ipv6", "browser", "router", "other-devices"] as const;

type Scope = Pick<ProbeResult, "method" | "addressFamily" | "testId" | "osBuild" | "startedAt" | "finishedAt"> & {
  readonly untestedPaths: typeof untestedPaths;
};
type InconclusiveReason = keyof typeof inconclusive;

export type DnsCheckDecision = {
  readonly classifierVersion: typeof cloudflareFamiliesAdapter.classifierVersion;
} & (
  | {
      readonly outcome: "could-not-verify";
      readonly reasonCode: InconclusiveReason;
      readonly adviceIds: (typeof inconclusive)[InconclusiveReason];
      readonly scope: Scope | null;
    }
  | {
      [Reason in keyof typeof conclusive]: (typeof conclusive)[Reason] & {
        readonly reasonCode: Reason;
        readonly scope: Scope;
        readonly evidence: "synthetic-fixture" | "file-reported";
      }
    }[keyof typeof conclusive]
);

/** Evaluate only the dated observation in the imported file. Adapter support is local configuration. */
export function classifyProbeResultFile(
  fileText: unknown,
  adapter: DnsCheckAdapter = cloudflareFamiliesAdapter,
): DnsCheckDecision {
  const probe = parseProbeResultFile(fileText);
  const scope = probe && {
    method: probe.method,
    addressFamily: probe.addressFamily,
    testId: probe.testId,
    osBuild: probe.osBuild,
    startedAt: probe.startedAt,
    finishedAt: probe.finishedAt,
    untestedPaths,
  };
  const classifierVersion = adapter.classifierVersion;
  const cannotVerify = (reasonCode: InconclusiveReason): DnsCheckDecision => ({
    outcome: "could-not-verify",
    reasonCode,
    adviceIds: inconclusive[reasonCode],
    classifierVersion,
    scope,
  });

  if (!probe || !scope) return cannotVerify(fileText == null ? "no-probe-result" : "invalid-probe-result");
  if (probe.adapterId !== adapter.id || probe.adapterVersion !== adapter.version) {
    return cannotVerify("unsupported-adapter");
  }
  if (adapter.withdrawn) return cannotVerify("adapter-withdrawn");
  if (probe.completion !== "completed") return cannotVerify(`probe-${probe.completion}`);
  if (probe.environment !== "stable") return cannotVerify(`environment-${probe.environment}`);
  if (Date.parse(probe.finishedAt) - Date.parse(probe.startedAt) > adapter.budget.runTimeoutMs) {
    return cannotVerify("run-budget-exceeded");
  }
  if (probe.cachePolicyVersion !== adapter.cachePolicy.version) return cannotVerify("unsupported-cache-policy");
  if (probe.cache !== "current") return cannotVerify(`cache-${probe.cache}`);

  const supported = adapter.supportedBuilds.find((build) => build.osBuild === probe.osBuild);
  if (!supported || probe.osBuild === "unknown") return cannotVerify("unsupported-os");
  if (supported.cachePolicyVersion !== probe.cachePolicyVersion) return cannotVerify("unsupported-cache-policy");

  if (probe.controls.dns !== "resolved") return cannotVerify(`dns-control-${probe.controls.dns}`);
  if (probe.controls.https !== "fresh") return cannotVerify(`https-control-${probe.controls.https}`);

  const resolution = probe.resolution;
  const evidence = supported.evidence === "synthetic-fixture" ? "synthetic-fixture" : "file-reported";
  const observation = { classifierVersion, scope, evidence } as const;
  if (resolution === "blocking-signature") return { ...conclusive[resolution], ...observation, reasonCode: resolution };
  if (resolution === "ordinary") return { ...conclusive[resolution], ...observation, reasonCode: resolution };
  return cannotVerify(`resolution-${resolution}`);
}
