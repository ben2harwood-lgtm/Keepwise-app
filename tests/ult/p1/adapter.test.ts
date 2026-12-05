import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProbeResultFile } from "@/contracts/probe-result";
import { cloudflareFamiliesAdapter as adapter } from "@/features/dns-check/adapter/cloudflare-families";
import acceptance from "@/features/dns-check/fixtures/acceptance.json";

const fixtures = new URL("../../../features/dns-check/fixtures/", import.meta.url);

describe("ULT-P1 malware-test adapter and fixture manifest", () => {
  it("pins one system IPv4 lookup and two fixed controls", () => {
    expect(adapter).toMatchObject({
      id: "cloudflare-families",
      version: "0.1.0",
      classifierVersion: "0.1.0",
      method: "mac-system-resolver",
      addressFamily: "ipv4",
      test: {
        id: "cloudflare-families-malware",
        hostname: "malware.testcategory.com",
        recordType: "A",
        blockingAddress: "0.0.0.0",
        ordinaryAnswer: "lab-validated-usable-public-ipv4",
      },
      controls: {
        dns: { hostname: "example.com", recordType: "A", expected: "resolved" },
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
    });
    expect(adapter.budget).toMatchObject({
      maxOperations: 3,
      dnsControlTimeoutMs: 3_000,
      httpsControlTimeoutMs: 3_000,
      targetLookupTimeoutMs: 3_000,
    });
    const { dnsControlTimeoutMs, httpsControlTimeoutMs, targetLookupTimeoutMs, runTimeoutMs } = adapter.budget;
    expect(runTimeoutMs).toBeGreaterThanOrEqual(dnsControlTimeoutMs + httpsControlTimeoutMs + targetLookupTimeoutMs);
  });

  it("separates the provider source and synthetic fixtures from pending Mac evidence", () => {
    expect(adapter.evidence.providerDocumentation.url).toBe("https://developers.cloudflare.com/1.1.1.1/setup/#1111-for-families");
    expect(adapter.evidence.syntheticFixtureManifest).toBe("features/dns-check/fixtures/acceptance.json");
    expect(adapter.supportedBuilds).toEqual([]);
    expect(adapter.withdrawn).toBe(false);
    expect(adapter.cachePolicy.version).toBe("initial-unchanged-v0");
    expect(acceptance.evidence).toBe("synthetic-fixture");
  });

  it("references a loadable fixture or a specified absence for every Part B row", () => {
    const ids = acceptance.cases.map(({ id }) => id);
    const rows = acceptance.cases.map(({ acceptance: row }) => row);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...new Set(rows)].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, index) => index + 1));
    const files = acceptance.cases.flatMap(({ file }) => file === null ? [] : [file]);
    expect([...new Set(files)].sort()).toEqual(readdirSync(fixtures).filter((name) => name !== "acceptance.json").sort());
  });

  const fileCases = acceptance.cases.flatMap((entry) => entry.file === null ? [] : [{ ...entry, file: entry.file }]);

  it.each(fileCases)("checks the S1 envelope for $id", ({ file, expectedReason }) => {
    const value = readFileSync(new URL(file, fixtures), "utf8");
    const parsed = parseProbeResultFile(value);
    if (expectedReason === "invalid-probe-result") {
      expect(parsed).toBeNull();
    } else {
      expect(parsed).toMatchObject({ adapterId: adapter.id, adapterVersion: adapter.version, testId: adapter.test.id });
      expect([acceptance.syntheticOsBuild, "unknown"]).toContain(parsed?.osBuild);
    }
  });
});
