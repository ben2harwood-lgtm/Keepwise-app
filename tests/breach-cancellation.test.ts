import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { refundRight } from "../lib/billing/subscription";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const initial = {
  subscription: "sub_one", renewal: false, invoice: "in_first", liableAt: "2027-01-01T10:00:00Z", amountPence: 7900,
  paymentId: "pi_first", paidAt: "2027-01-02T10:00:00Z", refundedPence: 0,
  cooling: "on-time", reminderRequired: false,
};
function renewal(month: string) {
  const liableAt = `2027-${month}-01T10:00:00Z`;
  return { ...initial, renewal: true, invoice: "in_" + month, paymentId: "pi_" + month,
    liableAt, paidAt: liableAt, amountPence: 1100, cooling: "none", reminderRequired: month === "07" };
}
const july = renewal("07");
const august = renewal("08");
const september = { ...renewal("09"), paidAt: null, paymentId: null };
const missed = { id: "missed", kind: "reminder-omitted", invoice: july.invoice, evidence: "notice-83" };
const base = {
  caseId: "case-1", subscription: "sub_one", formedAt: initial.liableAt,
  notifiedAt: "2027-09-21T23:15:00Z", channel: "email", notificationRef: "mail-25",
  invoices: [initial, july, august, september], breaches: [missed],
};

function run(input: unknown, dir = mkdtempSync(join(tmpdir(), "kw-breach-"))) {
  dirs.push(dir);
  const source = join(dir, "case.json");
  const file = join(dir, "record.json");
  writeFileSync(source, JSON.stringify(input));
  const result = spawnSync(process.execPath, ["scripts/breach-cancellation.mjs", source, file], { encoding: "utf8" });
  return { ...result, file, dir };
}

function assess(changes: object = {}) {
  const result = run({ ...base, ...changes });
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(readFileSync(result.file, "utf8"));
}

it("runs the documented annual support case and records the promised calculation", () => {
  const example = readFileSync("docs/launch/BREACH_CANCELLATION.md", "utf8").split("```json")[1].split("```")[0];
  expect(assess(JSON.parse(example))).toMatchObject({
    refundBy: "2028-03-05",
    selected: { id: "missed", relevantDate: "2028-01-05", lastDay: "2029-01-05",
      payments: [{ invoice: "in_year2", refundPence: 9900 }] },
  });
});

it("records a listed breach beyond self-service, all affected liabilities and the UK refund deadline", () => {
  const paidAt = new Date(july.paidAt);
  expect(refundRight({ paidAt, cancelInfoAt: paidAt, refunded: false, renewal: true }, new Date(base.notifiedAt))).toBeNull();
  const record = assess({ invoices: [{ ...initial, paidAt: august.paidAt }, july, august, september] });
  expect(record.input).toMatchObject({ subscription: "sub_one", notifiedAt: base.notifiedAt, breaches: [missed] });
  expect(record).toMatchObject({
    cancelAt: base.notifiedAt, acknowledgeBy: "2027-09-22T23:15:00.000Z", refundBy: "2027-10-06",
    selected: { id: "missed", relevantDate: "2027-07-01", lastDay: "2028-07-01",
      liabilityPence: 3300, refundPence: 2200, voidPence: 1100,
      payments: [
        { invoice: "in_07", paymentId: "pi_07", refundPence: 1100 },
        { invoice: "in_08", paymentId: "pi_08", refundPence: 1100 },
        { invoice: "in_09", voidPence: 1100 },
      ] },
  });
});

it("uses the original notification through the last UK instant, including leap years, independently of processing time", () => {
  const leap = { ...july, liableAt: "2028-02-29T09:00:00Z", paidAt: "2028-03-02T10:00:00Z" };
  const invoices = [initial, leap];
  expect(assess({ invoices, notifiedAt: "2029-02-28T23:59:59Z" }).selected.lastDay).toBe("2029-02-28");
  expect(assess({ invoices, notifiedAt: "2029-03-01T00:00:00Z" })).toMatchObject({
    selected: null, remedies: expect.arrayContaining([expect.objectContaining({ id: "missed", status: "expired" })]),
  });
  expect(assess({ notifiedAt: "2028-07-01T22:59:59Z" }).selected.id).toBe("missed");
  expect(assess({ notifiedAt: "2028-07-01T23:00:00Z" }).selected).toBeNull();
});

it("keeps cancellation open for an unlisted failure and requires evidence of additional liability for repayment", () => {
  const exit = { id: "exit", kind: "exit", attemptedAt: "2027-07-02T09:00:00Z", evidence: "attempt-1" };
  expect(assess({ breaches: [exit] })).toMatchObject({
    cancelAt: base.notifiedAt, selected: { id: "exit", status: "needs-evidence", refundPence: 0, relevantDate: "2027-08-01" },
  });
  const additional = { invoice: august.invoice, evidence: "would-have-ended-12" };
  expect(assess({ breaches: [{ ...exit, additional }] }).selected).toMatchObject({ refundPence: 1100, voidPence: 1100 });
  expect(assess({ breaches: [{ ...missed, kind: "reminder-other" }] }).selected.status).toBe("needs-evidence");
  expect(assess({ breaches: [{ ...missed, kind: "reminder-incomplete" }] }).selected.refundPence).toBe(2200);
});

it("compares relief including unpaid sums, respects a documented choice and applies a supported delay finding only to that breach", () => {
  const key = { id: "terms", kind: "key-listed", evidence: "checkout-1",
    delay: { through: august.liableAt, evidence: "assessment-27" } };
  const period = { id: "period", kind: "unreasonable-period", evidence: "checkout-2" };
  const invoices = [initial, { ...renewal("02"), amountPence: 500 }, july, august, september];
  const breaches = [key, period];
  const record = assess({ breaches, invoices });
  expect(record.selected).toMatchObject({ id: "period", relevantDate: "2027-07-01", liabilityPence: 3300, refundPence: 2200 });
  const choice = { id: "terms", evidence: "mail-26" };
  expect(assess({ breaches, invoices, choice }).selected).toMatchObject({
    id: "terms", relevantDate: "2027-02-01", liabilityPence: 2700, refundPence: 2700,
  });
});

it("prefers an unrefunded 1100p remedy over the 100p left on a 9900p invoice", () => {
  const record = assess({
    invoices: [initial, { ...july, amountPence: 9900, refundedPence: 9800 }, { ...august, cooling: "missing" }],
    breaches: [{ ...missed, delay: { through: july.liableAt, evidence: "assessment-27" } }],
  });
  expect(record.remedies).toContainEqual(expect.objectContaining({ id: "missed", liabilityPence: 9900, refundPence: 100 }));
  expect(record.selected).toMatchObject({ id: "cooling:in_08", refundPence: 1100 });
});

it("compares extended initial and qualifying renewal cooling-off across invoices without stacking remedies", () => {
  const invoices = [{ ...initial, cooling: "missing" }, july, { ...august, cooling: "missing" }, september];
  expect(assess({ invoices }).selected).toMatchObject({ id: "cooling:in_first", refundPence: 10100, voidPence: 1100 });
  invoices[0].cooling = "2027-09-08T09:00:00Z"; // Last day 21 September, notification on the 22nd UK time.
  expect(assess({ invoices }).selected.id).toBe("missed");
  expect(assess({ invoices, breaches: [] }).selected).toMatchObject({ id: "cooling:in_08", refundPence: 1100, voidPence: 1100 });
});

it("does not pay twice, includes late collection and separates charges arising after cancellation", () => {
  const invoices = [initial, { ...july, refundedPence: 1100 }, { ...august, refundedPence: 75 },
    { ...renewal("09"), paidAt: "2027-09-23T12:00:00Z" }, renewal("10")];
  expect(assess({ invoices })).toMatchObject({
    selected: { refundPence: 2125, liabilityPence: 3300 },
    afterCancellation: [{ invoice: "in_10", refundPence: 1100 }],
  });
});

it("routes older contracts for separate review and permits cancellation before a first renewal without invented refunds", () => {
  expect(assess({ formedAt: "2026-12-31T23:59:59Z" })).toMatchObject({ selected: null, status: "pre-commencement" });
  expect(assess({ invoices: [initial], breaches: [{ kind: "key-other", id: "key", evidence: "terms-22" }] }))
    .toMatchObject({ cancelAt: base.notifiedAt, selected: { relevantDate: null, refundPence: 0 } });
});

it("saves private evidence once and never overwrites an earlier decision", () => {
  const first = run(base);
  expect(first.status, first.stderr).toBe(0);
  expect(statSync(first.file).mode & 0o777).toBe(0o600);
  expect(first.stdout).not.toContain("sub_one");
  const original = readFileSync(first.file, "utf8");
  expect(run({ ...base, caseId: "case-2" }, first.dir).status).not.toBe(0);
  expect(readFileSync(first.file, "utf8")).toBe(original);
});

it.each([
  { invoices: [initial, { ...july, subscription: "sub_two" }] },
  { invoices: [july, august] },
  { invoices: [initial, july, july] },
  { invoices: [initial, july, { ...august, paymentId: july.paymentId }] },
  { invoices: [initial, { ...july, refundedPence: 1101 }] },
  { invoices: [initial, { ...july, amountPence: 10.5 }] },
  { notifiedAt: "2027-02-30T00:00:00Z" },
  { breaches: [{ ...missed, invoice: "in_08" }] },
  { breaches: [{ ...missed, kind: "other" }] },
  { breaches: [{ ...missed, kind: "reminder-other", additional: { invoice: "in_first", evidence: "bad" } }] },
  { choice: { id: "cooling:in_first", evidence: "mail-26" } },
  { choice: { id: "missed" } },
])("rejects ambiguous or unsafe case input %# without printing private data", change => {
  const result = run({ ...base, ...change });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Check");
  expect(result.stderr).not.toContain(base.subscription);
  expect(() => statSync(result.file)).toThrow();
});
