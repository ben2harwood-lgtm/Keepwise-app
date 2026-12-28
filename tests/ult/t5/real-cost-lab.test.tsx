import React from "react";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { capabilityVisible, createCatalogue } from "../../../features/_shell/catalogue";
import { generateCapabilityIndex } from "../../../features/_shell/generate-index.mjs";
import { bundleCost, bundles, items, parsePounds, pounds, trialCost, trials } from "../../../features/real-cost-lab/logic/cost";
import { manifest } from "../../../features/real-cost-lab/manifest";
import { cancellationRoutes } from "../../../features/real-cost-lab/sources";
import { maxCommitments, readSlice, sliceKey, type Commitment } from "../../../features/real-cost-lab/state";
import { PretendShop } from "../../../features/real-cost-lab/ui/pretend-shop";
import { getMemberSchema } from "../../../lib/member/content";
import { emptyBackup, parseBackupFile } from "../../../lib/member/state";

const sample: Commitment = {
  id: "1a34e678-1234-4321-a234-1234567890ab",
  category: "audio",
  billedBy: "apple",
  amount: 499,
  interval: "month",
  followUp: "2028-02-29",
  stage: "route-found",
};

describe("fictional costs in minor units", () => {
  it("covers the purchase with whole bundles and reports unused credits", () => {
    expect(bundleCost(items[0], bundles[0])).toEqual({ quantity: 2, subtotal: 698, creditsLeft: 150, total: 698 });
    expect(bundleCost(items[1], bundles[0])).toEqual({ quantity: 3, subtotal: 1047, creditsLeft: 0, total: 1047 });
  });

  it("keeps an unknown all-in total separate from the displayed bundle subtotal", () => {
    expect(bundleCost(items[0], bundles[1])).toEqual({ quantity: 1, subtotal: 699, creditsLeft: 300, total: null });
    expect(bundleCost(items[1], bundles[1])).toEqual({ quantity: 2, subtotal: 1398, creditsLeft: 600, total: null });
  });

  it("models explicitly selected periods, including no renewal charges and missing terms", () => {
    expect(trialCost(trials[0], 12)).toEqual({ subtotal: 5988, total: 5988 });
    expect(trialCost(trials[1], 3)).toEqual({ subtotal: 825, total: null });
    expect(trialCost(trials[2], 1)).toEqual({ subtotal: null, total: null });
    expect(trialCost(trials[2], 0)).toEqual({ subtotal: 0, total: 0 });
  });

  it("converts exact amounts without decimal multiplication or rounding oversized inputs", () => {
    expect(["0", "0.01", "2.5", "19.99", "9999.99"].map(parsePounds)).toEqual([0, 1, 250, 1999, 999999]);
    expect(pounds(105)).toBe("£1.05");
    for (const amount of ["-1", "1.005", "1e2", "1,00", "10000", "", "£4"]) expect(parsePounds(amount)).toBeNull();
  });
});

describe("subscription exit state", () => {
  it("keeps the four self-reported stages and an optional follow-up distinct", () => {
    const entries = [sample, { ...sample, id: "2a34e678-1234-4321-a234-1234567890ab", amount: null,
      followUp: null, interval: "unknown", stage: "uncertain" }];
    expect(readSlice({ commitments: entries })).toEqual({ commitments: entries });
    for (const stage of ["uncertain", "route-found", "request-made", "confirmation-seen"]) {
      expect(readSlice({ commitments: [{ ...sample, stage }] })).not.toBeNull();
    }
  });

  it("rejects malformed, duplicate, out-of-range and unrecognised import data", () => {
    for (const patch of [{ account: "sample" }, { providerUrl: "https://example.org" }, { id: "account123" },
      { stage: "cancelled" }, { amount: 10.2 }, { amount: 1_000_000 }, { billedBy: "arbitrary" },
      { followUp: "2027-02-29" }, { followUp: "2028-02-29T12:34:00" }]) {
      expect(readSlice({ commitments: [{ ...sample, ...patch }] })).toBeNull();
    }
    expect(readSlice({ commitments: [sample, sample] })).toBeNull();
    expect(readSlice({ commitments: Array(maxCommitments + 1).fill(sample) })).toBeNull();
    expect(readSlice({ commitments: [], notification: true })).toBeNull();
  });

  it("round-trips through the household backup reader and fails closed on extra fields", () => {
    const schema = { ...getMemberSchema(), sliceReaders: { [sliceKey]: readSlice } };
    const backup = emptyBackup(schema);
    const candidate = { ...backup, member: { ...backup.member, slices: { [sliceKey]: { commitments: [sample] } } } };
    expect(parseBackupFile(JSON.stringify(candidate), schema)).toEqual(candidate);
    const invalid = { ...candidate, member: { ...candidate.member, slices: { [sliceKey]: { commitments: [{ ...sample, card: "fictional" }] } } } };
    expect(parseBackupFile(JSON.stringify(invalid), schema)).toBeNull();
    expect(parseBackupFile(JSON.stringify(candidate), getMemberSchema())).toBeNull();
  });
});

it("registers the screen and its state reader only for preview", async () => {
  const entry = createCatalogue([{ directory: sliceKey, manifest }]).get(sliceKey);
  expect(entry?.manifest).toBeDefined();
  expect(capabilityVisible(manifest, false)).toBe(false);
  expect(capabilityVisible(manifest, true)).toBe(true);
  expect(manifest.sourceIds).toEqual(Object.values(cancellationRoutes).map((route) => route.id));
  expect(Object.values(cancellationRoutes).map((route) => new URL(route.url).hostname)).toEqual(["support.apple.com", "support.google.com"]);
  const directory = await mkdtemp(join(tmpdir(), "keepwise-cost-lab-"));
  const root = pathToFileURL(`${directory}/`);
  try {
    await mkdir(join(directory, "_shell"));
    await cp(join("features", sliceKey), join(directory, sliceKey), { recursive: true });
    const state = new URL("_shell/generated-state.ts", root);
    const screens = new URL("_shell/generated-screens.ts", root);
    expect(await readFile(await generateCapabilityIndex(root), "utf8")).not.toContain(sliceKey);
    expect(await readFile(state, "utf8")).not.toContain(sliceKey);
    expect(await readFile(screens, "utf8")).not.toContain(sliceKey);
    expect(await readFile(await generateCapabilityIndex(root, true), "utf8")).toContain(`directory: "${sliceKey}", manifest: manifest0, hasScreen: true`);
    expect(await readFile(screens, "utf8")).toContain("../real-cost-lab/ui");
    expect(await readFile(state, "utf8")).toContain("../real-cost-lab/state");
  } finally {
    await rm(directory, { recursive: true });
  }
});

it("exposes labelled controls and the initial calculations in rendered HTML", () => {
  const rendered = renderToStaticMarkup(<PretendShop />);
  expect(rendered).toContain("Work out the cost of game credits");
  expect(rendered).toContain("Paid billing periods to model");
  expect(rendered).toContain('role="status"');
  expect(rendered).toContain("£6.98");
  expect(rendered).toContain("£14.97");
});

it("is held by an adult and says so before the first control", async () => {
  expect(manifest.audience).toEqual(["adult"]);
  const { default: RealCostLabScreen } = await import("../../../features/real-cost-lab/ui");
  const html = renderToStaticMarkup(<RealCostLabScreen />);
  const line = html.indexOf("An adult runs this with a young person.");
  expect(line).toBeGreaterThanOrEqual(0);
  expect(line).toBeLessThan(html.indexOf("<select"));
});
