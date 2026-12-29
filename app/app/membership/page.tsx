import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ApplePaywall } from "@/components/apple/ApplePaywall";
import { accountToken, isIosStoreApp } from "@/lib/apple-iap/config";
import { applePaywallCopy, applePaywallGatedCopy, appleRecoveryCopy } from "@/lib/apple-iap/copy";
import { AdultPage } from "@/components/household/AdultPage";
import { adultTag } from "@/lib/household/adult-tag";
import { accountMark } from "@/lib/billing/apple/account-mark";
import { appleProductsOnSale, appleRecoveryOn, appleSalesOpen, reviewPurchaseOn } from "@/lib/apple-iap/review";
import { appleBuyerFree } from "@/lib/apple-iap/link";
import { isReviewPurchaser } from "@/lib/auth/reviewer";
import { getAdultSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership", robots: { index: false, follow: false } };

/** A7-1: the iPhone purchase screen. Only inside the iPhone app, only with KEEPWISE_APPLE_IAP=1, only with its wording. */
export default async function AppleMembershipPage() {
  if (!isIosStoreApp((await headers()).get("user-agent"))) notFound();
  const open = appleSalesOpen((await headers()).get("host"));
  // Roll-85 Q02 J01-1: with sales closed the screen still serves Restore and Manage while payments can be recovered.
  const recovering = appleRecoveryOn();
  if (!open && !reviewPurchaseOn() && !recovering) notFound();
  const full = applePaywallCopy();
  // Roll-106 Q07 J01-1: Restore and Manage don't wait for the lines about buying.
  const copy = full ?? (recovering ? appleRecoveryCopy() : null);
  if (!copy) notFound();
  const session = await getAdultSession();
  // While sales are closed only Apple's reviewer may buy, on the "never had" or "expired" account (lib/apple-iap/review.ts).
  const reviewing = !open && reviewPurchaseOn() && session.status === "authenticated" && isReviewPurchaser(session.user.email);
  if (!open && !reviewing && !recovering) notFound();
  // Never buys without a signed-in account: signed out, the screen asks the person to sign in first. The token Apple
  // links a purchase to comes from POST /api/billing/apple/start, asked just before Apple's sheet.
  const user = session.status === "authenticated" && accountToken(session.user.id) !== null ? session.user : null;
  // Roll-85 Q02 J01-4: Subscribe only while this adult may buy here (sales open, or the reviewer) and nothing already pays
  // for them. Otherwise Restore and Manage only.
  const buying = full !== null && (open || reviewing) && (user === null || await appleBuyerFree(user));
  const paywall = <ApplePaywall copy={copy} gated={applePaywallGatedCopy()} productIds={buying ? appleProductsOnSale() : []}
    signedIn={user !== null} accountHash={user ? accountMark(user.id) : null} buying={buying}
    reviewer={session.status === "authenticated" && isReviewPurchaser(session.user.email)} />;
  // Buying is for this adult alone, so the browser check refuses the page to anyone else who has since signed in.
  return user ? <AdultPage owner={adultTag(user.id)}>{paywall}</AdultPage> : paywall;
}
