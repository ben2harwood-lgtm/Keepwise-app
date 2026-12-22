import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "@/contracts/capability";
import { MAX_PROBE_RESULT_FILE_CHARS } from "@/contracts/probe-result";
import blocked from "@/features/dns-check/fixtures/blocked.json";
import { classifyProbeResultFile } from "@/features/dns-check/logic/classify";
import { manifest } from "@/features/dns-check/manifest";
import DnsCheckScreen from "@/features/dns-check/ui";
import {
  nextStepsFor, readResultsFile, reasonText, receiptFor, receiptText, syntheticDecision,
} from "@/features/dns-check/ui/result";

describe("ULT-P5 Set-up check", () => {
  it("registers a dark adult capability and keeps the file chooser behind consent", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW027", slug: "dns-check", reviewStatus: "withdrawn", release: "dark", audience: ["adult"],
    });
    const html = renderToStaticMarkup(<DnsCheckScreen />);
    expect(html).toContain("I agree to continue locally");
    expect(html).toContain("source IP address");
    expect(html).not.toContain('type="file"');
  });

  it("rejects oversized files before reading and accepts the exact byte limit", async () => {
    const atLimit = JSON.stringify(blocked).padEnd(MAX_PROBE_RESULT_FILE_CHARS);
    const text = vi.fn().mockResolvedValue(atLimit);
    const oversized = await readResultsFile({ size: MAX_PROBE_RESULT_FILE_CHARS + 1, text });
    expect(oversized).toHaveProperty("error");
    expect(text).not.toHaveBeenCalled();
    const bounded = await readResultsFile({ size: MAX_PROBE_RESULT_FILE_CHARS, text });
    expect(bounded).toEqual({ text: atLimit });
  });

  it("reports unreadable files without passing browser error details to the result", async () => {
    const text = vi.fn().mockRejectedValue(new Error("private-file-name"));
    expect(await readResultsFile({ size: 20, text })).toEqual({
      error: "The browser couldn't read the file. Choose it again or select another JSON results file.",
    });
  });

  it("reserves conclusive fixture decisions for the built-in demonstration", () => {
    expect(syntheticDecision("blocked")).toMatchObject({ outcome: "block-observed", evidence: "synthetic-fixture" });
    expect(syntheticDecision("ordinary")).toMatchObject({ outcome: "expected-block-absent", evidence: "synthetic-fixture" });
    const imported = classifyProbeResultFile(JSON.stringify(blocked));
    expect(imported).toMatchObject({ outcome: "could-not-verify", reasonCode: "unsupported-os" });
    expect(nextStepsFor(imported)).toEqual([expect.stringContaining("administrator")]);
    expect(nextStepsFor(syntheticDecision("ordinary"))).toEqual([
      expect.stringContaining("provider's list"), expect.stringContaining("active network service"),
    ]);
  });

  it("explains an environment change and leaves an invalid file undated", () => {
    const transition = classifyProbeResultFile(JSON.stringify({ ...blocked, environment: "changed" }));
    expect(reasonText(transition)).toContain("changed during the run");
    expect(nextStepsFor(transition)).toEqual([expect.stringContaining("active network service")]);
    const invalid = classifyProbeResultFile(JSON.stringify({ ...blocked, extra: "unrecognised" }));
    expect(reasonText(invalid)).toContain("expected results format");
    expect(receiptFor(invalid, "file")).toBeNull();
  });

  it("links a later retest to the original run and refuses to restamp replayed or older results", () => {
    const first = receiptFor(syntheticDecision("ordinary"), "synthetic")!;
    const second = receiptFor(syntheticDecision("retest"), "synthetic", first)!;
    expect(first).toEqual({
      finishedAt: "2026-11-27T14:32:01.000Z",
      source: "synthetic",
      outcome: "expected-block-absent",
      reasonCode: "ordinary",
    });
    expect(second).toMatchObject({
      finishedAt: "2026-11-27T14:40:01.000Z",
      previousFinishedAt: first.finishedAt,
      outcome: "block-observed",
    });
    expect(receiptFor(syntheticDecision("retest"), "synthetic", second)).toBeNull();
    expect(receiptFor(syntheticDecision("blocked"), "synthetic", second)).toBeNull();
    const downloaded = receiptText(second);
    expect(downloaded).toContain("Synthetic example. No device was tested.");
    expect(downloaded).toContain(first.finishedAt);
    expect(downloaded).toContain(second.finishedAt);
    expect(downloaded).toContain("The current set-up");
    expect(downloaded).not.toContain(blocked.osBuild);
  });
});
