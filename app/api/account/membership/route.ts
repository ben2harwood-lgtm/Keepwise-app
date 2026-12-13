/** KW-S2 step 4: renewal, immediate cancellation and refunds for the signed-in adult's own membership. */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { stripeConfig } from "../../../../lib/billing/fulfilment";
import { upgradeToPlus } from "../../../../lib/billing/upgrade";
import { START_NOW_FIELD } from "../../../../lib/checkout";
import { acknowledge } from "../../../../lib/notices/acknowledgement";
import { memberSubscription, setRenewal, endNow, refundAndEnd } from "../../../../lib/billing/membership-account";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/account?result=${result}` } });
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  const action = form.get("action") ?? "";
  const keys = [...form.keys()];
  const shapeOk = form.getAll("action").length === 1 && (["cancel", "resume", "end-now"].includes(action)
    ? keys.length === 1
    : action === "upgrade" ? keys.length === 3 && form.has("quote") && form.has(START_NOW_FIELD)
    : action === "refund" && keys.length === 2 && form.getAll("invoice").length === 1);
  if (!shapeOk) return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Faccount" } });
    }
    const db = getDb(); const config = stripeConfig();
    if (!db || !config) return back("held");
    // Ownership comes only from our records for this signed-in adult; the form names nothing else.
    const sub = await memberSubscription(db, session.user);
    if (!sub) return back("held");
    if (action === "upgrade") {
      if (session.user.viaHousehold || !session.user.isCurrent || !session.user.hasPaidPurchase) return back("held");
      await upgradeToPlus(db, config, sub, form.get("quote")!, form.get(START_NOW_FIELD)!);
      return back("upgrading");
    }
    if (action === "end-now") {
      const endsAt = await endNow(config, sub);
      await acknowledge(db, session.user.id, sub.id, { action, endsAt });
      return back("ended");
    }
    if (action === "refund") {
      const payment = sub.payments.find((p) => p.invoice === form.get("invoice"));
      if (!payment) return back("held");
      const endsAt = await refundAndEnd(config, sub, payment);
      await acknowledge(db, session.user.id, sub.id, { action, endsAt, invoice: payment.invoice });
      return back(payment.invoice === sub.upgradeInvoice ? "plus-refund" : "refunded");
    }
    const renewal = await setRenewal(config, sub, action === "cancel");
    if (action === "cancel") await acknowledge(db, session.user.id, sub.id, { action, ...renewal });
    return back(action === "cancel" ? "cancelled" : "resumed");
  } catch (error) {
    if (action === "end-now" && error instanceof Error &&
        (error.message === "stripe_partial_refund_held" || error.message === "stripe_capture_time")) {
      return new Response("We could not confirm your renewal refund.", { status: 503, headers: AUTH_HEADERS });
    }
    return back("held");
  }
}
