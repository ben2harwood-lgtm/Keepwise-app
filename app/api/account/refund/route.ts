import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { accountPurchases, refundEligible } from "../../../../lib/billing/account";
import { localBillingRequest, localBillingUrl } from "../../../../lib/billing/local";
import { getDb } from "../../../../lib/db";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  try {
    const form = await readAuthForm(request);
    if (form.size !== 2 || form.getAll("purchase").length !== 1 || form.getAll("action").length !== 1 || !["request", "confirm"].includes(form.get("action") ?? "")) return new Response("Invalid refund", { status: 400, headers: AUTH_HEADERS });
    const session = await getAdultSession(); const db = getDb();
    if (session.status !== "authenticated" || !db) return new Response("Sign in required", { status: 401, headers: AUTH_HEADERS });
    const purchase = (await accountPurchases(db, session.user)).find(p => p.id === form.get("purchase"));
    if (!purchase) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
    if (!localBillingUrl()) throw new Error("provider_refund_not_enabled");
    // Confirmed retries are harmless; pending retries retain the original request's eligibility.
    const status = await localBillingRequest("status", session.user.id, purchase.id);
    if (!purchase.refunded && status !== "pending" && !refundEligible(purchase)) return new Response("Refund window ended", { status: 409, headers: AUTH_HEADERS });
    await localBillingRequest(form.get("action") === "confirm" ? "refund-confirm" : "refund", session.user.id, purchase.id);
    return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account" } });
  } catch { return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/account?result=held" } }); }
}
