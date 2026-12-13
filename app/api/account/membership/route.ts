/** KW-S2 step 4: renewal, immediate cancellation and refunds for the signed-in adult's own membership. */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { stripeConfig } from "../../../../lib/billing/fulfilment";
import { requestCancellation } from "../../../../lib/notices/acknowledgement";
import { memberSubscription, setRenewal } from "../../../../lib/billing/membership-account";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/account?result=${result}` } });
export async function POST(request: Request): Promise<Response> {
  const notifiedAt = new Date();
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  const action = form.get("action") ?? "";
  const keys = [...form.keys()];
  const shapeOk = form.getAll("action").length === 1 && (["cancel", "resume", "end-now"].includes(action)
    ? keys.length === 1 : action === "refund" && keys.length === 2 && form.getAll("invoice").length === 1);
  if (!shapeOk) return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Faccount" } });
    }
    const db = getDb();
    if (!db) return back("held");
    // Ownership comes only from our records for this signed-in adult; the form names nothing else.
    const sub = await memberSubscription(db, session.user);
    if (!sub) return back("held");
    if (action === "resume") {
      const config = stripeConfig();
      if (!config) return back("held");
      const { data, error } = await db.rpc("kwn_resume", { adult: session.user.id, sub: sub.id });
      if (error || data !== true) return back("held");
      await setRenewal(config, sub, false);
      return back("resumed");
    }
    if (action !== "cancel" && action !== "end-now" && action !== "refund") return back("held");
    await requestCancellation(db, session.user.id, sub, action, form.get("invoice"), notifiedAt);
    return back(action === "cancel" ? "cancelled" : action === "refund" ? "refunded" : "ended");
  } catch (error) {
    if (action === "end-now" && error instanceof Error &&
        (error.message === "stripe_partial_refund_held" || error.message === "stripe_capture_time")) {
      return new Response("We could not confirm your renewal refund.", { status: 503, headers: AUTH_HEADERS });
    }
    return back("held");
  }
}
