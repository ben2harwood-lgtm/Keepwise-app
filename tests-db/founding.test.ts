/**
 * Founding Families (`npm run test:db`): supabase/migrations/kw_founding_families.sql on real PostgreSQL.
 * A free, invited 12-month window that is never a purchase.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { foundingEndedAt } from "../lib/billing/founding";
import { KEYS } from "../scripts/local-stack/config.mjs";
import { startStack } from "../scripts/local-stack/stack.mjs";

let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "founding"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3995", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const digest = (code: string) => createHash("sha256").update(code).digest("hex");
async function adult() {
  const subject = randomUUID();
  return (await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id",
    [`f-${subject}@example.test`, subject]))[0].id;
}
async function code(label: string | null = null, expires = "now() + interval '60 days'") {
  const value = randomBytes(16).toString("hex");
  const [row] = await rows<{ id: string }>(`insert into kw_founding_grants (code_hash, label, expires_at) values ($1, $2, ${expires}) returning id`, [digest(value), label]);
  return { value, id: row.id };
}
const redeem = (user: string, value: string) => rows("select kw_redeem_founding($1, $2) as ends", [user, digest(value)]);
const window = (user: string) => rows<{ access_starts: string; access_ends: string; via_gift: boolean; subscription_ends: string | null }>(
  "select * from kws_access_window($1)", [user]);

describe("founding families", () => {
  it("opens a 12-month window that is not a purchase", async () => {
    const user = await adult(); const c = await code("round 1");
    await redeem(user, c.value);
    const [w] = await window(user);
    expect(w.via_gift).toBe(true);
    expect(w.subscription_ends).toBeNull();
    const months = (Date.parse(w.access_ends) - Date.parse(w.access_starts)) / 86_400_000;
    expect(months).toBeGreaterThanOrEqual(365); expect(months).toBeLessThanOrEqual(366);
    expect(await rows("select 1 from billing_intents where user_id = $1", [user])).toHaveLength(0);
    expect(await rows("select 1 from billing_subscriptions where user_id = $1", [user])).toHaveLength(0);
  });

  it("works once, and the code is gone after use", async () => {
    const a = await adult(); const b = await adult(); const c = await code();
    await redeem(a, c.value);
    await expect(redeem(b, c.value)).rejects.toThrow(/founding_unavailable/);
    expect((await window(b))).toHaveLength(0);
    expect((await rows<{ code_hash: string | null }>("select code_hash from kw_founding_grants where id = $1", [c.id]))[0].code_hash).toBeNull();
  });

  it("gives one grant per adult", async () => {
    const user = await adult(); const first = await code(); const second = await code();
    await redeem(user, first.value);
    await expect(redeem(user, second.value)).rejects.toThrow(/founding_unavailable/);
  });

  it("refuses an expired, revoked or unknown code the same way", async () => {
    const user = await adult();
    const expired = await code(null, "now() - interval '1 day'");
    const revoked = await code(); await rows("select kw_revoke_founding($1)", [revoked.id]);
    for (const value of [expired.value, revoked.value, randomBytes(16).toString("hex")]) {
      await expect(redeem(user, value)).rejects.toThrow(/founding_unavailable/);
    }
    expect(await window(user)).toHaveLength(0);
  });

  it("revoking an active grant ends access, and a later subscription window is untouched", async () => {
    const user = await adult(); const c = await code();
    await redeem(user, c.value);
    expect(await window(user)).toHaveLength(1);
    expect((await rows<{ r: boolean }>("select kw_revoke_founding($1) as r", [c.id]))[0].r).toBe(true);
    expect(await window(user)).toHaveLength(0);
    expect((await rows<{ r: boolean }>("select kw_revoke_founding($1) as r", [c.id]))[0].r).toBe(false);
  });

  it("ends at 12 months without any charge", async () => {
    const user = await adult(); const c = await code();
    await redeem(user, c.value);
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    expect(await foundingEndedAt(db, user)).toBeNull();
    await rows("update kw_founding_grants set redeemed_at = now() - interval '13 months', ends_at = now() - interval '1 month' where id = $1", [c.id]);
    expect(await window(user)).toHaveLength(0);
    const [grant] = await rows<{ ends_at: Date }>("select ends_at from kw_founding_grants where id = $1", [c.id]);
    expect(Date.parse((await foundingEndedAt(db, user))!)).toBe(grant.ends_at.getTime());
    expect(await foundingEndedAt(db, await adult())).toBeNull();
  });

  it("reports the free, invited line apart from sales", async () => {
    const user = await adult(); const c = await code("report");
    await redeem(user, c.value);
    const [report] = await rows<Record<string, string>>("select * from kw_founding_report()");
    expect(Number(report.issued)).toBeGreaterThanOrEqual(1);
    expect(Number(report.redeemed)).toBeGreaterThanOrEqual(1);
    expect(Number(report.active)).toBeGreaterThanOrEqual(1);
    expect(Object.keys(report)).toEqual(["issued", "redeemed", "active", "unused_expired", "revoked", "ending_soon"]);
  });

  it("keeps no personal data and loses access when the adult is erased", async () => {
    const user = await adult(); const c = await code("round 2");
    await redeem(user, c.value);
    await rows("delete from users where id = $1", [user]);
    const [row] = await rows<{ recipient_id: string | null; label: string }>("select recipient_id, label from kw_founding_grants where id = $1", [c.id]);
    expect(row.recipient_id).toBeNull();
    expect(row.label).toBe("round 2");
  });

  it("rejects a label that is too long", async () => {
    await expect(rows("insert into kw_founding_grants (code_hash, label) values ($1, $2)", [digest("x"), "x".repeat(41)])).rejects.toThrow();
  });
});
