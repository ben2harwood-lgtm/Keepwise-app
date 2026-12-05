import {
  boolean, id, list, nullable, oneOf, readRecord, text, validDay, versionRefs, versionTag, type VersionRef,
} from "./primitives";
import { parseProbeResult, type ProbeResult } from "./probe-result";

export const DNS_CHECK_OUTCOMES = ["block-observed", "expected-block-absent", "could-not-verify"] as const;
export type DnsCheckOutcome = (typeof DNS_CHECK_OUTCOMES)[number];

export interface AdultConfirmedDevice {
  target: "this-adult-owned-mac";
  localAlias: string;
  intendedPreset: "cloudflare-families-malware";
  networkService: "wi-fi" | "ethernet" | "unknown";
}

export const UNTESTED_DNS_PATHS = ["browsers", "ipv6", "other-devices"] as const;

/** A scoped observation and its provenance, with the adult's description stored separately. */
export interface EvidenceReceipt {
  version: 1;
  id: string;
  checkId: string;
  checkVersion: string;
  appVersion: string;
  priorAttemptId: string | null;
  adultReported: AdultConfirmedDevice;
  observation: ProbeResult;
  outcome: DnsCheckOutcome;
  reasonCode: string;
  testedPath: "mac-system-resolver-ipv4";
  untestedPaths: (typeof UNTESTED_DNS_PATHS)[number][];
  environmentChangedSinceRun: boolean;
  advice: VersionRef[];
  sources: VersionRef[];
  sourcesChecked: string | null;
  reviewStatus: "draft" | "held" | "published" | "withdrawn";
  nextActionId: string | null;
}

export const localLabel = (value: unknown): value is string =>
  text(48)(value) && !/[\p{Cc}\p{Cf}]/u.test(value);

export function parseEvidenceReceipt(value: unknown): EvidenceReceipt | null {
  const receipt = readRecord<EvidenceReceipt>(value, {
    version: oneOf([1]),
    id,
    checkId: id,
    checkVersion: versionTag,
    appVersion: versionTag,
    priorAttemptId: nullable(id),
    adultReported: (entry) => readRecord<AdultConfirmedDevice>(entry, {
      target: oneOf(["this-adult-owned-mac"]),
      localAlias: localLabel,
      intendedPreset: oneOf(["cloudflare-families-malware"]),
      networkService: oneOf(["wi-fi", "ethernet", "unknown"]),
    }) !== null,
    observation: (entry) => parseProbeResult(entry) !== null,
    outcome: oneOf(DNS_CHECK_OUTCOMES),
    reasonCode: id,
    testedPath: oneOf(["mac-system-resolver-ipv4"]),
    untestedPaths: list(oneOf(UNTESTED_DNS_PATHS), UNTESTED_DNS_PATHS.length, UNTESTED_DNS_PATHS.length),
    environmentChangedSinceRun: boolean,
    advice: versionRefs(16),
    sources: versionRefs(24),
    sourcesChecked: nullable(validDay),
    reviewStatus: oneOf(["draft", "held", "published", "withdrawn"]),
    nextActionId: nullable(id),
  });
  if (!receipt || receipt.priorAttemptId === receipt.id
    || new Set(receipt.untestedPaths).size !== UNTESTED_DNS_PATHS.length) return null;

  if (receipt.outcome === "could-not-verify") return receipt;
  const { observation } = receipt;
  const definitive = observation.completion === "completed" && observation.environment === "stable"
    && observation.cache === "current" && observation.controls.dns === "resolved"
    && observation.controls.https === "fresh";
  const expectedResolution = receipt.outcome === "block-observed" ? "blocking-signature" : "ordinary";
  return definitive && observation.resolution === expectedResolution ? receipt : null;
}
