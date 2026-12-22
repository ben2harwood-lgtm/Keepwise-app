/**
 * One table of sharing problems (lib/sync/problems.ts): every code the browser or the server can end on has one
 * meaning and one line per screen, and a code that isn't in the table gets the couldn't-confirm line.
 * This fails when a code is thrown anywhere without a row, or a row is left for a code nothing throws.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_TAKEN, PROBLEMS, REFUSED, TRY_LATER, UNREACHED, asksToCheck, householdLine, sharingLine, type Problem } from "../../lib/sync/problems";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const code = /"([a-z]+(?:_[a-z]+)*)"/g;
const literals = (line: string) => [...line.matchAll(code)].map((m) => m[1]);

/** Every code the browser code throws or compares: string literals on any line that names SyncProblem or a reason. */
function browserCodes(): Set<string> {
  const found = new Set<string>();
  const files = readdirSync(join(process.cwd(), "lib/sync")).filter((f) => f.endsWith(".ts") && f !== "problems.ts").map((f) => `lib/sync/${f}`);
  for (const file of [...files, "components/sync/SharingApp.tsx", "components/sync/HouseholdSync.tsx"]) {
    const source = read(file);
    for (const line of source.split("\n")) {
      if (/SyncProblem\(|SyncProblem &&|const reason =|function stopCode/.test(line)) for (const c of literals(line)) found.add(c);
    }
  }
  // Literals that are not codes: the action names compared in the same lines.
  for (const notCode of ["synced", "leave", "pending", "active", "off", "removed", "confirm", "string", "boolean", "adult", "older", "starting", "done", "failed", "create", "decline"]) found.delete(notCode);
  return found;
}

/** Every code the server sends: the database codes it passes on and the route's own refusals. */
function serverCodes(): Set<string> {
  const found = new Set<string>();
  const server = read("lib/sync/server.ts");
  const known = /const KNOWN[^{]*\{([^}]*)\}/.exec(server)![1];
  for (const m of known.matchAll(/(sync_[a-z_]+):/g)) found.add(m[1]);
  for (const file of ["lib/sync/server.ts", "app/api/sync/route.ts"]) {
    for (const m of read(file).matchAll(/error: "([a-z_]+)"/g)) found.add(m[1]);
    for (const m of read(file).matchAll(/new SyncError\("([a-z_]+)"/g)) found.add(m[1]);
  }
  return found;
}

describe("the one table of sharing problems", () => {
  const thrown = new Set([...browserCodes(), ...serverCodes()]);

  it("has a row for every code thrown anywhere", () => {
    expect(thrown.size).toBeGreaterThan(30);
    const missing = [...thrown].filter((c) => !(c in PROBLEMS));
    expect(missing).toEqual([]);
  });

  it("has no row for a code nothing throws", () => {
    expect(Object.keys(PROBLEMS).filter((c) => !thrown.has(c))).toEqual([]);
  });

  it("gives every code one meaning and a line for the Sharing page", () => {
    for (const [name, row] of Object.entries(PROBLEMS)) {
      expect(row.means.length, name).toBeGreaterThan(10);
      expect(row.sharing.length, name).toBeGreaterThan(10);
    }
  });

  it("says the couldn't-confirm line for any code it doesn't know, never “nothing changed”", () => {
    expect(sharingLine("a_new_server_code")).toBe(UNREACHED);
    expect(sharingLine("")).toBe(UNREACHED);
    expect(sharingLine("toString")).toBe(UNREACHED);
    expect(householdLine("a_new_server_code")).toBe(TRY_LATER);
  });

  it("says “nothing changed” only for refusals made before anything was written", () => {
    const refusals = Object.entries(PROBLEMS).filter(([, row]) => row.sharing === REFUSED).map(([name]) => name).sort();
    expect(refusals).toEqual(["invalid", "invalid_request", "not_confirmed", "not_ready", "request_not_allowed", "stale_key", "sync_invalid", "sync_stale_epoch", "too_large"]);
    // A lost reply or a 5xx may have been stored: never "nothing changed".
    expect(PROBLEMS.sync_unavailable.sharing).toBe(UNREACHED);
    // Busy: nothing from the attempt was stored, and it says so without claiming the server couldn't be reached.
    expect(PROBLEMS.busy.sharing).not.toBe(UNREACHED);
  });

  it("promises a later try on the Household page only where a later sync can work", () => {
    const later = Object.entries(PROBLEMS as Record<string, Problem>).filter(([, row]) => row.household === TRY_LATER).map(([name]) => name).sort();
    expect(later).toEqual(["busy", "stale", "sync_slow_down", "sync_stale_epoch", "sync_unavailable"]);
    for (const lasting of ["not_sharing", "cleared_here", "record_rejected", "not_on_roster", "key_unverified", "wrong_household", "sync_paused", "sign_in_required", "too_large", "sync_not_member"]) {
      expect(householdLine(lasting), lasting).not.toBe(TRY_LATER);
      expect(householdLine(lasting), lasting).not.toContain("next time");
    }
    expect(PROBLEMS.invalid_request.household).toBe(NOT_TAKEN);
  });

  it("offers Check again with every line that asks for it", () => {
    expect(asksToCheck(UNREACHED)).toBe(true);
    expect(asksToCheck(REFUSED)).toBe(true);
    for (const row of Object.values(PROBLEMS) as { sharing: string }[]) {
      if (row.sharing.includes("Check again")) expect(asksToCheck(row.sharing), row.sharing).toBe(true);
    }
    const app = read("components/sync/SharingApp.tsx");
    expect(app).toContain("asksToCheck(message) || (status === null && signedIn && !stopped)");
    // Trying the server part of a stop again never looks afterwards, so it can't leave a line that points to Check again.
    expect(app).toMatch(/const retry = async \(\) => \{[\s\S]*?retryLeave[\s\S]*?\};/);
    expect(/const retry = async \(\) => \{[\s\S]*?\};/.exec(app)![0]).not.toContain("act(");
  });

  it("is the only place the screens take their problem lines from", () => {
    const app = read("components/sync/SharingApp.tsx");
    const sync = read("components/sync/HouseholdSync.tsx");
    expect(app).not.toContain("const PROBLEMS");
    expect(sync).not.toContain("const LASTING");
    expect(app).toContain("return sharingLine(code);");
    expect(sync).toContain("householdLine(failed)");
  });
});
