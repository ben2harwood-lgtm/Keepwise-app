import { after } from "next/server";
import { getDb } from "../../../../lib/db";
import { stripeConfig, receiveStripeEvent } from "../../../../lib/billing/fulfilment";
import { confirmationsOn, sendPurchaseConfirmations } from "../../../../lib/notices/after-payment";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response> {
  const config = stripeConfig();
  const db = config?.webhookSecret ? getDb() : null;
  if (!config?.webhookSecret || !db) return new Response("Billing unavailable", {
    status: 503, headers: { "Cache-Control": "no-store" },
  });
  const response = await receiveStripeEvent(request, config, db);
  // Team 12: a recorded first payment gets its purchase confirmation email at once (CCR reg 16).
  // Only when a sender is set up, so the webhook behaves exactly as before while email is off.
  if (response.ok && confirmationsOn()) after(() => sendPurchaseConfirmations(db));
  return response;
}
