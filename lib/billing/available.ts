import { headers } from "next/headers";
import { GIFT_SALES_READY, liveCheckoutAllowed } from "../checkout";
import { holdingOn } from "../holding";
import { canSell } from "../legal";
import { senderSettings } from "../notices/provider";
import { giftSaleWordingReady, requiredEmailWordingReady } from "../notices/wording";
import { salesShown } from "../release";
import { stripeConfig, stripePriceId, type StripeConfig } from "./fulfilment";

/**
 * The payment settings when this site can take money at the address asked for, or null. Every button that starts or
 * restarts a charge, the POST behind it and the purchase terms ask this, so none is open without the others. It is closed
 * in r0 and r0m, during the quiet opening, and for live keys until SUBSCRIPTION_BILLING_READY. Buying needs a
 * confirmation email, so it needs a real sender too, and live keys also need the wording the law asks for in our emails.
 */
export function paymentsAvailable(host: string | null): StripeConfig | null {
  const config = salesShown() && !holdingOn(host) && canSell() && stripePriceId("system") ? stripeConfig() : null;
  if (config?.mode === "live" && !requiredEmailWordingReady()) return null;
  return config?.webhookSecret && liveCheckoutAllowed(config.mode, host) && senderSettings()?.kind === "resend" ? config : null;
}
/** The same for buying a gift, which has its own switch and needs its own wording approved. Holding one never asks this. */
export function giftSalesAvailable(host: string | null): StripeConfig | null {
  const config = GIFT_SALES_READY && stripePriceId("gift") ? paymentsAvailable(host) : null;
  return config?.mode === "live" && !giftSaleWordingReady() ? null : config;
}
export const requestHost = (request: Request) => request.headers.get("host") ?? new URL(request.url).host;
/** For a page rendered per request. The set-up address alone settles most cases, so it is asked first. */
export async function paymentsHere(): Promise<StripeConfig | null> {
  return paymentsAvailable(null) && paymentsAvailable((await headers()).get("host"));
}
export async function giftSalesHere(): Promise<StripeConfig | null> {
  return giftSalesAvailable(null) && giftSalesAvailable((await headers()).get("host"));
}
