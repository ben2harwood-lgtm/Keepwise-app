import { AUTH_HEADERS } from "../../../../../lib/auth/policy";
import { readAppPost } from "../../../../../lib/billing/apple/app-post";
import { recordNotice } from "../../../../../lib/billing/apple/record";
import { NotSigned } from "../../../../../lib/billing/apple/signed";
import { appleStore } from "../../../../../lib/billing/apple/store";
import { getDb } from "../../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Apple's messages about renewals, refunds and cancellations. Apple's signature is the only thing that lets one in. It stays
 * open whether or not anything is on sale. Apple takes 200 to 206 as delivered. After any
 * other answer it tries a real purchase's message five more times over about three days, and a test one never. The daily check finds what never came.
 */
export async function POST(request: Request): Promise<Response> {
  const store = appleStore(); const db = store ? getDb() : null;
  const say = (status: number) => new Response(null, { status, headers: AUTH_HEADERS });
  if (!store || !db) return say(503);
  try {
    await recordNotice(db, store, (await readAppPost(request))?.signedPayload);
    return say(200);
  } catch (error) {
    if (error instanceof NotSigned) return say(400);
    console.error("apple_notice_not_recorded");
    return say(503);
  }
}
