import { createHash, randomBytes } from "node:crypto";
import { PAY_FRESH_SECONDS, recentlyProved } from "../../../../lib/auth/renewal";
import { getAdultSession } from "../../../../lib/auth/session";
import { isReviewerAddress } from "../../../../lib/auth/reviewer";
import { appOrigin, AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { checkoutOpenNow, databaseCheckoutIo, prepareCheckout, START_NOW_FIELD, startNowWording, SUBSCRIPTION_BILLING_READY } from "../../../../lib/checkout";
import { checkoutContext, nativeCheckoutSession, nativeTerminalUnpaid, stripeConfig, stripePriceId } from "../../../../lib/billing/fulfilment";
import { giftSalesAvailable, requestHost } from "../../../../lib/billing/available";
import { brand } from "../../../../lib/brand";
import { adultTag } from "../../../../lib/household/adult-tag";
import { getDb } from "../../../../lib/db";
import { giftConfirmation, giftConfirmationSaved, giftCodeSaved } from "../../../../lib/billing/gift";
import { requestGiftRefund } from "../../../../lib/billing/gift-refund";
import { canSell, giftContract, sellerDisclosure } from "../../../../lib/legal";

export const runtime = "nodejs";
const redirect = (Location: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location } });
const digest = (code: string) => createHash("sha256").update(code).digest("hex");

export async function POST(request: Request): Promise<Response> {
  // The main switch closes buying alone (giftSalesAvailable). Whoever has a gift keeps its refund, its code and its record, for as long
  // as the payment settings are there. Without those no gift was ever sold here.
  if (!SUBSCRIPTION_BILLING_READY && !stripeConfig()) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  const receivedAt = new Date();
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  const invalid = () => new Response("Invalid gift request", { status: 400, headers: AUTH_HEADERS });
  try {
    const form = await readAuthForm(request);
    const action = form.get("action");
    const fields = action === "buy" ? [START_NOW_FIELD, "owner"] : action === "redeem" ? [START_NOW_FIELD, "owner", "code"]
      : action === "saved" ? ["intent", "day"] : action === "issue" || action === "replace" || action === "arrived" ? ["intent", "version"] : ["intent"];
    if (!action || !["buy", "redeem", "issue", "replace", "refund", "confirm", "saved", "arrived"].includes(action) ||
        form.size !== fields.length + 1 || fields.some(key => form.getAll(key).length !== 1)) return invalid();

    const config = stripeConfig(); const origin = appOrigin();
    if (!config || !origin || (action === "buy" && !giftSalesAvailable(requestHost(request)))) return redirect("/gift?result=held");
    const session = await getAdultSession();
    if (session.status !== "authenticated") return redirect("/sign-in?next=%2Fgift");
    const db = getDb();
    if (!db) return redirect("/gift?result=held");
    const buyer = session.user.id;
    const mode = config.mode;
    if (action === "buy" || action === "redeem") {
      // Another adult may have signed in since this page was opened. Nothing is bought for, or used up on, their account.
      if (form.get("owner") !== adultTag(buyer)) return redirect("/gift?result=held");
      const now = new Date();
      const wording = form.get(START_NOW_FIELD);
      if (wording !== startNowWording(now).version || !checkoutOpenNow(now)) return redirect("/gift?result=changed");
      if (action === "buy") {
        // A store-reviewer account never pays for real, during a review or after it (lib/auth/reviewer.ts).
        if (isReviewerAddress(session.user.email)) return redirect("/gift?result=held");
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
      return redirect(error ? `/gift?result=${error.message === "deletion_scheduled" ? "deletion" : "invalid"}` : "/library");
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
    // Pressed once the file is there: a download can break off, and the refund time must not start without the copy.
    if (action === "saved") {
      const day = form.get("day") ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))) return invalid();
      return redirect(await giftConfirmationSaved(db, buyer, intent, mode, day) ? "/gift" : "/gift?result=nofile");
    }
    if (action === "refund") {
      await requestGiftRefund(db, buyer, intent, config, receivedAt);
      return redirect("/gift?result=refund");
    }
    const version = form.get("version") ?? "";
    if (!/^\d{1,6}$/.test(version)) return invalid();
    if (action === "arrived") return redirect(await giftCodeSaved(db, buyer, intent, mode, Number(version)) ? "/gift" : "/gift?result=held");
    // The code is worth a year's membership to whoever holds it.
    if (!recentlyProved(session.signedInAt, PAY_FRESH_SECONDS)) return redirect("/sign-in?reason=pay&next=%2Fgift");
    const code = randomBytes(16).toString("hex");
    const { error } = await db.rpc("kws_issue_gift", { buyer, intent, mode, digest: digest(code), replacing: action === "replace", version: Number(version) });
    if (error) return redirect("/gift?result=held");
    // Deliver once, outside URLs, React page payloads, cookies and browser storage.
    return new Response(`A year of ${brand.name} for your household\n\n${code.match(/.{4}/g)!.join("-")}\n\nSign in at ${origin}/gift and use this code once to start your 365 days. No card needed. It never renews.\n`, {
      headers: { ...AUTH_HEADERS, "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="gift-code.txt"' },
    });
  } catch { return redirect("/gift?result=held"); }
}
