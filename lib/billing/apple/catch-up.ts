import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supportPlace } from "../../notices/job";
import type { EmailSender } from "../../notices/provider";
import type { RequestBudget } from "../../notices/request-budget";
import { isReviewRecord } from "../../auth/reviewer";
import { recordNotice, recordSubscription } from "./record";
import { NotSigned } from "./signed";
import { missedNotices, readNotice, readPayment, type AppleStore, type AppleWorld } from "./store";

const SECOND = 1000, HOUR = 3600 * SECOND, DAY = 24 * HOUR;
/** Apple keeps its list this long. A test one is kept 30 days. */
const KEPT: Record<AppleWorld, number> = { Production: 179 * DAY, Sandbox: 29 * DAY };
/** One that still can't be recorded after this long is no longer waited for here. Support is told, and its purchase is tried again daily. */
const GIVE_UP = 7 * DAY;
const SUPPORT = "hello@keepwise.uk";

/** Each is a kind in kwa_alerts. For support only, never shown to a member. */
const ALERTS: Record<string, string> = {
  paying_twice: "Paying twice: an Apple subscription as well as a web one, or two in one household",
  no_account: "Someone has an Apple purchase that was made with no account, and could not be given it automatically",
  unknown_account: "An Apple purchase names an account that no longer exists",
  not_recorded: "An Apple purchase could not be put on record in seven days, and is being tried again every day",
  history_gone: "The Apple check has not worked for so long that Apple no longer has some of its messages, so a payment may be missing",
  not_read: "Apple sent a message about a purchase that we could not read, so a payment may be missing",
  reviewer_charged: "Apple took a real payment on an app reviewer's account, and nothing was opened for it",
};
/** One mark for one message, the same each time it is read. Its own id when there is one, believed here only to tell two apart. */
const mark = (signed: string): string => {
  let id: unknown; try { id = JSON.parse(Buffer.from(signed.split(".")[1] ?? "", "base64url").toString("utf8"))?.notificationUUID; } catch { /* below */ }
  return createHash("sha256").update(typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id.toLowerCase() : signed).digest("hex").slice(0, 32);
};
export interface CatchUp { read: number; checked: number; failed: number; unfinished: boolean; told: number }

/**
 * Finds what we missed. First the messages Apple could not deliver, then how each running subscription stands today. It stops
 * before the host's limit on calls, and the next run carries on from there: a message is marked once dealt with, and those checked
 * longest ago come first. Works whether or not anything is on sale, because people who have paid stay members.
 */
export async function catchUp(db: SupabaseClient, store: AppleStore, sender: EmailSender | null, now: Date, budget: RequestBudget, fetcher: typeof fetch = fetch): Promise<CatchUp> {
  const result: CatchUp = { read: 0, checked: 0, failed: 0, unfinished: false, told: 0 };
  const tried = new Set<string>();
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(`apple_${name}`);
    return data as unknown;
  };
  // One subscription needs up to three calls: Apple, the record, and sending it to the back or noting it for support. The last eight are for the end of the run.
  const room = () => budget.room(3 + 8);
  // Messages also leave enough to ask which subscriptions are due and check three, so a long list after an outage never stops the daily check.
  const messageRoom = () => budget.room(3 + 8 + 10);

  const since = Date.parse(String(await call("kwa_read_to", { env: store.world }) ?? "")) || now.getTime() - 7 * DAY;
  const from = Math.max(since, now.getTime() - KEPT[store.world]);
  // Read in stretches of time, and the place moves on after each one. A stretch with more than a page in it is made shorter first,
  // so even a very long list is worked through over several runs instead of each run starting again at the same page.
  let start = from, span = now.getTime() - from, readTo = from, readPast = from, page: string | null = null, allRead = true, certain = true, held = false;
  const unread = new Set<string>();
  while (allRead && start < now.getTime()) {
    if (!messageRoom()) { allRead = false; break; }
    const end = Math.min(start + span, now.getTime());
    // Trouble with Apple's list never stops the daily check below.
    const found: { signed: string[]; next: string | null } | null = await missedNotices(store, start, end, page, fetcher).catch(() => null);
    if (!found) { result.failed += 1; allRead = false; break; }
    const messages = await Promise.all(found.signed.map(async signed => ({ signed, ...await readNotice(store, signed).then(n => ({ id: n.id, at: n.signed_at }), () => ({ id: null, at: null })) })));
    const ids = messages.flatMap(m => m.id ? [m.id] : []);
    const fresh = new Set(ids.length ? await call("kwa_unseen", { notes: ids }) as string[] : []);
    // A stretch about to be read again counts its unreadable ones then.
    const shorter = found.next !== null && span > SECOND;
    for (const { signed, id, at } of messages) {
      if (!id) { if (!shorter) { result.failed += 1; unread.add(mark(signed)); } continue; }
      if (!fresh.has(id) || tried.has(id)) continue;
      if (!messageRoom()) { allRead = false; break; }
      tried.add(id);
      await recordNotice(db, store, signed, fetcher).then(() => { result.read += 1; }, async error => {
        // One that will never be readable is reported now and not waited for. Anything else is tried again next time, and the
        // place stays before it: a purchase Apple's list doesn't have yet too, because it can appear there later.
        result.failed += 1; const old = at !== null && Date.parse(at) < now.getTime() - GIVE_UP;
        if (error instanceof NotSigned) { unread.add(mark(signed)); return; }
        certain = false;
        // Before its place is passed over, its purchase is written down for the daily check and for support. If that fails, it waits.
        const kept = old && await readNotice(store, signed).then(n => readPayment(store, n.signedPayment))
          .then(p => call("kwa_note_unresolved", { original: p.original, environment: p.world, said: at })).then(() => true, () => false);
        if (!kept) held = true;
      });
    }
    if (!allRead) break;
    if (shorter) { span = Math.max(SECOND, Math.min(Math.floor(span / 10), DAY)); continue; }
    page = found.next;
    if (page) continue;
    start = end; span *= 2;
    if (certain) readTo = end;
    if (!held) readPast = end;
  }
  allRead &&= certain;

  const due = await call("kwa_to_check", { at: now.toISOString(), most: 30 }) as { original: string; environment: AppleWorld }[];
  for (const { original, environment } of due) {
    if (!room()) { result.unfinished = true; break; }
    // A reviewer account's made-up record (scripts/reviewer-accounts.mjs): Apple has never heard of it, so it isn't asked.
    if (isReviewRecord(original)) { await call("kwa_checked", { original }); continue; }
    try {
      const { outcome } = await recordSubscription(db, store, original, environment, { fetcher }); result.checked += 1;
      if (outcome === "not_allowed") await call("kwa_checked", { original }); // Nothing was written, so it goes to the back here.
    }
    catch { result.failed += 1; await call("kwa_checked", { original }); }
  }
  result.unfinished ||= !allRead;
  // Their place is passed over, so a case for each is opened first: until support closes it, nobody whose purchase it could be is sent to pay again.
  if (unread.size) await call("kwa_note_unread", { marks: [...unread] });
  // An old message that still fails is passed over only when something else went through, so the trouble is its own and not Apple's
  // or ours. An hour of overlap, for a message still on its way while this ran.
  const done = Math.min(result.read + result.checked > 0 ? readPast : readTo, now.getTime() - HOUR);
  // The same for a time Apple no longer has: the place never moves over it without a case.
  if (done > from && since < from) await call("kwa_note_gap", { env: store.world, since: new Date(since).toISOString(), kept: new Date(from).toISOString() });
  if (done > from) await call("kwa_note_read", { env: store.world, done: new Date(done).toISOString() });

  // After its place in the list: a purchase's hold on other ways to buy ends only once everything up to its time was dealt with (kwa_held).
  await call("kwa_tidy", { at: new Date(now.getTime() - 60_000).toISOString() });
  // Every open case once a day, also when it was listed before: an accepted email can still bounce (roll-113 H08 J01-2).
  const alerts = await call("kwa_alerts_due") as { key: string; kind: string }[];
  if (alerts.length && sender) {
    const text = ["See docs/launch/APPLE-SUBSCRIPTIONS.md, When support is told.", "Each case is listed every day until somebody closes it, as that page explains.", "",
      ...Object.entries(ALERTS).flatMap(([kind, words]) => {
        const keys = alerts.filter(a => a.kind === kind).map(a => a.key);
        return keys.length ? [`${words}:`, ...keys, ""] : [];
      })].join("\n");
    const idempotencyKey = `apple:${now.toISOString().slice(0, 10)}:${createHash("sha256").update(text).digest("hex")}`;
    if (!await supportPlace(db, sender, idempotencyKey, now)) throw new Error("apple_support_limit");
    await sender.send({ to: SUPPORT, subject: "KeepWise: Apple subscriptions need a look", text, html: `<pre>${text}</pre>`, idempotencyKey });
    await call("kwa_alerts_told", { keys: alerts.map(a => a.key) });
    result.told = alerts.length;
  }
  return result;
}
