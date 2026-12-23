import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PAY_FRESH_SECONDS, recentlyProved } from "../../../../lib/auth/renewal";
import { getAdultSession } from "../../../../lib/auth/session";
import { appOrigin, AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { checkoutOpenNow, databaseCheckoutIo, prepareCheckout, START_NOW_FIELD, startNowWording, SUBSCRIPTION_BILLING_READY } from "../../../../lib/checkout";
import { checkoutContext, nativeCheckoutSession, nativeTerminalUnpaid, refundModeMatches, stripeConfig, stripePriceId, stripeRequest, type StripeConfig } from "../../../../lib/billing/fulfilment";
import { brand } from "../../../../lib/brand";
import { getDb } from "../../../../lib/db";
import { giftConfirmation } from "../../../../lib/billing/gift";
import { canSell, giftContract, sellerDisclosure } from "../../../../lib/legal";

export const runtime = "nodejs";
const redirect = (Location: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location } });
const digest = (code: string) => createHash("sha256").update(code).digest("hex");

async function refund(db: SupabaseClient, buyer: string, intent: string, config: StripeConfig) {
  const { data, error } = await db.rpc("kws_refund_gift", { buyer, intent, mode: config.mode });
  if (error || !data?.payment || !Number.isSafeInteger(data.amount)) throw new Error("gift_unavailable");
  const result = await stripeRequest(config, "/v1/refunds", new URLSearchParams({
    payment_intent: data.payment, amount: String(data.amount), reason: "requested_by_customer",
  }), `kws-gift-refund-${data.payment}`);
  if (result.object !== "refund" || !refundModeMatches(result, config) || result.payment_intent !== data.payment ||
      result.amount !== data.amount || result.currency !== "gbp" || !["succeeded", "pending"].includes(String(result.status))) {
    throw new Error("gift_refund_held");
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!SUBSCRIPTION_BILLING_READY) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  const invalid = () => new Response("Invalid gift request", { status: 400, headers: AUTH_HEADERS });
  try {
    const form = await readAuthForm(request);
    const action = form.get("action");
    const fields = action === "buy" ? [START_NOW_FIELD] : action === "redeem" ? [START_NOW_FIELD, "code"] : ["intent"];
    if (!action || !["buy", "redeem", "issue", "replace", "refund", "confirm"].includes(action) ||
        form.size !== fields.length + 1 || fields.some(key => form.getAll(key).length !== 1)) return invalid();

    const config = stripeConfig(); const origin = appOrigin();
    if (!config || !origin || (action === "buy" && !canSell())) return redirect("/gift?result=held");
    const session = await getAdultSession();
    if (session.status !== "authenticated") return redirect("/sign-in?next=%2Fgift");
    const db = getDb();
    if (!db) return redirect("/gift?result=held");
    const buyer = session.user.id;
    const mode = config.mode;
    if (action === "buy" || action === "redeem") {
      const now = new Date();
      const wording = form.get(START_NOW_FIELD);
      if (wording !== startNowWording(now).version || !checkoutOpenNow(now)) return redirect("/gift?result=changed");
      if (action === "buy") {
        const price = stripePriceId("gift");
        if (!price) return redirect("/gift?result=held");
        if (!recentlyProved(session.signedInAt, PAY_FRESH_SECONDS)) return redirect("/sign-in?reason=pay&next=%2Fgift");
        const io = databaseCheckoutIo(db, session.user, nativeCheckoutSession(config, origin), price,
          nativeTerminalUnpaid(config, origin), checkoutContext(config, origin));
        return redirect(await prepareCheckout("gift", io, wording, now));
      }
      const code = (form.get("code") ?? "").replace(/[ -]/g, "").toLowerCase();
      if (!/^[a-f0-9]{32}$/.test(code)) return redirect("/gift?result=invalid");
      const { error } = await db.rpc("kws_redeem_gift", { adult: buyer, mode, digest: digest(code), wording });
      return redirect(error ? "/gift?result=invalid" : "/library");
    }
    const intent = form.get("intent") ?? "";
    if (!/^[0-9a-f-]{36}$/.test(intent)) return invalid();
    if (action === "confirm") {
      const copy = await giftConfirmation(db, buyer, intent, mode, origin, canSell() ? sellerDisclosure : null, giftContract());
      return new Response(copy, {
        headers: { ...AUTH_HEADERS, "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="gift-confirmation.txt"' },
      });
    }
    if (action === "refund") {
      await refund(db, buyer, intent, config);
      return redirect("/gift?result=refund");
    }
    // The code is worth a year's membership to whoever holds it.
    if (!recentlyProved(session.signedInAt, PAY_FRESH_SECONDS)) return redirect("/sign-in?reason=pay&next=%2Fgift");
    const code = randomBytes(16).toString("hex");
    const { error } = await db.rpc("kws_issue_gift", { buyer, intent, mode, digest: digest(code), replacing: action === "replace" });
    if (error) return redirect("/gift?result=held");
    // Deliver once, outside URLs, React page payloads, cookies and browser storage.
    return new Response(`A year of ${brand.name} for your household\n\n${code.match(/.{4}/g)!.join("-")}\n\nSign in at ${origin}/gift and use this code once to start your 365 days. No card needed. It never renews.\n`, {
      headers: { ...AUTH_HEADERS, "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="gift-code.txt"' },
    });
  } catch { return redirect("/gift?result=held"); }
}
