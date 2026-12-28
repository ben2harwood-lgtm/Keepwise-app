import { headers } from "next/headers";
import { getDb } from "../db";
import { syncLive } from "../sync/switch";
import { isIosStoreApp } from "./config";
import { applePaywallCopy } from "./copy";
import { appleSalesOpen } from "./review";

/** The words the website already uses for its own link to the membership (components/StandingNote.tsx, app/account). */
export const APPLE_MEMBERSHIP_LINK = "See the membership";

/**
 * Whether a page may link to the iPhone purchase screen (APPLE_PAYWALL_PATH) in place of the website's offer: the
 * iPhone app only, only while anybody at all may buy there, and only once the screen has its approved words. These are the
 * screen's own conditions, so the link never leads to a page that isn't there. Android, browsers and every build with
 * Apple sales closed get false, so nothing changes there.
 */
export function appleLinkFor(userAgent: string | null | undefined, host: string | null | undefined): boolean {
  return isIosStoreApp(userAgent) && appleSalesOpen(host) && applePaywallCopy() !== null;
}

/**
 * Whether to offer the purchase screen to this adult (null: nobody is signed in), for the request being answered. It asks
 * the database the question the start route asks, so nobody with a membership, a gift, a free year, a shared household or a
 * checkout still open is offered one they would be refused. Any doubt means no offer. Holds and changes nothing.
 */
export async function appleOfferTo(adult: { id: string } | null | undefined): Promise<boolean> {
  const asked = await headers();
  if (!appleLinkFor(asked.get("user-agent"), asked.get("host"))) return false;
  if (!adult) return true;
  try {
    const answer = await getDb()?.rpc("kwa_billing_source", { adult: adult.id, sharing: syncLive() });
    return !!answer && !answer.error && answer.data === null;
  } catch { return false; }
}
