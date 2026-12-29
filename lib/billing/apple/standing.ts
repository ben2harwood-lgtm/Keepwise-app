import type { SupabaseClient } from "@supabase/supabase-js";
import { APPLE_PRODUCTS } from "../../apple-iap/config";
import { claimSignedOff } from "../../trust/claims";
import type { Plan } from "../../pricing";
import { ukDay } from "../membership-account";

/** The adult's own subscription through Apple, for display. It never grants access (lib/access.ts does). */
export interface AppleStanding {
  plan: Plan; status: "active" | "grace" | "retry" | "expired" | "revoked"; autoRenew: boolean; until: string | null; open: boolean;
  /** They, or someone else in their household, also pay another way. */
  twice: boolean;
}
export async function appleStanding(db: SupabaseClient, adult: string): Promise<AppleStanding | null> {
  const { data, error } = await db.rpc("kwa_standing", { adult });
  if (error) throw new Error("apple_standing_unavailable");
  if (!data) return null;
  if (!APPLE_PRODUCTS.some(({ plan }) => plan === data.plan) || typeof data.status !== "string") throw new Error("apple_standing_unavailable");
  return { plan: data.plan, status: data.status, autoRenew: data.auto_renew === true, until: data.until ?? null, open: data.open === true, twice: data.twice === true };
}

/** Until when a purchase they started with Apple may still go through, such as one a parent has to approve. Null: none is on its way. */
export async function appleWaiting(db: SupabaseClient, adult: string): Promise<string | null> {
  const { data, error } = await db.rpc("kwa_waiting", { adult });
  if (error || (data !== null && (typeof data !== "string" || !Number.isFinite(Date.parse(data))))) throw new Error("apple_waiting_unavailable");
  return data;
}

/** Apple's own pages. Only Apple can cancel or refund what Apple took. */
export const APPLE_MANAGE = "https://apps.apple.com/account/subscriptions";
export const APPLE_REFUND = "https://reportaproblem.apple.com";

/** CLM-400-236 and 237. Hidden until approved, like every line with an id. */
export const APPLE_ACCOUNT = {
  paid: "You bought this subscription through Apple.",
  renews: (date: string) => `It renews automatically. Your current period ends on ${date}.`,
  stopped: (date: string) => `It will not renew. It ends on ${date}.`,
  grace: "Apple could not take your last payment. Check your payment details with Apple to keep your membership.",
  retry: "Apple couldn’t take your last payment. Access through this subscription is paused. Apple may try to charge you again. Check your payment details or cancel with Apple.",
  ended: "It has ended.",
  manage: "Manage or cancel with Apple",
  refund: "Ask Apple for a refund",
  twice: "Your household may be paying for KeepWise twice, including through Apple. Check which subscription to keep before anyone cancels. Only the person who bought a subscription can cancel it. If you need help, email us.",
} as const;
export const appleLinesReady = () => claimSignedOff("CLM-400-236");
export const appleTwiceReady = () => claimSignedOff("CLM-400-237");

export function appleLine(a: AppleStanding): string {
  if (a.status === "grace") return APPLE_ACCOUNT.grace;
  if (a.status === "retry") return APPLE_ACCOUNT.retry;
  if (!a.open || !a.until) return APPLE_ACCOUNT.ended;
  return (a.autoRenew ? APPLE_ACCOUNT.renews : APPLE_ACCOUNT.stopped)(ukDay(a.until));
}
