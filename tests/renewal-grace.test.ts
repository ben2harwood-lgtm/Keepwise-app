import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { claimSignedOff } from "../lib/trust/claims";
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
    const later = readFileSync(file, "utf8").split(/^(?=create )/m).filter(part => new RegExp(`^create .*function ${name}\\b`).test(part.split("\n")[0]));
    // Only two may be written again: the list of renewal notes, which must still wait for the first payment attempt, and the
    // ticks, which must still accept every earlier one.
    for (const part of later) {
      expect(["kwn_due_cooling_off", "kwn_start_wording_fits"], file).toContain(name);
      const kept = name === "kwn_due_cooling_off" ? ["and kwn_renewal_note_ready("] : sql.split(`function ${name}`)[1].split("$$;")[0].match(/'20\d\d-\d\d-\d\d(\.\d+)?'/g)!;
      for (const text of kept) expect(part, file).toContain(text);
    }
  }
});

it.each(["family-year", "family-month", "plus-year"] as Plan[])("the database accepts the tick each %s buyer sees, and the earlier one", plan => {
  const line = [...sql.matchAll(new RegExp(`when '${plan}' then wording in \\('([^']+)', '([^']+)'\\)`, "g"))];
  const [december, january] = [new Date("2026-12-30T12:00:00Z"), new Date("2027-01-01T00:00:00Z")].map(at => startNowWording(at, plan));
  // The ticks of 22 December, kept in kws_renewal_grace.sql and never sold.
  const earlier = line.map(m => m[2]);
  {
    // The ticks of 28 December. The database's last definition of kwn_start_wording_fits (in SQL_FILES order) must
    // accept them as the newest of each period, and still every earlier one, so a buyer is never refused for what they ticked.
    const last = SQL_FILES.map(file => readFileSync(file, "utf8")).flatMap(text => text.split(/^(?=create )/m))
      .filter(part => /^create (?:or replace )?function kwn_start_wording_fits\b/.test(part)).at(-1)!;
    const lists = [...last.matchAll(new RegExp(`when '${plan}' then wording in \\(([^)]*)\\)`, "g"))].map(m => m[1].match(/'([^']+)'/g)!.map(v => v.slice(1, -1)));
    expect(lists).toHaveLength(2);
    expect(lists.map(list => list.at(-1))).toEqual([december.version, january.version]);
    for (const [i, version] of earlier.entries()) expect(lists[i]).toContain(version);
    for (const tick of [december, january]) {
      expect(tick.label).toContain("it opens when you record delivery of my confirmation email or I confirm that I have saved my copy");
      expect(tick.label).not.toMatch(/as soon as I pay|opens once my confirmation has reached me, or I have saved it, inside my 14 days/);
      expect(START_NOW_VERSIONS[tick.version]).toBe(tick.label);
    }
  }
  for (const [, earlier] of line) expect(START_NOW_VERSIONS[earlier]).toContain("it opens as soon as I pay");
  // An upgrade starts from an open membership and starts no legal period of its own, so from January it has its own tick.
  expect(upgradeStartWording(new Date("2027-01-01T00:00:00Z")).version).toBe("2027-01-01.12");
});

it("the upgrade tick promises our refund and claims no new legal right, and the database accepts it for an upgrade only (Astra roll-80 Q12 W8.1)", () => {
  const tick = upgradeStartWording(new Date("2027-01-01T00:00:00Z"));
  expect(tick.label).toContain("KeepWise promises a full refund of this upgrade if I cancel within 14 days of paying.");
  expect(tick.label).not.toMatch(/as soon as I pay|my 14 days/);
  expect(START_NOW_VERSIONS[tick.version]).toBe(tick.label);
  const last = SQL_FILES.map(file => readFileSync(file, "utf8")).flatMap(text => text.split(/^(?=create )/m))
    .filter(part => /^create (?:or replace )?function kwn_start_wording_fits\b/.test(part)).at(-1)!;
  expect(last).toContain(`when 'upgrade' then wording = '${tick.version}'`);
  expect(last.split(`'${tick.version}'`)).toHaveLength(2);
});

it("an evening run looks for renewal notes only", async () => {
  const rpc = vi.fn(async (_name: string) => ({ data: [], error: null }));
  await runNotices({ rpc } as never, null, { origin: "https://keepwise.uk", now: new Date("2027-02-10T21:00:00Z"), dryRun: true, only: "renewals" });
  expect(rpc.mock.calls.map(c => c[0])).toEqual(["kwn_due_cooling_off"]);
});
