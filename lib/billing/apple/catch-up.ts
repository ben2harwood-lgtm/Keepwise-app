import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supportPlace } from "../../notices/job";
import type { EmailSender } from "../../notices/provider";
import type { RequestBudget } from "../../notices/request-budget";
import { recordNotice, recordSubscription } from "./record";
import { NotSigned } from "./signed";
import { missedNotices, readNotice, type AppleStore, type AppleWorld } from "./store";

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Apple keeps its list this long. A test one is kept 30 days. */
const KEPT: Record<AppleWorld, number> = { Production: 179 * DAY, Sandbox: 29 * DAY };
const SUPPORT = "hello@keepwise.uk";

/** Each is a kind in kwa_alerts. For support only, never shown to a member. */
const ALERTS: Record<string, string> = {
  paying_twice: "Paying twice: an Apple subscription as well as a web one, or two in one household",
  no_account: "Someone has an Apple purchase that was made with no account, and could not be given it automatically",
  unknown_account: "An Apple purchase names an account that no longer exists",
};
export interface CatchUp { read: number; checked: number; failed: number; unfinished: boolean; told: number }

/**
 * Finds what we missed. First the messages Apple could not deliver, then how each running subscription stands today. It stops
 * before the host's limit on calls, and the next run carries on from there: a message is marked once dealt with, and those checked
 * longest ago come first. Works whether or not anything is on sale, because people who have paid stay members.
 */
export async function catchUp(db: SupabaseClient, store: AppleStore, sender: EmailSender | null, now: Date, budget: RequestBudget, fetcher: typeof fetch = fetch): Promise<CatchUp> {
  const result: CatchUp = { read: 0, checked: 0, failed: 0, unfinished: false, told: 0 };
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(`apple_${name}`);
    return data as unknown;
  };
  // One subscription needs up to three calls: Apple, whose it is, and the record. The last eight are for the end of the run.
  const room = () => budget.room(3 + 8);

  const from = Date.parse(String(await call("kwa_read_to", { env: store.world }) ?? "")) || now.getTime() - 7 * DAY;
  let page: string | null = null; let allRead = true;
  do {
    if (!room()) { allRead = false; break; }
    const found = await missedNotices(store, Math.max(from, now.getTime() - KEPT[store.world]), now.getTime(), page, fetcher);
    page = found.next;
    const messages = await Promise.all(found.signed.map(async signed => ({ signed, id: await readNotice(store, signed).then(n => n.id, () => null) })));
    const ids = messages.flatMap(m => m.id ? [m.id] : []);
    const fresh = new Set(ids.length ? await call("kwa_unseen", { notes: ids }) as string[] : []);
    for (const { signed, id } of messages) {
      if (!id) { result.failed += 1; continue; }
      if (!fresh.has(id)) continue;
      if (!room()) { allRead = false; break; }
      await recordNotice(db, store, signed, fetcher).then(() => { result.read += 1; }, error => {
        // One that will never be readable is reported now and not waited for. Anything else is tried again next time.
        result.failed += 1; if (!(error instanceof NotSigned)) allRead = false;
      });
    }
  } while (page && allRead);
  // An hour of overlap, for a message still on its way while this ran.
  if (allRead) await call("kwa_note_read", { env: store.world, done: new Date(now.getTime() - HOUR).toISOString() });

  const due = await call("kwa_to_check", { at: now.toISOString(), most: 30 }) as { original: string; environment: AppleWorld }[];
  for (const { original, environment } of due) {
    if (!room()) { result.unfinished = true; break; }
    try { await recordSubscription(db, store, original, environment, { known: true, fetcher }); result.checked += 1; }
    catch { result.failed += 1; await call("kwa_checked", { original }); }
  }
  result.unfinished ||= !allRead;

  await call("kwa_tidy", { at: new Date(now.getTime() - 60_000).toISOString() });
  const alerts = await call("kwa_alerts_due") as { key: string; kind: string }[];
  if (alerts.length && sender) {
    const text = ["See docs/launch/APPLE-SUBSCRIPTIONS.md, When support is told.", "",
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
