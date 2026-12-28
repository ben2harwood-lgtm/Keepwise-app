import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ApplePaywall } from "@/components/apple/ApplePaywall";
import { APPLE_PRODUCT_IDS, accountToken, appleIapEnabled, isIosStoreApp } from "@/lib/apple-iap/config";
import { applePaywallCopy } from "@/lib/apple-iap/copy";
import { AdultPage } from "@/components/household/AdultPage";
import { adultTag } from "@/lib/household/adult-tag";
import { getAdultSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership", robots: { index: false, follow: false } };

/** A7-1: the iPhone purchase screen. Only inside the iPhone app, only with KEEPWISE_APPLE_IAP=1, only with its wording. */
export default async function AppleMembershipPage() {
  if (!appleIapEnabled()) notFound();
  if (!isIosStoreApp((await headers()).get("user-agent"))) notFound();
  const copy = applePaywallCopy();
  if (!copy) notFound();
  const session = await getAdultSession();
  // Never buys without the signed-in account: no token means the screen asks the person to sign in first.
  const token = session.status === "authenticated" ? accountToken(session.user.id) : null;
  const paywall = <ApplePaywall copy={copy} productIds={APPLE_PRODUCT_IDS} accountToken={token} />;
  // Buying is for this adult alone, so the browser check refuses the page to anyone else who has since signed in.
  return session.status === "authenticated" ? <AdultPage owner={adultTag(session.user.id)}>{paywall}</AdultPage> : paywall;
}
