import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { START_NOW_VERSIONS, startNowWording, upgradeStartWording } from "../lib/checkout";
import { RENEWAL_GRACE_DAYS } from "../lib/billing/subscription";
import { runNotices } from "../lib/notices/job";
import type { Plan } from "../lib/pricing";
import { SQL_FILES } from "../scripts/local-stack/config.mjs";

const sql = readFileSync("supabase/migrations/kws_renewal_grace.sql", "utf8");

it("keeps the page wording and the database on the same number of days, and nothing later undoes it", () => {
  expect(sql).toContain(`w.paid_until + interval '${RENEWAL_GRACE_DAYS} days'`);
  const at = SQL_FILES.indexOf("supabase/migrations/kws_renewal_grace.sql"); expect(at).toBeGreaterThan(-1);
  const ours = [...sql.matchAll(/^create (?:or replace )?function (\w+)/gm)].map(match => match[1]); expect(ours).toHaveLength(4);
  for (const file of SQL_FILES.slice(at + 1)) for (const name of ours) {
    const later = readFileSync(file, "utf8").split(/^(?=create |drop )/m).filter(part => new RegExp(`function ${name}\\b`).test(part.split("\n")[0]));
    // Only the list of renewal notes may be written again, and it must still wait for the first payment attempt.
    for (const part of later) { expect(name, file).toBe("kwn_due_cooling_off"); expect(part, file).toContain("and kwn_renewal_note_ready("); }
  }
});

it.each(["family-year", "family-month", "plus-year"] as Plan[])("the database accepts the tick each %s buyer sees, and the earlier one", plan => {
  const line = [...sql.matchAll(new RegExp(`when '${plan}' then wording in \\('([^']+)', '([^']+)'\\)`, "g"))];
  const [december, january] = [new Date("2026-12-30T12:00:00Z"), new Date("2027-01-01T00:00:00Z")].map(at => startNowWording(at, plan));
  expect(line.map(m => m[2])).toEqual([december.version, january.version]);
  for (const tick of [december, january]) {
    expect(tick.label).toContain("it opens once my confirmation has reached me, or I have saved it, inside my 14 days to cancel");
    expect(tick.label).not.toContain("as soon as I pay");
    expect(START_NOW_VERSIONS[tick.version]).toBe(tick.label);
  }
  for (const [, earlier] of line) expect(START_NOW_VERSIONS[earlier]).toContain("it opens as soon as I pay");
  // An upgrade starts from an open membership, so its wording is unchanged.
  expect(upgradeStartWording(january ? new Date("2027-01-01T00:00:00Z") : new Date()).version).toBe("2027-01-01.1");
});

it("an evening run looks for renewal notes only", async () => {
  const rpc = vi.fn(async (_name: string) => ({ data: [], error: null }));
  await runNotices({ rpc } as never, null, { origin: "https://keepwise.uk", now: new Date("2027-02-10T21:00:00Z"), dryRun: true, only: "renewals" });
  expect(rpc.mock.calls.map(c => c[0])).toEqual(["kwn_due_cooling_off"]);
});
