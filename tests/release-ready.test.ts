import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { forTheRealSite, launchChecked } from "../scripts/release-ready.mjs";

const saved = (text: string) => { const note = join(mkdtempSync(join(tmpdir(), "kw-ready-")), "note.json"); writeFileSync(note, text); return note; };
const at = (note: string, commit = "abc", changes = "") => ({ note, commit: () => commit, changes: () => changes });

describe("a build for keepwise.uk needs every launch check to have passed", () => {
  it("takes only the exact commit and release that passed, with nothing changed since", () => {
    const note = saved('{"commit":"abc","release":"r1"}');
    expect(launchChecked("r1", at(note))).toBe(true);
    expect(launchChecked("r1", at(note, "abd"))).toBe(false);
    expect(launchChecked("r1", at(note, "abc", " M lib/holding.ts"))).toBe(false);
    expect(launchChecked("r0", at(note))).toBe(false);
    expect(launchChecked("r1", at("/nowhere/note.json"))).toBe(false);
    for (const text of ["", "{}", "null", '{"release":"r1"}']) expect(launchChecked("r1", at(saved(text))), text).toBe(false);
    expect(launchChecked("r1", { note, commit: () => { throw new Error("no git"); }, changes: () => "" })).toBe(false);
  });

  it("knows the real address however it is written", () => {
    for (const address of ["https://keepwise.uk", "https://KEEPWISE.UK/", "https://www.keepwise.uk", "https://keepwise.uk.:443"]) {
      expect(forTheRealSite({ APP_URL: address } as never), address).toBe(true);
      expect(forTheRealSite({ NEXT_PUBLIC_APP_URL: address } as never), address).toBe(true);
    }
    for (const address of ["", undefined, "keepwise", "https://notkeepwise.uk", "https://keepwise.uk.example", "http://localhost:3000"]) expect(forTheRealSite({ APP_URL: address } as never), String(address)).toBe(false);
  });

  it("stops a live build that hasn't passed", () => {
    const run = (extra: object) => spawnSync(process.execPath, ["--input-type=module", "-e",
      'import c from "./next.config.mjs"; try { await c("phase-production-build"); console.log("BUILT"); } catch (e) { console.log(e.message); }'],
    { encoding: "utf8", env: { ...process.env, KEEPWISE_RELEASE: "r1", APP_URL: "", NEXT_PUBLIC_APP_URL: "", KEEPWISE_PREVIEW: "", KEEPWISE_STUDY: "", LAUNCH_ALL: "", ...extra } }).stdout;
    // This copy can only have passed if someone ran the checks here on this very commit.
    if (!launchChecked("r1")) for (const name of ["APP_URL", "NEXT_PUBLIC_APP_URL"]) expect(run({ [name]: "https://keepwise.uk" })).toContain("hasn't passed every launch check");
    expect(execFileSync("git", ["check-ignore", ".release-ready.json"], { encoding: "utf8" }).trim()).toBe(".release-ready.json");
  });
});
