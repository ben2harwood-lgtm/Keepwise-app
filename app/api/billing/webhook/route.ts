import { getDb } from "../../../../lib/db";
import { stripeConfig, receiveStripeEvent } from "../../../../lib/billing/fulfilment";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response> {
  const config = stripeConfig();
  const db = config?.webhookSecret ? getDb() : null;
  if (!config?.webhookSecret || !db) return new Response("Billing unavailable", {
    status: 503, headers: { "Cache-Control": "no-store" },
  });
  return receiveStripeEvent(request, config, db);
}
