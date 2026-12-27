import { headers } from "next/headers";
import { liveCheckoutAllowed } from "../checkout";
import { canSell } from "../legal";
import { senderSettings } from "../notices/provider";
import { stripeConfig, type StripeConfig } from "./fulfilment";

/**
 * The payment settings when this site can take money at the address asked for, or null. Every button that starts a charge,
 * the POST behind it and the purchase terms ask this, so none is open without the others. Buying needs a confirmation
 * email, so it needs a real sender too.
 */
export function paymentsAvailable(host: string | null): StripeConfig | null {
  const config = canSell() ? stripeConfig() : null;
  return config?.webhookSecret && liveCheckoutAllowed(config.mode, host) && senderSettings()?.kind === "resend" ? config : null;
}
export const requestHost = (request: Request) => request.headers.get("host") ?? new URL(request.url).host;
/** For a page rendered per request. The set-up address alone settles most cases, so it is asked first. */
export async function paymentsHere(): Promise<StripeConfig | null> {
  return paymentsAvailable(null) && paymentsAvailable((await headers()).get("host"));
}
