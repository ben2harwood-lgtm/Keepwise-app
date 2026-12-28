import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { FIRST_HOUR_LINES } from "../../../lib/safety/help-page-lines";
import { describe, expect, it } from "vitest";
import { parseSourceRecord } from "../../../contracts/source";
import { parseWorkflow } from "../../../contracts/workflow";
import { createCatalogue, listCapabilities } from "../../../features/_shell/catalogue";
import { breachChoices, sources } from "../../../features/account-guidance/preview";
import { manifest } from "../../../features/account-guidance/manifest";
import { emptyReadiness, readSlice } from "../../../features/account-guidance/state";
import { AccountGuidance } from "../../../features/account-guidance/ui/account-guidance";
import breach from "../../../content/workflows/account-guidance/breach-to-repair.json";
import { emptyBackup, parseBackup } from "../../../lib/member/state";

const schema = {
  lessonKeys: [], tools: [], practice: [], phoneStepKeys: [],
  sliceReaders: { "account-guidance": readSlice },
};

describe("W33 sign-in and account readiness", () => {
  it("keeps the registration preview-only and covers four capabilities in its editorial records", () => {
    const catalogue = createCatalogue([{ directory: manifest.slug, manifest }]);
    expect(listCapabilities(catalogue, false)).toEqual([]);
    expect(listCapabilities(catalogue, true)).toEqual([manifest]);
    const directory = new URL("../../../content/workflows/account-guidance/", import.meta.url);
    const workflows = readdirSync(directory).map((name) => parseWorkflow(JSON.parse(readFileSync(new URL(name, directory), "utf8"))));
    expect(workflows.map((item) => item?.capabilityId).sort()).toEqual(["KW032", "KW033", "KW034", "KW035"]);
    expect(workflows.filter((item) => item?.status === "held").map((item) => item?.capabilityId)).toEqual(["KW032"]);
  });

  it("keeps an unclear or contact-only notice separate from password exposure", () => {
    const result = Object.fromEntries(breach.steps.map(({ id, guidance, completion }) => [id, { guidance, completion }]));
    expect(result.password.guidance).toMatch(/If it was reused/);
    expect(result.contact.guidance).toMatch(/unexpected messages/);
    expect(result.contact.guidance).not.toMatch(/password/i);
    expect(result.unknown.completion).toBe("needs-confirmation");
    expect(result.activity.guidance).toMatch(/does not establish access/);
    expect(breachChoices.find(({ id }) => id === "password")?.result).toMatch(/replacing the exposed password/);
    expect(breachChoices.find(({ id }) => id === "contact")?.result).not.toMatch(/password/i);
  });

  it("keeps preview links and dates aligned with the versioned official sources", () => {
    const directory = new URL("../../../content/sources/account-guidance/", import.meta.url);
    const records = manifest.sourceIds.map((id) => parseSourceRecord(JSON.parse(readFileSync(new URL(id + ".json", directory), "utf8"))));
    expect(records.map((source) => [source?.url, source?.consulted]).sort()).toEqual(
      Object.values(sources).map((source) => [source.url, source.consulted]).sort(),
    );
  });

  it("only accepts readiness choices and a broad storage category through the shared backup reader", () => {
    const readiness = { ...emptyReadiness, instructionsLocation: "locked-storage" as const };
    const backup = emptyBackup(schema);
    if (backup.version !== 2) throw new Error("Expected registered slices");
    backup.member.slices[manifest.slug] = readiness;
    expect(parseBackup(backup, schema)).toEqual(backup);
    expect(readSlice({ ...readiness, recoveryEmail: "fiction@example.invalid" })).toBeNull();
    expect(readSlice({ ...readiness, instructionsLocation: "top drawer" })).toBeNull();
    expect(readSlice({ ...readiness, recoveryMethod: "123456" })).toBeNull();
    const accessor = Object.defineProperty({ ...readiness }, "instructionsLocation", {
      enumerable: true, get() { throw new Error("Accessors must not run"); },
    });
    expect(readSlice(accessor)).toBeNull();
  });

  it("renders only structured inputs and an official source link", () => {
    const html = renderToStaticMarkup(<AccountGuidance schema={schema} />);
    expect(html).toContain("Practice ticks");
    expect(html).toContain("Google’s recovery options");
    expect(html).toContain("Source checked");
    expect(html).toContain('href="/guides/hacked-account-or-lost-phone"');
    expect(html).toContain('class="button button-secondary"');
    expect(html).not.toContain("private browser profile");
    expect(html).not.toMatch(/style="/);
    expect(html).not.toMatch(/<form|<textarea|type="(?:text|email|password|file)"/);
  });

  it("puts the shared abuse question and its helplines before any breach, password, recovery or app step", () => {
    const html = renderToStaticMarkup(<AccountGuidance schema={schema} />).replace(/&#x27;/g, "'");
    const watched = html.indexOf(FIRST_HOUR_LINES.WATCHED);
    expect(watched).toBeGreaterThan(-1);
    expect(html.indexOf(FIRST_HOUR_LINES.ABUSE_LINES)).toBeGreaterThan(watched);
    expect(html.indexOf("Breach notice practice")).toBeGreaterThan(html.indexOf(FIRST_HOUR_LINES.ABUSE_LINES));
    expect(html).toContain("Source checked <time dateTime=\"2026-11-27\">27 November 2026</time>");
  });
});
