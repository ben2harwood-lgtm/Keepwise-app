import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import TrustPage from "../../app/trust/page";
import CorrectionsPage from "../../app/trust/corrections/page";
import ReportPage from "../../app/trust/report/page";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import { getGuides } from "../../lib/guides";
import { getEvidenceCards } from "../../lib/trust/evidence";

const watch = vi.hoisted(() => ({ sources: {}, lastRun: undefined as unknown }));
vi.mock("../../content/watch/state.json", () => ({ default: watch }));
const rechecks = vi.hoisted(() => [] as { pages: string[] }[]);
vi.mock("../../content/watch/rechecks.json", () => ({ default: { rechecks } }));

describe("correction service before a live drill", () => {
  afterEach(() => {
    watch.lastRun = undefined;
    rechecks.length = 0;
  });

  it("withdraws CLM-010 and keeps the log and reporting route without a deadline", () => {
    expect(claims.find((claim) => claim.id === "CLM-010")?.status).toBe("withdrawn");
    const trust = renderToStaticMarkup(<TrustPage />);
    const log = renderToStaticMarkup(<CorrectionsPage />);
    expect(trust).toContain('href="/trust/corrections"');
    expect(trust).toContain("Spotted something wrong?");
    expect(log).toContain('href="/trust"');
    expect(trust + log).not.toMatch(/48[\s-]*hours?|our promise/i);
    expect(checkRenderedClaims("/trust", trust.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
    expect(checkRenderedClaims("/trust/corrections", log.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
  });

  it("distinguishes an empty queue from evidence that sources are unchanged", () => {
    watch.lastRun = undefined;
    const report = renderToStaticMarkup(<ReportPage />);
    expect(report).not.toContain("No official source has changed");
    expect(report).toContain("No automated source check is recorded");
    expect(report).toContain("Open rechecks: 0");
  });

  it("reports a partial run even with no open rechecks, including the affected guide", () => {
    const path = `/guides/${getGuides()[0].slug}`;
    watch.lastRun = {
      on: "2026-12-12", total: 3, compared: 1, firstRecorded: 1, lastSuccessOn: "2026-12-05",
      failures: [{ url: "https://example.org/test", status: 503, pages: [path, "source:internal"] }],
    };
    const report = renderToStaticMarkup(<ReportPage />);
    expect(report).toContain("12 December 2026");
    expect(report).toContain("5 December 2026");
    expect(report).toContain("2 of 3");
    expect(report).toContain("Compared with earlier copies: 1");
    expect(report).toContain("Failed checks: 1");
    expect(report).toContain(`href="${path}"`);
    expect(report).not.toContain("source:internal");
    expect(checkRenderedClaims("/trust/report", report.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
  });

  it("lists affected public evidence cards without linking unpublished research or inventing a successful check", () => {
    const path = `/trust/evidence/${getEvidenceCards()[0].slug}`;
    watch.lastRun = { on: "2026-12-12", total: 1, compared: 0, firstRecorded: 0, lastSuccessOn: null,
      failures: [{ url: "https://example.org/test", status: 0, pages: [path] }] };
    rechecks.push({ pages: [path, "/research#src-example"] });
    const report = renderToStaticMarkup(<ReportPage />);
    expect(report).toContain("Open rechecks: 1");
    expect(report).toContain("Last check to reach every listed source: none recorded");
    expect(report.split(`href="${path}"`)).toHaveLength(2);
    expect(report).not.toContain("/research#src-example");
  });
});
