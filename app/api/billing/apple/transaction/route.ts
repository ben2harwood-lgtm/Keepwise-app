/**
 * A7-1 stub for Apple signed transactions. 404 while KEEPWISE_APPLE_IAP is off. With it on, 501 "not yet": it reads
 * nothing, grants nothing and never accepts, so the app leaves every transaction unfinished for StoreKit to redeliver.
 * The real handler (verify the JWS, match appAccountToken to the account, grant membership) is A7-3.
 */
import { appleIapEnabled } from "../../../../../lib/apple-iap/config";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(): Promise<Response> {
  if (!appleIapEnabled()) return new Response("Not found", { status: 404, headers: { ...NO_STORE, "content-type": "text/plain; charset=utf-8" } });
  return Response.json({ error: "not yet" }, { status: 501, headers: NO_STORE });
}
