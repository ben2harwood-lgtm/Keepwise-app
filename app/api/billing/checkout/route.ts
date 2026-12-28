import { sameOriginPost, readAuthForm, AUTH_HEADERS, appOrigin } from "../../../../lib/auth/policy";
import { PAY_FRESH_SECONDS, recentlyProved } from "../../../../lib/auth/renewal";
import { getAdultSession } from "../../../../lib/auth/session";
import { isReviewerAddress } from "../../../../lib/auth/reviewer";
import { isOfferedPlan, plans } from "../../../../lib/pricing";
import { checkoutPath, isCheckoutTier, prepareCheckout, databaseCheckoutIo, BUYER_FIELD, buyerTag, START_NOW_FIELD, START_NOW_VERSIONS, startNowWording, checkoutOpenNow } from "../../../../lib/checkout";
import { getDb } from "../../../../lib/db";
import { canSell } from "../../../../lib/legal";
import { paymentsAvailable, requestHost } from "../../../../lib/billing/available";
import { stripePriceId, nativeCheckoutSession, nativeTerminalUnpaid, checkoutContext } from "../../../../lib/billing/fulfilment";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
/** A refusal a parent can reach lands on the checkout page, which explains it in plain words (KW-A9). */
const refused = (location: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: location } });
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let back = "/checkout/system?refused=1";
  try {
    const form = await readAuthForm(request);
    const tier = form.get("tier") ?? "";
    const plan = form.get("plan") ?? "family-year";
    const interval = form.get("interval");
    if (!isCheckoutTier(tier) || !isOfferedPlan(plan) || form.getAll("plan").length > 1 || (tier !== "system" && form.has("plan")) ||
        form.getAll("interval").length > 1 || (interval !== null && (!form.has("plan") || interval !== plans[plan].interval)) ||
        [...form.keys()].some(k => k !== "tier" && k !== "plan" && k !== "interval" && k !== START_NOW_FIELD && k !== BUYER_FIELD) || form.getAll("tier").length !== 1 ||
        form.getAll(START_NOW_FIELD).length > 1 || form.getAll(BUYER_FIELD).length > 1) {
      return new Response("Invalid checkout", { status: 400, headers: AUTH_HEADERS });
    }
    const path = checkoutPath(tier, plan);
    const refusal = `${path}${path.includes("?") ? "&" : "?"}refused=`;
    back = refusal + "1";
    // Server-side sale gate: no seller details, no sale, before any database or provider call.
    if (!canSell()) return refused(back);
    // Live payments also wait for subscription billing: the offer promises renewal and cancel (lib/checkout.ts).
    const session = await getAdultSession();
    if (session.status !== "authenticated") return refused(`/sign-in?next=${encodeURIComponent(path)}`);
    // A store-reviewer account never pays for real, during a review or after it (lib/auth/reviewer.ts).
    if (isReviewerAddress(session.user.email)) return refused(back);
    const config = paymentsAvailable(requestHost(request)); const priceId = stripePriceId(tier, plan); const origin = appOrigin();
    const db = config && priceId && origin ? getDb() : null;
    if (!config || !priceId || !origin || !db) return refused(back);
    // The page was made for one adult. If someone else has signed in since, they have to see their own page first.
    if (form.get(BUYER_FIELD) !== buyerTag(tier, session.user)) return refused(back);
    // The buyer's express request to start inside the cancellation period (CCR 2013 reg 36): no tick, no checkout.
    // The box posts the version of the words it showed; words from before a change send the buyer back to read the new
    // ones, and the last minutes before the contract rules change refuse (lib/checkout.ts checkoutOpenNow).
    const ticked = form.get(START_NOW_FIELD) ?? "";
    const now = new Date();
    if (!Object.prototype.hasOwnProperty.call(START_NOW_VERSIONS, ticked)) return refused(refusal + "start");
    if (ticked !== startNowWording(now, plan).version || !checkoutOpenNow(now)) return refused(refusal + "changed");
    if (!recentlyProved(session.signedInAt, PAY_FRESH_SECONDS)) return refused(`/sign-in?reason=pay&next=${encodeURIComponent(path)}`);
    let destination: string;
    try {
      destination = await prepareCheckout(tier, databaseCheckoutIo(db, session.user,
        nativeCheckoutSession(config, origin), priceId, nativeTerminalUnpaid(config, origin), checkoutContext(config, origin), interval), ticked, now, plan);
    } catch { return refused(back); }
    return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: destination } });
  } catch {
    // An unexpected fault still lands on the checkout page's calm words, never a bare error page (KW-STAGE-END).
    return refused(back);
  }
}
