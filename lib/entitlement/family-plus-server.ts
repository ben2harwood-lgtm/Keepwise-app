/** Server-only: the signed-in adult's Family Plus answer from their own records. Any failure denies. */
import { getAdultSession } from "../auth/session";
import { getDb } from "../db";
import { accountPurchases } from "../billing/account";
import { memberSubscription } from "../billing/membership-account";
import { appleStanding } from "../billing/apple/standing";
import { holdsFamilyPlus } from "./family-plus";

export async function currentAdultHoldsFamilyPlus(): Promise<boolean> {
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return false;
    const db = getDb();
    if (!db) return false;
    // Bought through Apple: its own record says which plan. Never someone else's membership or a free year.
    if (session.user.viaApple && !session.user.viaHousehold) {
      const apple = await appleStanding(db, session.user.id);
      if (apple?.open) return apple.plan === "plus-year";
    }
    const [purchases, sub] = await Promise.all([accountPurchases(db, session.user), memberSubscription(db, session.user)]);
    const purchase = sub ? purchases.find(p => p.id === sub.intentId) : undefined;
    return holdsFamilyPlus(session.user, sub, { purchase });
  } catch {
    return false;
  }
}
