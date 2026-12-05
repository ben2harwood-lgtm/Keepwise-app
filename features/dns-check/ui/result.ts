import type { DnsCheckOutcome, EvidenceReceipt } from "@/contracts/evidence-receipt";
import { MAX_PROBE_RESULT_FILE_CHARS } from "@/contracts/probe-result";
import { cloudflareFamiliesAdapter, type DnsCheckAdapter } from "../adapter/cloudflare-families";
import blocked from "../fixtures/blocked.json";
import ordinary from "../fixtures/ordinary.json";
import retest from "../fixtures/retest.json";
import { classifyProbeResultFile, type DnsCheckDecision } from "../logic/classify";

export const outcomes = {
  "block-observed": "Block observed",
  "expected-block-absent": "Expected block absent",
  "could-not-verify": "Couldn't verify",
} satisfies Record<DnsCheckOutcome, string>;

export const method = "Mac system-resolver IPv4 DNS test";
export const untested = "IPv6, browsers, the router and other devices were outside this check. The current set-up and the identity of any filtering provider remain unknown.";

const reasons = {
  "blocking-signature": "The controls passed and the fixed malware test returned the expected IPv4 blocking response.",
  ordinary: "The controls passed and the fixed test name returned a normal IPv4 answer. The test only looked up the name.",
  "no-probe-result": "There is no results file to examine.",
  "invalid-probe-result": "The file did not match the expected results format.",
  "unsupported-adapter": "The file names an adapter or version outside this draft's scope.",
  "adapter-withdrawn": "The adapter used for this run has been withdrawn.",
  "unsupported-os": "The Mac build in this file is outside the support matrix.",
  "probe-unsupported": "The probe reported that this set-up was outside its scope.",
  "probe-cancelled": "The probe was cancelled during the run.",
  "probe-error": "The probe reported an error before it could complete.",
  "run-budget-exceeded": "The run took longer than the method allows.",
  "environment-changed": "The network set-up changed during the run.",
  "environment-unknown": "The file could not establish that the network set-up stayed the same during the run.",
  "cache-stale": "The result may date from before the set-up changed.",
  "cache-unknown": "The file could not establish whether the DNS response was fresh enough.",
  "unsupported-cache-policy": "The file used a DNS freshness rule outside this draft's scope.",
  "dns-control-failed": "The comparison DNS lookup failed.",
  "dns-control-timeout": "The comparison DNS lookup timed out.",
  "dns-control-not-run": "The file did not record a comparison DNS lookup.",
  "https-control-failed": "The HTTPS connection check failed.",
  "https-control-timeout": "The HTTPS connection check timed out.",
  "https-control-not-run": "The file did not record an HTTPS connection check.",
  "resolution-nxdomain": "The lookup reported that the fixed test name did not exist.",
  "resolution-servfail": "The resolver reported a server error for the fixed test name.",
  "resolution-unexpected": "The lookup returned an unrecognised response for the fixed test name.",
  "resolution-timeout": "The lookup for the fixed test name timed out.",
  "resolution-not-run": "The file did not record a lookup for the fixed test name.",
} satisfies Record<DnsCheckDecision["reasonCode"], string>;

// These are draft next steps for the preview. Set-up instructions live at the
// source links on the explanation screen until reusable advice is reviewed.
const nextSteps = {
  "dns-use-guided-setup": "See Set-up references for scope. Ask your administrator about a managed Mac.",
  "dns-confirm-active-service": "Check whether Wi-Fi or Ethernet is the active network service.",
  "dns-confirm-preset": "Compare your intended Families malware preset with the provider's list in Set-up references.",
  "dns-check-connectivity": "Check whether your usual internet connection works before trying again.",
  "dns-check-alternate-resolver": "Check whether your set-up uses a different DNS resolver or a VPN. If somebody else manages it, ask them.",
  "dns-rerun": "",
} satisfies Record<DnsCheckDecision["adviceIds"][number], string>;

export function reasonText(decision: DnsCheckDecision) {
  return reasons[decision.reasonCode];
}

export function nextStepsFor(decision: DnsCheckDecision) {
  return decision.adviceIds.flatMap((id) => nextSteps[id] ? [nextSteps[id]] : []);
}

export type FileRead = { text: string } | { error: string };

export async function readResultsFile(file: Pick<File, "size" | "text">): Promise<FileRead> {
  // Bound the byte read before reading. S1 also bounds decoded characters.
  if (file.size > MAX_PROBE_RESULT_FILE_CHARS) {
    return { error: `Choose a JSON results file of ${MAX_PROBE_RESULT_FILE_CHARS} bytes or less.` };
  }
  try {
    return { text: await file.text() };
  } catch {
    return { error: "The browser couldn't read the file. Choose it again or select another JSON results file." };
  }
}

const syntheticAdapter: DnsCheckAdapter = {
  ...cloudflareFamiliesAdapter,
  supportedBuilds: [{
    osBuild: blocked.osBuild,
    cachePolicyVersion: cloudflareFamiliesAdapter.cachePolicy.version,
    evidence: "synthetic-fixture",
  }],
};
const syntheticFixtures = { blocked, ordinary, retest } as const;

export function syntheticDecision(example: keyof typeof syntheticFixtures) {
  return classifyProbeResultFile(JSON.stringify(syntheticFixtures[example]), syntheticAdapter);
}

export type ReceiptSource = "file" | "synthetic";
export type LocalReceipt = Pick<EvidenceReceipt, "outcome" | "reasonCode"> & {
  source: ReceiptSource;
  finishedAt: string;
  previousFinishedAt?: string;
};

export function receiptFor(decision: DnsCheckDecision, source: ReceiptSource, previous?: LocalReceipt): LocalReceipt | null {
  const finishedAt = decision.scope?.finishedAt;
  if (!finishedAt || (previous && Date.parse(finishedAt) <= Date.parse(previous.finishedAt))) return null;
  return {
    source,
    finishedAt,
    outcome: decision.outcome,
    reasonCode: decision.reasonCode,
    ...(previous && { previousFinishedAt: previous.finishedAt }),
  };
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});

export function datedRun(utc: string) {
  return `${dateFormat.format(new Date(utc))} UTC`;
}

export function receiptText(receipt: LocalReceipt) {
  return [
    "Set-up check receipt",
    receipt.source === "synthetic" ? "Synthetic example. No device was tested." : "Historical observation from a supplied file.",
    method,
    `Reported run end: ${receipt.finishedAt}`,
    outcomes[receipt.outcome],
    `Reason: ${receipt.reasonCode}`,
    ...(receipt.previousFinishedAt ? [`Previous recorded run end: ${receipt.previousFinishedAt}`] : []),
    untested,
  ].join("\n") + "\n";
}
