/** Server-only: the signed-in adult's Family Plus answer from their own records. Any failure denies. */
import { getAdultSession } from "../auth/session";
import { getDb } from "../db";
import { accountPurchases } from "../billing/account";
import { memberSubscription } from "../billing/membership-account";
import { holdsFamilyPlus } from "./family-plus";

export async function currentAdultHoldsFamilyPlus(): Promise<boolean> {
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return false;
    const db = getDb();
    if (!db) return false;
    const [purchases, sub] = await Promise.all([accountPurchases(db, session.user), memberSubscription(db, session.user)]);
    const purchase = sub ? purchases.find(p => p.id === sub.intentId) : undefined;
    return holdsFamilyPlus(session.user, sub, { purchase });
  } catch {
    return false;
  }
}
