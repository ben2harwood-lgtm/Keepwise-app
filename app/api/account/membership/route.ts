/** KW-S2 step 4: renewal, immediate cancellation and refunds for the signed-in adult's own membership. */
import { PAY_FRESH_SECONDS, recentlyProved } from "../../../../lib/auth/renewal";
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { stripeConfig } from "../../../../lib/billing/fulfilment";
import { paymentsAvailable, requestHost } from "../../../../lib/billing/available";
import { requestCancellation, withRenewalClaim } from "../../../../lib/notices/acknowledgement";
import { failedRenewalPage, memberSubscription, pastMemberships, renewalOwed, setRenewal } from "../../../../lib/billing/membership-account";
import { upgradeToPlus } from "../../../../lib/billing/upgrade";
import { START_NOW_FIELD } from "../../../../lib/checkout";
import { isStoreApp } from "../../../../lib/store-app";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
/** These start, restart or settle a charge. */
const CHARGES = ["upgrade", "resume", "pay"];
const back = (result: string, invoice?: string | null) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS,
  Location: `/account?result=${result}${invoice ? `&invoice=${encodeURIComponent(invoice)}` : ""}` } });
export async function POST(request: Request): Promise<Response> {
  const notifiedAt = new Date();
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  const action = form.get("action") ?? "";
  if ((CHARGES.includes(action)) && isStoreApp(request.headers.get("user-agent"))) {
    return new Response("Please use the KeepWise website to make this change.", { status: 403, headers: AUTH_HEADERS });
  }
  // While payments are closed here, nothing may start or restart a charge. Cancelling and refunds stay open.
  if (CHARGES.includes(action) && !paymentsAvailable(requestHost(request))) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  const keys = [...form.keys()];
  const shapeOk = form.getAll("action").length === 1 && (["cancel", "resume", "end-now", "pay"].includes(action)
    ? keys.length === 2 && form.getAll("membership").length === 1
    : action === "upgrade" ? keys.length === 3 && form.has("quote") && form.has(START_NOW_FIELD)
    : action === "refund" && keys.length === 2 && form.getAll("invoice").length === 1);
  if (!shapeOk) return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Faccount" } });
    }
    // These start or restart a charge. Cancelling and refunds never ask for a new code: leaving must stay easy.
    if ((CHARGES.includes(action)) && !recentlyProved(session.signedInAt, PAY_FRESH_SECONDS)) {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?reason=pay&next=%2Faccount" } });
    }
    const db = getDb();
    if (!db) return back("held");
    // Ownership comes only from our records for this signed-in adult. The form only says which membership was on screen.
    const sub = await memberSubscription(db, session.user);
    if (!sub) return back("held");
    // A page left open from an earlier membership must not cancel, restart or pay for the one bought since.
    if (form.has("membership") && form.get("membership") !== sub.id) return back(action === "pay" ? "pay-held" : "held");
    if (action === "upgrade") {
      const config = stripeConfig();
      if (!config || session.user.viaHousehold || !session.user.isCurrent || !session.user.hasPaidPurchase) return back("held");
      await upgradeToPlus(db, config, sub, form.get("quote")!, form.get(START_NOW_FIELD)!);
      return back("upgrading");
    }
    if (action === "pay") {
      const config = stripeConfig();
      const queue = await db.rpc("kwe_deletion_state", { adult: session.user.id });
      // Nobody pays for a membership they have asked us to end or delete. A gift being refunded is a separate purchase.
      if (!config || queue.error || !queue.data || queue.data.due || (queue.data.pending && !queue.data.gift_only)) return back("pay-held");
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: await failedRenewalPage(db, config, sub) } });
    }
    if (action === "resume") {
      const config = stripeConfig();
      if (!config) return back("held");
      await withRenewalClaim(db, sub.id, { adult: session.user.id }, () => setRenewal(config, sub, false));
      return back("resumed");
    }
    // A payment from an earlier membership can still be refunded after buying again. Only its own membership is touched.
    if (action === "refund" && !sub.payments.some(payment => payment.invoice === form.get("invoice"))) {
      const past = (await pastMemberships(db, session.user, sub.id)).find(old => old.payments.some(payment => payment.invoice === form.get("invoice")));
      return past && await requestCancellation(db, session.user.id, past, action, form.get("invoice"), notifiedAt) === true
        ? back("past-refund", form.get("invoice")) : back("held");
    }
    if (action !== "cancel" && action !== "end-now" && action !== "refund") return back("held");
    // A renewal still being paid for can be ended as an unpaid one can. The database checks the same rule.
    const asked = action === "end-now" && renewalOwed(sub, notifiedAt) ? { ...sub, status: "past_due" } : sub;
    const completed = await requestCancellation(db, session.user.id, asked, action, form.get("invoice"), notifiedAt);
    // A second press finds the first already finished. The account page checks Stripe before it says so.
    if (completed === null && action === "cancel") return back("cancelled");
    if (completed !== true) return back("held");
    if (action === "refund" && form.get("invoice") === sub.upgradeInvoice) return back("plus-refund", sub.upgradeInvoice);
    return back(action === "cancel" ? "cancelled" : action === "refund" ? "refunded" : "ended");
  } catch (error) {
    // The same button pressed twice at once: the first press holds the claim. The account page checks Stripe either way.
    if (action === "cancel" && error instanceof Error && error.message === "renewal_claim_unavailable") return back("cancelled");
    if (action === "end-now" && error instanceof Error &&
        (error.message === "stripe_partial_refund_held" || error.message === "stripe_capture_time")) {
      return new Response("We could not confirm your renewal refund.", { status: 503, headers: AUTH_HEADERS });
    }
    return back(action === "pay" ? "pay-held" : "held");
  }
}
