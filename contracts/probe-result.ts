import { oneOf, readRecord, utcTime, versionTag } from "./primitives";

export const PROBE_METHOD = "mac-system-resolver";
export const PROBE_FAMILY = "ipv4";
export const PROBE_TEST_ID = "cloudflare-families-malware";

export const DNS_CONTROL_STATES = ["resolved", "failed", "timeout", "not-run"] as const;
export const HTTPS_CONTROL_STATES = ["fresh", "failed", "timeout", "not-run"] as const;
export const DNS_RESOLUTIONS = [
  "blocking-signature", "ordinary", "nxdomain", "servfail", "unexpected", "timeout", "not-run",
] as const;

interface ProbeControls {
  dns: (typeof DNS_CONTROL_STATES)[number];
  https: (typeof HTTPS_CONTROL_STATES)[number];
}

/** Normalised on-device output. Device aliases, endpoints and raw addresses stay out of the file. */
export interface ProbeResult {
  version: 1;
  adapterId: string;
  adapterVersion: string;
  method: typeof PROBE_METHOD;
  addressFamily: typeof PROBE_FAMILY;
  testId: typeof PROBE_TEST_ID;
  osBuild: string;
  startedAt: string;
  finishedAt: string;
  environment: "stable" | "changed" | "unknown";
  cache: "current" | "stale" | "unknown";
  cachePolicyVersion: string;
  controls: ProbeControls;
  resolution: (typeof DNS_RESOLUTIONS)[number];
  completion: "completed" | "cancelled" | "unsupported" | "error";
}

function isProbeControls(value: unknown): boolean {
  return readRecord<ProbeControls>(value, {
    dns: oneOf(DNS_CONTROL_STATES),
    https: oneOf(HTTPS_CONTROL_STATES),
  }) !== null;
}

export function parseProbeResult(value: unknown): ProbeResult | null {
  const result = readRecord<ProbeResult>(value, {
    version: oneOf([1]),
    adapterId: versionTag,
    adapterVersion: versionTag,
    method: oneOf([PROBE_METHOD]),
    addressFamily: oneOf([PROBE_FAMILY]),
    testId: oneOf([PROBE_TEST_ID]),
    osBuild: (build) => build === "unknown" || (typeof build === "string" && /^\d{2}[A-Z]\d{1,7}[a-z]?$/.test(build)),
    startedAt: utcTime,
    finishedAt: utcTime,
    environment: oneOf(["stable", "changed", "unknown"]),
    cache: oneOf(["current", "stale", "unknown"]),
    cachePolicyVersion: versionTag,
    controls: isProbeControls,
    resolution: oneOf(DNS_RESOLUTIONS),
    completion: oneOf(["completed", "cancelled", "unsupported", "error"]),
  });
  return result && Date.parse(result.startedAt) <= Date.parse(result.finishedAt) ? result : null;
}

export const MAX_PROBE_RESULT_FILE_CHARS = 4096;

export function parseProbeResultFile(value: unknown): ProbeResult | null {
  if (typeof value !== "string" || value.length > MAX_PROBE_RESULT_FILE_CHARS) return null;
  try {
    return parseProbeResult(JSON.parse(value));
  } catch {
    return null;
  }
}
