import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { preparePlan } from "../lib/circle/plan";

let stack: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  vi.stubEnv("CIRCLE_TEST_ADULTS", "adult@example.test");
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "circle"), pgPort,
    apiPort: 0, appUrl: "http://localhost:3998", reset: true });
});
afterAll(async () => { vi.unstubAllEnvs(); await stack?.stop(); });

const digest = () => randomBytes(32).toString("hex");
async function adult(paying = false) {
  const subject = randomUUID();
  const { rows: [user] } = await stack.sql("insert into users(email,auth_subject) values ($1,$2) returning id",
    [subject + "@example.test", subject]);
  if (paying) {
    // An open own window, including the confirmation and start request required by kws_subscription_window.
    await stack.sql(`with i as (
      insert into billing_intents(user_id,auth_subject,tier,plan,price_id,amount_pence,period_start,period_end,session_id,paid_at,payment_id)
      select id,auth_subject,'system','family-year','price_madeup',9900,now()-interval '2 days',
        now()-interval '2 days'+interval '1 year','cs_test_' || replace(id::text,'-',''),now()-interval '2 days','pi_' || replace(id::text,'-','')
      from users where id=$1 returning *
    ), s as (
      insert into billing_subscriptions(user_id,intent_id,provider_subscription,plan,status,access_starts,current_period_end,status_at)
      select user_id,id,'sub_' || replace(id::text,'-',''),plan,'active',period_start,period_end,now() from i returning *
    ), p as (
      insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      select 'in_' || replace(s.id::text,'-',''),s.id,i.payment_id,9900,'GBP',false,i.paid_at,i.period_end from i,s returning *
    ), r as (
      insert into kws_start_requests(intent_id,requested_at,wording)
      select id,paid_at-interval '1 minute',case when (paid_at at time zone 'Europe/London')::date < date '2027-01-01'
        then '2026-12-11.2' else '2027-01-01.1' end from i
    ) insert into notice_sends(user_id,kind,key,state,attempts,claimed_at,first_claimed_at,sent_at,provider_id)
      select $1,'purchase_confirmation_copy',invoice_id,'sent',1,now(),now(),now(),'test' from p`, [user.id]);
  }
  return { id: user.id as string, subject };
}
async function call(actor: string, action: string, hash: string | null = null, id: string | null = null) {
  const sealed = action === "invite" ? (await preparePlan(["callback"])).sealed : null;
  return (await stack.sql("select kw_circle($1,$2,$3,$4,$5) as result", [actor, action, hash, sealed, id])).rows[0].result;
}
async function pair() {
  const owner = await adult(true), guest = await adult(), hash = digest();
  const pending = await call(owner.id, "invite", hash);
  expect(pending.status).toBe("pending");
  const accepted = await call(guest.id, "accept", hash);
  expect(accepted).toMatchObject({ status: "guest", id: pending.id, sealed: { ct: expect.any(String) } });
  return { owner, guest, hash, id: pending.id };
}

it("rejects self-acceptance, expired, reused, cancelled and second links, free starters and chains", async () => {
  const a = await adult(true), b = await adult(), hash = digest();
  expect((await call(b.id, "invite", digest())).status).toBe("denied");
  const pending = await call(a.id, "invite", hash);
  expect((await call(a.id, "accept", hash)).status).toBe("denied");
  expect((await call(a.id, "invite", digest())).status).toBe("denied");
  expect((await call(a.id, "remove", null, pending.id)).status).toBe("none");
  expect((await call(b.id, "accept", hash)).status).toBe("denied");
  const expired = digest();
  await call(a.id, "invite", expired);
  await stack.sql("update kw_circles set invite_until=now()-interval '1 minute' where payer=$1", [a.id]);
  expect((await call(b.id, "accept", expired)).status).toBe("denied");
  const active = await pair();
  expect((await call(b.id, "accept", active.hash)).status).toBe("denied");
  const another = digest();
  expect((await call(a.id, "invite", another)).status).toBe("pending");
  expect((await call(active.owner.id, "accept", another)).status).toBe("denied");
  expect((await call(active.guest.id, "accept", another)).status).toBe("denied");
  expect((await call(active.owner.id, "invite", digest())).status).toBe("denied");
});

it.each(["owner", "guest"] as const)("only either party can remove the pair (%s), without disclosing identities or granting library cover", async role => {
  const p = await pair();
  expect(await call(p.owner.id, "state")).toEqual({ status: "owner", id: p.id });
  expect((await stack.sql("select * from kws_household_window($1)", [p.guest.id])).rows).toEqual([]);
  expect((await call((await adult()).id, "remove", null, p.id)).status).toBe("denied");
  expect((await call(p[role].id, "remove", null, p.id)).status).toBe("none");
  expect(await call(p.guest.id, "state")).toEqual({ status: "none" });
  expect(await call(p.owner.id, "state")).toEqual({ status: "none" });
});

it("ends access on membership end and keeps the free account", async () => {
  const p = await pair();
  await stack.sql("update billing_subscriptions set ended_at=now(),status='canceled' where user_id=$1", [p.owner.id]);
  expect(await call(p.guest.id, "state")).toEqual({ status: "none" });
  expect((await stack.sql("select id from users where id=$1", [p.guest.id])).rows).toHaveLength(1);
});

it.each(["owner", "guest"] as const)("clears ciphertext and the relationship on %s account erasure", async role => {
  const p = await pair();
  if (role === "owner") {
    // Non-renewing but still covered until the end of the current period.
    await stack.sql("update billing_subscriptions set status='canceled',ended_at=current_period_end where user_id=$1", [p.owner.id]);
    expect((await call(p.owner.id, "state")).status).toBe("owner");
    // An end still to come is unexplained here, so deletion waits until it has passed.
    await expect(stack.sql("select kwe_erase_account($1,$2)", [p.owner.subject, digest()])).rejects.toThrow(/subscription_live/);
    await stack.sql("update billing_subscriptions set ended_at=now() where user_id=$1", [p.owner.id]);
  }
  await stack.sql("select kwe_erase_account($1,$2)", [p[role].subject, digest()]);
  expect((await stack.sql("select id from kw_circles where id=$1", [p.id])).rows).toEqual([]);
  expect((await stack.sql("select id from users where id=$1", [role === "owner" ? p.guest.id : p.owner.id])).rows).toHaveLength(1);
});

it("denies direct access, including RPC execution by ordinary users", async () => {
  for (const role of ["anon", "authenticated", "service_role"]) {
    const result = await stack.sql(`select has_function_privilege($1,'kw_circle(uuid,text,text,jsonb,uuid)','execute') as rpc,
      has_table_privilege($1,'kw_circles','select,insert,update,delete') as direct`, [role]);
    expect(result.rows[0]).toEqual({ rpc: role === "service_role", direct: false });
  }
});

it("serializes two simultaneous claims on the last slot and removes stale plans on refund", async () => {
  const a = await adult(true), b = await adult(), c = await adult(), hash = digest();
  await call(a.id, "invite", hash);
  const extra = await stack.connect();
  try {
    const both = await Promise.all([call(b.id, "accept", hash),
      extra.query("select kw_circle($1, 'accept', $2) as result", [c.id, hash]).then((r: { rows: { result: { status: string } }[] }) => r.rows[0].result)]);
    expect(both.map((result: { status: string }) => result.status).sort()).toEqual(["denied", "guest"]);
    await stack.sql(`update billing_payments set refunded=true,refunded_at=now()
      where subscription_id in (select id from billing_subscriptions where user_id=$1)`, [a.id]);
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect(await call(b.id, "state")).toEqual({ status: "none" });
    expect(await call(c.id, "state")).toEqual({ status: "none" });
  } finally { await extra.end(); }
});
