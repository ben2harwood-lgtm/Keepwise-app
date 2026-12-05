import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { canSell } from "../../../../lib/legal";
import { localBillingRequest, localBillingUrl } from "../../../../lib/billing/local";
import { databaseCheckoutIo, prepareCheckout } from "../../../../lib/checkout";
import { accountPurchases } from "../../../../lib/billing/account";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  try {
    if (!localBillingUrl() || !canSell()) throw new Error("unavailable");
    const form = await readAuthForm(request);
    if (form.size !== 1 || !["start", "pay"].includes(form.get("action") ?? "")) return new Response("Invalid action", { status: 400, headers: AUTH_HEADERS });
    const session = await getAdultSession(); const db = getDb();
    if (session.status !== "authenticated" || !db) return new Response("Sign in required", { status: 401, headers: AUTH_HEADERS });
    if (form.get("action") === "start") {
      await prepareCheckout("system", databaseCheckoutIo(db, session.user, async intent => {
        const id = `cs_test_local_${intent.id.replace(/-/g, "")}`;
        return { id, url: `https://checkout.stripe.com/c/pay/${id}`, intentId: intent.id,
          tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency };
      }, "price_localstack")); // validates and binds; the synthetic Stripe URL is never visited
    } else {
      const purchases = await accountPurchases(db, session.user);
      const purchase = purchases.find(p => p.tier === "system" && !p.paid_at && !p.refunded);
      if (!purchase) throw new Error("unavailable");
      await localBillingRequest("pay", session.user.id, purchase.id);
    }
    return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account" } });
  } catch { return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account?result=held" } }); }
}
