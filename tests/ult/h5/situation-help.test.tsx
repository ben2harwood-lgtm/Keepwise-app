import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseSourceRecord } from "../../../contracts/source";
import { parseWorkflow } from "../../../contracts/workflow";
import { createCatalogue, listCapabilities } from "../../../features/_shell/catalogue";
import { manifest } from "../../../features/situation-help/manifest";
import { accountRoutes, bankGuidance, deviceRoutes, followUpRoutes, fraudRoutes } from "../../../features/situation-help/routes";
import { updateTask } from "../../../features/situation-help/tasks";
import SituationHelpScreen from "../../../features/situation-help/ui";

describe("W34 help by situation", () => {
  it("keeps preview dark and consequential or specialist workflows held", () => {
    const catalogue = createCatalogue([{ directory: manifest.slug, manifest }]);
    expect(listCapabilities(catalogue, false)).toEqual([]);
    expect(listCapabilities(catalogue, true)).toEqual([manifest]);
    const directory = new URL("../../../content/workflows/situation-help/", import.meta.url);
    const workflows = readdirSync(directory).map((name) => parseWorkflow(JSON.parse(readFileSync(new URL(name, directory), "utf8"))));
    expect(workflows.map((item) => item?.capabilityId).sort()).toEqual(
      ["KW072", "KW073", "KW074", "KW075", "KW076", "KW077", "KW078"],
    );
    expect(workflows.filter((item) => item?.status === "held").map((item) => item?.capabilityId).sort())
      .toEqual(["KW073", "KW074", "KW075", "KW076", "KW078"]);
  });

  it("uses distinct official account and device routes", () => {
    expect(accountRoutes["google-locked-out"].url).not.toBe(accountRoutes["google-signed-in"].url);
    expect(new URL(accountRoutes.apple.url).hostname).toBe("support.apple.com");
    expect(new URL(deviceRoutes.apple.url).hostname).toBe("support.apple.com");
    expect(new URL(deviceRoutes.android.url).hostname).toBe("support.google.com");
  });

  it("distinguishes UK money reports from message reporting and avoids guessing a region", () => {
    expect(fraudRoutes("scotland", "money").map(({ url }) => new URL(url).hostname)).toEqual(["www.scotland.police.uk"]);
    expect(fraudRoutes("england-wales-ni", "money").map(({ url }) => new URL(url).hostname)).toEqual(["www.reportfraud.police.uk"]);
    expect(fraudRoutes("scotland", "message").map(({ url }) => new URL(url).hostname)).toEqual(["www.gov.uk"]);
    expect(fraudRoutes("", "money")).toEqual([]);
    expect(fraudRoutes("outside-uk", "message")).toEqual([]);
  });

  it("keeps preview links and dates aligned with the versioned official sources", () => {
    const directory = new URL("../../../content/sources/situation-help/", import.meta.url);
    const records = manifest.sourceIds.map((id) => parseSourceRecord(JSON.parse(readFileSync(new URL(id + ".json", directory), "utf8"))));
    const links = [
      ...Object.values(accountRoutes), ...Object.values(deviceRoutes), bankGuidance, ...followUpRoutes,
      ...fraudRoutes("scotland", "message"), ...fraudRoutes("scotland", "money"), ...fraudRoutes("england-wales-ni", "money"),
    ];
    expect(records.map((source) => source && source.url + source.consulted).sort()).toEqual(
      Array.from(new Set(links.map((link) => link.url + link.consulted))).sort(),
    );
  });

  it("updates only selected tasks and permits valid or blank dates", () => {
    const initial = { recheck: { date: "", complete: false } };
    expect(updateTask(initial, "official-contact", { complete: true })).toBe(initial);
    expect(updateTask(initial, "recheck", { date: "2026-02-29" })).toBe(initial);
    expect(updateTask(initial, "recheck", { date: "arbitrary text" })).toBe(initial);
    const dated = updateTask(initial, "recheck", { date: "2028-02-29" });
    expect(updateTask(dated, "recheck", { complete: true }).recheck).toEqual({ date: "2028-02-29", complete: true });
    expect(updateTask(dated, "recheck", { date: "" })).toEqual(initial);
  });

  it("links the existing emergency signpost and renders only official resources and practice controls", () => {
    const html = renderToStaticMarkup(<SituationHelpScreen />);
    expect(html).toContain('href="/emergency"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain("Clear practice tasks");
    expect(html).not.toMatch(/<form|<textarea|type="(?:text|email|password|file)"|ceop\.police|childline\.org/);
  });
});
