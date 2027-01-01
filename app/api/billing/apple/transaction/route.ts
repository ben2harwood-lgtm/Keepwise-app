import { getAdultSession } from "../../../../../lib/auth/session";
import { AUTH_HEADERS, sameOriginPost } from "../../../../../lib/auth/policy";
import { recentlyProved } from "../../../../../lib/auth/renewal";
import { readAppPost } from "../../../../../lib/billing/apple/app-post";
import { accountMark } from "../../../../../lib/billing/apple/account-mark";
import { recordFromApp } from "../../../../../lib/billing/apple/record";
import { NotSigned } from "../../../../../lib/billing/apple/signed";
import { appleStore } from "../../../../../lib/billing/apple/store";
import { isIosStoreApp } from "../../../../../lib/apple-iap/config";
import { getDb } from "../../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const answer = (body: object, status = 200) => Response.json(body, { status, headers: AUTH_HEADERS });
/** Sent on for the record only. Nobody can claim a purchase made with no account: kwa_apply in kwa_r113_fixes.sql leaves it to support. */
const FRESH_SECONDS = 600;

/**
 * The iPhone app hands over a payment Apple has signed. It stays open whether or not anything is on sale, because somebody has
 * already paid. The app finishes the payment with Apple only after `recorded: true` for the account it asked for, or `over`: its
 * account has gone and Apple says it has ended, so it opens nothing for anybody. It keeps and resends it after any 5xx. A refusal
 * never says anything about another account. `account` is the mark of the adult the page is for (account-mark.ts): a Restore always has
 * it. The every-page sync doesn't know it and never restores, so the account Apple holds decides there.
 */
export async function POST(request: Request): Promise<Response> {
  const store = appleStore();
  if (!store || !isIosStoreApp(request.headers.get("user-agent"))) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  if (!sameOriginPost(request)) return answer({ recorded: false, reason: "origin" }, 403);
  const db = getDb();
  if (!db) return answer({ recorded: false }, 503);
  try {
    const body = await readAppPost(request);
    if (typeof body?.signedTransaction !== "string" || (body.restore !== undefined && typeof body.restore !== "boolean")) return answer({ recorded: false, reason: "request" }, 400);
    const session = await getAdultSession();
    if (session.status === "unavailable") return answer({ recorded: false }, 503);
    if (session.status !== "authenticated") return answer({ recorded: false, reason: "sign_in" }, 401);
    const { user, signedInAt } = session;
    // The page says whose purchase or Restore this is. Somebody else has signed in since: refused before anything is read or asked of
    // Apple, so a Restore is only ever for the account that pressed it, retries included (roll-144 J01-6).
    if ((body.restore === true || body.account !== undefined) && body.account !== accountMark(user.id)) return answer({ recorded: false, reason: "sign_in" }, 401);
    const result = await recordFromApp(db, store, body.signedTransaction,
      { adult: user, restore: body.restore === true, fresh: recentlyProved(signedInAt, FRESH_SECONDS) });
    if (result.outcome === "recorded") return answer({ recorded: true, access: result.access, until: result.until, account: accountMark(user.id) });
    if (result.outcome === "sign_in_again") return answer({ recorded: false, reason: "sign_in_again" }, 401);
    return answer({ recorded: false, reason: result.outcome === "other_account" || result.outcome === "over" ? result.outcome : "needs_support" }, 409);
  } catch (error) {
    if (error instanceof NotSigned) return answer({ recorded: false, reason: "needs_support" }, 409);
    return answer({ recorded: false }, 503);
  }
}
