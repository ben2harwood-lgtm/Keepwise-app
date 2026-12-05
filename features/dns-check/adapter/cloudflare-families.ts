import { PROBE_FAMILY, PROBE_METHOD, PROBE_TEST_ID } from "@/contracts/probe-result";

interface SupportedBuild {
  readonly osBuild: string;
  readonly cachePolicyVersion: string;
  readonly evidence: "mac-lab" | "synthetic-fixture";
}

export const cloudflareFamiliesAdapter = {
  id: "cloudflare-families",
  version: "0.1.0",
  classifierVersion: "0.1.0",
  withdrawn: false,
  method: PROBE_METHOD,
  addressFamily: PROBE_FAMILY,
  test: {
    id: PROBE_TEST_ID,
    hostname: "malware.testcategory.com",
    recordType: "A",
    blockingAddress: "0.0.0.0",
    ordinaryAnswer: "lab-validated-usable-public-ipv4",
  },
  controls: {
    dns: {
      hostname: "example.com",
      recordType: "A",
      expected: "resolved",
      source: "https://www.iana.org/help/example-domains",
    },
    https: {
      scheme: "https",
      origin: null,
      path: "/api/check/echo",
      method: "POST",
      contentType: "text/plain",
      challengeBytes: 32,
      challengeEncoding: "lowercase-hex-ascii",
      expected: "exact-challenge-echo",
    },
  },
  budget: {
    dnsControlTimeoutMs: 3_000,
    httpsControlTimeoutMs: 3_000,
    targetLookupTimeoutMs: 3_000,
    runTimeoutMs: 12_000,
    maxOperations: 3,
  },
  cachePolicy: {
    version: "initial-unchanged-v0",
  },
  // Mac lab evidence must establish both OS support and the conditions for
  // reporting current DNS evidence. The HTTPS echo only checks connectivity.
  supportedBuilds: [] as readonly SupportedBuild[],
  evidence: {
    lastSourceCheck: "2026-11-27",
    providerDocumentation: {
      url: "https://developers.cloudflare.com/1.1.1.1/setup/#1111-for-families",
      claim: "Malware test hostname and the IPv4 blocking address",
    },
    platformDocumentation: {
      url: "https://developer.apple.com/documentation/technotes/tn3151-choosing-the-right-networking-api",
      claim: "System DNS API guidance",
    },
    syntheticFixtureManifest: "features/dns-check/fixtures/acceptance.json",
  },
} as const;

export type DnsCheckAdapter = Omit<typeof cloudflareFamiliesAdapter, "withdrawn"> & {
  readonly withdrawn: boolean;
};
