import { getAdultSession } from "../../../../../lib/auth/session";
import { AUTH_HEADERS, sameOriginPost } from "../../../../../lib/auth/policy";
import { accountMark } from "../../../../../lib/billing/apple/account-mark";
import { appleStore, fromTestShop } from "../../../../../lib/billing/apple/store";
import { accountToken, isIosStoreApp } from "../../../../../lib/apple-iap/config";
import { applePaywallCopy, applePaywallGatedCopy } from "../../../../../lib/apple-iap/copy";
import { keyFactsReady, planIncludes } from "../../../../../lib/apple-iap/facts";
import { appleProductsOnSale, appleSalesOpen, reviewPurchaseOn } from "../../../../../lib/apple-iap/review";
import { isReviewerAddress, isReviewPurchaser } from "../../../../../lib/auth/reviewer";
import { getDb } from "../../../../../lib/db";
import { isPreviewSite } from "../../../../../lib/preview";
import { syncLive } from "../../../../../lib/sync/switch";
import { readAppPost } from "../../../../../lib/billing/apple/app-post";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REASONS = new Set(["stripe", "apple", "gift", "founding", "household", "checkout_open", "pending"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const answer = (body: object, status = 200) => Response.json(body, { status, headers: AUTH_HEADERS });

/** Word for word what middleware.ts answers while sales are closed. */
const closed = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/** The approvals the purchase screen's buy button waits for (app/app/membership/page.tsx, ApplePaywall.tsx), asked again here so
 * an old copy of the screen can't start a purchase without them. The preview shows pending words. */
function wordsApproved(productId: string): boolean {
  if (applePaywallCopy() === null) return false;
  const gated = applePaywallGatedCopy();
  return isPreviewSite() || (keyFactsReady(gated) && planIncludes(gated, { id: productId }) !== null);
}

/** While sales are closed: only Apple's reviewer on the "never had" or "expired" account, signed in, in Apple's own test shop
 * (lib/apple-iap/review.ts). */
async function reviewing(request: Request): Promise<boolean> {
  const store = appleStore();
  if (!reviewPurchaseOn() || !store || !sameOriginPost(request)) return false;
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated" || !isReviewPurchaser(session.user.email)) return false;
    return await fromTestShop(store, (await readAppPost(request.clone()))?.appTransaction);
  } catch { return false; }
}

/**
 * The iPhone app asks this just before Apple's payment sheet. It says no when the household already has a membership, or
 * another way to buy is open, and otherwise holds the household's place for 26 hours, longer than a parent or bank has to approve it, and then until Apple's missed messages were read (kwa_held). It takes no payment and grants nothing.
 * `account` is the mark of the adult the screen was drawn for (account-mark.ts). `attempt` is the id the screen made for this press of Subscribe: the same one may ask again, another waits. With `cancelled: true`
 * nothing was bought, and that attempt's place is given back. With `waiting: true` Apple is waiting for somebody's
 * approval: the 26 hours start again, and that attempt can't be started twice.
 * `testShopOnly` tells the app to check for Apple's test shop once more, right before the sheet (AppleStore.swift).
 */
export async function POST(request: Request): Promise<Response> {
  if (!isIosStoreApp(request.headers.get("user-agent")) || !(appleSalesOpen(request.headers.get("host")) || await reviewing(request))) return closed();
  if (!sameOriginPost(request)) return answer({ reason: "origin" }, 403);
  // Nobody can start to pay unless we could also receive it.
  const store = appleStore(); const db = store ? getDb() : null;
  if (!db) return answer({ reason: "unavailable" }, 503);
  try {
    const body = await readAppPost(request);
    if (typeof body?.attempt !== "string" || !UUID.test(body.attempt)) return answer({ reason: "attempt" }, 400);
    if (body.cancelled === true) {
      // The start answer's token says whose place it is, so a start that is answered after somebody else has signed in can still be given back
      // (roll-141 J01-4). Nobody can guess the two ids together, and all they do is end that one wait. Who is signed in doesn't count.
      const holder = accountToken(typeof body.accountToken === "string" ? body.accountToken : null);
      if (holder) {
        const { error } = await db.rpc("kwa_release", { adult: holder, attempt: body.attempt });
        return error ? answer({ released: false }, 503) : answer({ released: true });
      }
      const session = await getAdultSession();
      if (session.status !== "authenticated") return answer({ released: false }, session.status === "unavailable" ? 503 : 401);
      const { error } = await db.rpc("kwa_release", { adult: session.user.id, attempt: body.attempt });
      return error ? answer({ released: false }, 503) : answer({ released: true });
    }
    if (typeof body.productId !== "string" || !appleProductsOnSale().includes(body.productId)) return answer({ reason: "product" }, 400);
    if (body.waiting === true) {
      const session = await getAdultSession();
      if (session.status !== "authenticated") return answer({ held: false }, session.status === "unavailable" ? 503 : 401);
      if (body.account !== accountMark(session.user.id)) return answer({ held: false }, 409);
      const { error } = await db.rpc("kwa_wait", { adult: session.user.id, product: body.productId, attempt: body.attempt });
      return error ? answer({ held: false }, 503) : answer({ held: true });
    }
    const session = await getAdultSession();
    if (session.status === "unavailable") return answer({ reason: "unavailable" }, 503);
    const token = session.status === "authenticated" ? accountToken(session.user.id) : null;
    if (session.status !== "authenticated" || !token) return answer({ reason: "sign_in" }, 401);
    // No reviewer account ever starts a real purchase, whether or not sales are open or review sign-in is on, and only the
    // "never had" and "expired" ones start a test purchase.
    const reviewer = isReviewerAddress(session.user.email);
    if (reviewer && !(isReviewPurchaser(session.user.email) && await fromTestShop(store!, body.appTransaction))) return closed();
    if (!wordsApproved(body.productId)) return answer({ reason: "unavailable" }, 503);
    // Somebody else has signed in since the screen was drawn. No place is held on their account, and the screen asks to sign in again.
    if (body.account !== accountMark(session.user.id)) return answer({ reason: "sign_in" }, 401);
    // The same adult on a second phone waits too: another Apple Account there could pay for a second membership. Reviewers share one
    // account between phones and never really pay, so they don't. The database also knows a reviewer whose address has changed.
    const { data, error } = await db.rpc("kwa_start", { adult: session.user.id, product: body.productId, sharing: syncLive(), attempt: body.attempt, reviewing: reviewer });
    if (!error && data === "reviewer") return closed();
    if (error || (data !== null && !REASONS.has(data))) return answer({ reason: "unavailable" }, 503);
    return data === null ? answer({ accountToken: token, account: accountMark(session.user.id), ...(reviewer ? { testShopOnly: true } : {}) }) : answer({ reason: data }, 409);
  } catch { return answer({ reason: "unavailable" }, 503); }
}
