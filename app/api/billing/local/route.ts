import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { canSell } from "../../../../lib/legal";
import { localBillingRequest, localBillingUrl } from "../../../../lib/billing/local";
import { databaseCheckoutIo, prepareCheckout, START_NOW_FIELD, startNowWording } from "../../../../lib/checkout";
import { accountPurchases } from "../../../../lib/billing/account";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  try {
    if (!localBillingUrl() || !canSell()) throw new Error("unavailable");
    const form = await readAuthForm(request);
    const action = form.get("action") ?? "";
    const now = new Date(); const wording = startNowWording(now).version;
    const expected = action === "start" ? [["action", "start"], [START_NOW_FIELD, wording]] : [["action", "pay"]];
    if (form.size !== expected.length || expected.some(([k, v]) => form.get(k) !== v)) {
      if (action === "start" && form.size === 1) return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/checkout/system?refused=start" } });
      if (action === "start" && form.size === 2 && form.has(START_NOW_FIELD)) return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/checkout/system?refused=changed" } });
      return new Response("Invalid action", { status: 400, headers: AUTH_HEADERS });
    }
    const session = await getAdultSession(); const db = getDb();
    if (session.status !== "authenticated" || !db) return new Response("Sign in required", { status: 401, headers: AUTH_HEADERS });
    if (form.get("action") === "start") {
      await prepareCheckout("system", databaseCheckoutIo(db, session.user, async intent => {
        const id = `cs_test_local_${intent.id.replace(/-/g, "")}`;
        return { id, url: `https://checkout.stripe.com/c/pay/${id}`, intentId: intent.id,
          tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency };
      }, "price_localstack"), wording, now); // validates and binds; the synthetic Stripe URL is never visited
    } else {
      const purchases = await accountPurchases(db, session.user);
      const purchase = purchases.find(p => p.tier === "system" && !p.paid_at && !p.refunded);
      if (!purchase) throw new Error("unavailable");
      await localBillingRequest("pay", session.user.id, purchase.id);
    }
    return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account" } });
  } catch { return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account?result=held" } }); }
}
