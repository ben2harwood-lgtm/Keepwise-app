import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { checkHubRecords, checkLibrary, getHeldSources, getLibrarySourcesForChecks, getSources, G2_HELD_TERMS } from "../../lib/research/library";
import { HELD_TOPICS, TOPICS } from "../../lib/research/topics";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

const register = JSON.parse(fs.readFileSync("content/claims/register.json", "utf8")) as { claims: { id: string; wording: string; lines?: string[]; status: string; sources: string[] }[] };

describe("research hub records", () => {
  it("pass the hub record checks", () => {
    expect(checkHubRecords()).toEqual([]);
  });

  it("pass the library checks alongside digest sources, including drafts", () => {
    expect(checkLibrary().filter((p) => getLibrarySourcesForChecks().some((s) => p.startsWith(s.id)))).toEqual([]);
  });

  it("keeps held records out of the public sources", () => {
    const publicIds = new Set(getSources().map((s) => s.id));
    for (const s of getHeldSources()) expect(publicIds.has(s.id), s.id).toBe(false);
    for (const s of getLibrarySourcesForChecks()) {
      expect(s.topics?.some((t) => HELD_TOPICS.has(t)), s.id).toBe(false);
      for (const re of G2_HELD_TERMS) expect(re.test(JSON.stringify(s)), `${s.id} ${re}`).toBe(false);
    }
  });

  it("only ever records claims as pending Ben's own check", () => {
    for (const s of [...getLibrarySourcesForChecks(), ...getHeldSources()]) for (const c of s.claims) expect(c.ben, c.id).toBeNull();
  });

  it("registers every public sentence as a pending claim in the claims register", () => {
    const registered = new Set(register.claims.flatMap((c) => [c.wording, ...(c.lines ?? [])]));
    for (const s of getLibrarySourcesForChecks()) {
      const suggestion = s.keepwiseSuggestion;
      if (suggestion) {
        const entry = register.claims.find((c) => c.wording === s.headline);
        // Waiting for Ben with no approval recorded, or approved by a named approver on a real date.
        expect(waitingUntouchedOrApproved(entry as never), s.id).toBe(true);
        expect(entry?.lines, s.id).toContain(suggestion);
      }
      for (const sentence of [s.headline!, ...s.claims.map((c) => c.statement), ...(s.caveats ?? [])]) {
        expect(registered.has(sentence), `${s.id}: "${sentence}"`).toBe(true);
      }
    }
  });

  it("covers every public topic with at least one record", () => {
    const covered = new Set(getLibrarySourcesForChecks().flatMap((s) => s.topics ?? []));
    const missing = TOPICS.filter((t) => !HELD_TOPICS.has(t.id) && !covered.has(t.id)).map((t) => t.id);
    expect(missing).toEqual([]);
  });
});
