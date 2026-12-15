import { sameOriginPost, readAuthForm, AUTH_HEADERS, appOrigin } from "../../../../lib/auth/policy";
import { getAdultSession } from "../../../../lib/auth/session";
import { isPlan } from "../../../../lib/pricing";
import { checkoutPath, isCheckoutTier, prepareCheckout, databaseCheckoutIo, liveCheckoutAllowed, START_NOW_FIELD, START_NOW_VERSIONS, startNowWording, checkoutOpenNow } from "../../../../lib/checkout";
import { getDb } from "../../../../lib/db";
import { canSell } from "../../../../lib/legal";
import { stripeConfig, stripePriceId, nativeCheckoutSession, nativeTerminalUnpaid, checkoutContext } from "../../../../lib/billing/fulfilment";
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
    if (!isCheckoutTier(tier) || !isPlan(plan) || form.getAll("plan").length > 1 || (tier !== "system" && form.has("plan")) ||
        [...form.keys()].some(k => k !== "tier" && k !== "plan" && k !== START_NOW_FIELD) || form.getAll("tier").length !== 1 ||
        form.getAll(START_NOW_FIELD).length > 1) {
      return new Response("Invalid checkout", { status: 400, headers: AUTH_HEADERS });
    }
    const path = checkoutPath(tier, plan);
    const refusal = `${path}${path.includes("?") ? "&" : "?"}refused=`;
    back = refusal + "1";
    // Server-side sale gate: no seller details, no sale, before any database or provider call.
    if (!canSell()) return refused(back);
    const session = await getAdultSession();
    if (session.status !== "authenticated") return refused(`/sign-in?next=${encodeURIComponent(path)}`);
    const config = stripeConfig(); const priceId = stripePriceId(tier, plan); const origin = appOrigin();
    const db = config?.webhookSecret && priceId && origin ? getDb() : null;
    if (!config?.webhookSecret || !priceId || !origin || !db) return refused(back);
    // Live payments wait for subscription billing: the offer promises renewal and cancel (lib/checkout.ts).
    if (!liveCheckoutAllowed(config.mode)) return refused(back);
    // The buyer's express request to start inside the cancellation period (CCR 2013 reg 36): no tick, no checkout.
    // The box posts the version of the words it showed; words from before a change send the buyer back to read the new
    // ones, and the last minutes before the contract rules change refuse (lib/checkout.ts checkoutOpenNow).
    const ticked = form.get(START_NOW_FIELD) ?? "";
    const now = new Date();
    if (!Object.prototype.hasOwnProperty.call(START_NOW_VERSIONS, ticked)) return refused(refusal + "start");
    if (ticked !== startNowWording(now).version || !checkoutOpenNow(now)) return refused(refusal + "changed");
    let destination: string;
    try {
      // Legacy annual forms can resume their own session, but cannot replace another choice.
      const retire = nativeTerminalUnpaid(config, origin);
      destination = await prepareCheckout(tier, databaseCheckoutIo(db, session.user,
        nativeCheckoutSession(config, origin), priceId, (intent, replacement) => {
          if (replacement && !form.has("plan")) throw new Error("checkout_denied");
          return retire(intent, replacement);
        }, checkoutContext(config, origin)), ticked, now, plan);
    } catch { return refused(back); }
    return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: destination } });
  } catch {
    // An unexpected fault still lands on the checkout page's calm words, never a bare error page (KW-STAGE-END).
    return refused(back);
  }
}
