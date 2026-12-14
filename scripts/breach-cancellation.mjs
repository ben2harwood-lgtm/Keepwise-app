// Ben's offline SCR assessment for one membership. See docs/launch/BREACH_CANCELLATION.md.
// No provider credentials, network calls or self-service refund gate.
import { readFileSync, writeFileSync } from "node:fs";
import { cancelDeadlines, DMCC_SUBSCRIPTIONS_START } from "../lib/billing/subscription.ts";
import { addDays, ukDate } from "../lib/billing/uk-days.mjs";

class CaseError extends Error {}
function check(condition, field) {
  if (!condition) throw new CaseError(`Check ${field}.`);
}

const reference = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);

function instant(value) {
  check(typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value.slice(0, 19)), "UTC timestamp");
  return Date.parse(value);
}

function validate(input) {
  const { caseId, subscription, notificationRef, channel, invoices, breaches } = input;
  check([caseId, subscription, notificationRef].every(reference), "case, subscription and notification references");
  check(["online", "email", "post", "other"].includes(channel), "notification channel");
  const formed = instant(input.formedAt);
  check(instant(input.notifiedAt) >= formed, "notification before formation");
  check(Array.isArray(breaches) && Array.isArray(invoices) && invoices.length, "breaches and invoice history");
  const seen = new Set();
  let total = 0;
  let previous = formed - 1;
  for (const row of invoices) {
    const { invoice, liableAt, paidAt, paymentId, amountPence, refundedPence, cooling } = row;
    check(row.subscription === subscription && row.renewal === (row !== invoices[0]), "subscription and first invoice");
    check(reference(invoice) && !seen.has(invoice), "unique invoice");
    seen.add(invoice);
    const liability = instant(liableAt);
    check(liability > previous, "liability order (first invoice then renewals)");
    previous = liability;
    check(Number.isSafeInteger(amountPence) && amountPence > 0, "amount in pence");
    total += amountPence;
    check(Number.isSafeInteger(total), "invoice total");
    check(Number.isSafeInteger(refundedPence) && refundedPence >= 0 && refundedPence <= amountPence, "refund in pence");
    if (paidAt === null) {
      check(paymentId === null && refundedPence === 0, "unpaid invoice");
    } else {
      check(instant(paidAt) >= formed && reference(paymentId) && !seen.has(paymentId), "payment and unique reference");
      seen.add(paymentId);
    }
    check(typeof row.reminderRequired === "boolean", "reminder duty");
    if (!row.renewal) check(!row.reminderRequired && cooling !== "none", "initial invoice");
    if (!["none", "on-time", "missing"].includes(cooling)) {
      check(instant(cooling) >= (row.renewal ? liability : formed), "correction timestamp");
    }
  }
}

// SCR 23 and Schedule. An omitted notice and an incomplete notice are listed.
// A different breach of the reminder duty needs its own additional-liability evidence.
function breachBasis(breach, renewals, input) {
  switch (breach.kind) {
    case "key-listed":
    case "key-other":
      return { anchor: renewals[0], listed: breach.kind === "key-listed" };
    case "reminder-omitted":
    case "reminder-incomplete":
    case "reminder-other": {
      const anchor = renewals.find(row => row.invoice === breach.invoice);
      check(anchor?.reminderRequired, "renewal requiring the reminder");
      return { anchor, listed: breach.kind !== "reminder-other" };
    }
    case "unreasonable-period":
      return { anchor: renewals.find(row => row.reminderRequired), listed: true };
    case "exit": {
      const attempted = instant(breach.attemptedAt);
      check(attempted >= instant(input.formedAt) && attempted <= instant(input.notifiedAt), "exit attempt");
      return { anchor: renewals.find(row => instant(row.liableAt) > attempted), listed: false };
    }
    default: throw new CaseError("Check breach kind.");
  }
}

function payment(row) {
  const { invoice, paymentId, amountPence, refundedPence } = row;
  return { invoice, paymentId, amountPence, refundPence: paymentId ? amountPence - refundedPence : 0,
    voidPence: paymentId ? 0 : amountPence };
}

// Compare the liability extinguished, including unpaid invoices. Show only the remaining money to send.
function remedy(details, rows) {
  const payments = rows.map(payment);
  const sum = field => payments.reduce((total, row) => total + row[field], 0);
  return { ...details, payments, liabilityPence: sum("amountPence"), refundPence: sum("refundPence"), voidPence: sum("voidPence") };
}

function breachRemedy(breach, input) {
  const { id, evidence, additional, delay } = breach;
  check(reference(id) && reference(evidence), "breach ID and evidence");
  const { anchor, listed } = breachBasis(breach, input.invoices.slice(1), input);
  const end = instant(input.notifiedAt);
  const relevantDate = anchor ? ukDate(new Date(anchor.liableAt)) : null;
  // SCR 24: twelve months starting the following UK day. UTC calendar overflow
  // takes a 29 February start to 1 March in the following non-leap year.
  let lastDay = null;
  if (relevantDate) {
    const start = new Date(addDays(relevantDate, 1));
    start.setUTCFullYear(start.getUTCFullYear() + 1);
    lastDay = addDays(start.toISOString().slice(0, 10), -1);
  }
  const details = { id, listed, relevantDate, lastDay };
  if (lastDay && ukDate(new Date(end)) > lastDay) return remedy({ ...details, status: "expired" }, []);
  // Cancellation itself does not depend on qualifying for a repayment (SCR 25).
  if (!anchor || instant(anchor.liableAt) > end) return remedy({ ...details, status: "before-renewal" }, []);
  const affected = input.invoices.filter(row => ukDate(new Date(row.liableAt)) >= relevantDate && instant(row.liableAt) <= end);
  if (!listed && !additional) return remedy({ ...details, status: "needs-evidence" }, []);
  if (!listed) {
    check(reference(additional.evidence) && affected.some(row => row.invoice === additional.invoice), "additional liability and evidence");
  }
  // SCR 27: never infer unreasonable delay from elapsed time.
  const through = delay ? instant(delay.through) : end;
  if (delay) check(reference(delay.evidence) && through >= instant(anchor.liableAt) && through <= end, "delay finding");
  return remedy({ ...details, status: "available" }, affected.filter(row => instant(row.liableAt) <= through));
}

function coolingRemedies(input) {
  const remedies = [];
  const end = instant(input.notifiedAt);
  for (const row of input.invoices) {
    if (row.cooling === "none" || instant(row.liableAt) > end) continue;
    const { renewal } = row;
    // Use only the statutory clock, anchored to formation or qualifying liability.
    // A correction is a verified compliant notice, not a payment or delivery event.
    const trigger = new Date(renewal ? row.liableAt : input.formedAt);
    const info = row.cooling === "on-time" ? trigger : row.cooling === "missing" ? null : new Date(row.cooling);
    const { statutory } = cancelDeadlines({ paidAt: trigger, renewal, cancelInfoAt: info });
    const open = end < statutory.getTime();
    const rows = input.invoices.filter(item => instant(item.liableAt) >= instant(row.liableAt) && instant(item.liableAt) <= end);
    remedies.push(remedy({ id: "cooling:" + row.invoice, status: open ? "available" : "expired",
      relevantDate: ukDate(trigger), lastDay: ukDate(new Date(statutory.getTime() - 1)) }, open ? rows : []));
  }
  return remedies;
}

function assess(input) {
  validate(input);
  const { formedAt, notifiedAt, invoices, breaches, choice } = input;
  if (ukDate(new Date(formedAt)) < DMCC_SUBSCRIPTIONS_START) return { status: "pre-commencement", selected: null };
  const remedies = [...breaches.map(breach => breachRemedy(breach, input)), ...coolingRemedies(input)];
  check(new Set(remedies.map(item => item.id)).size === remedies.length, "unique remedy IDs");
  const options = remedies.filter(item => item.status !== "expired");
  // SCR 28 and 31: choose one remedy. Keep the other calculations for audit.
  const remainingPence = item => item.refundPence + item.voidPence;
  options.sort((a, b) => remainingPence(b) - remainingPence(a) || b.refundPence - a.refundPence);
  const selected = choice ? options.find(item => item.id === choice.id) : options[0];
  if (choice) check(reference(choice.evidence) && selected, "customer choice and evidence");
  if (!selected) return { status: "review-other-rights", remedies, selected: null };
  const afterCancellation = invoices.filter(row => instant(row.liableAt) > instant(notifiedAt)).map(payment);
  return { status: options.some(item => item.status === "needs-evidence") ? "review-evidence" : "action-required",
    // Use the tighter 24-hour operational target for every channel.
    cancelAt: notifiedAt, acknowledgeBy: new Date(instant(notifiedAt) + 86_400_000).toISOString(),
    refundBy: addDays(ukDate(new Date(notifiedAt)), 14),
    remedies, selected, afterCancellation };
}

try {
  const [, , source, destination] = process.argv;
  check(source && destination, "usage: node scripts/breach-cancellation.mjs case.json new-record.json");
  const input = JSON.parse(readFileSync(source, "utf8"));
  const record = { recordedAt: new Date().toISOString(), input, ...assess(input) };
  writeFileSync(destination, JSON.stringify(record, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log(`Assessment saved (${record.status}). Check the private record and runbook. No provider actions taken.`);
} catch (error) {
  console.error(error instanceof CaseError ? error.message : "Check case JSON and paths. Output must be a new file.");
  process.exitCode = 1;
}
