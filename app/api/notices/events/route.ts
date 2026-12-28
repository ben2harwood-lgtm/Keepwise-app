/**
 * Team 12: the email provider's delivery webhook (Resend, signed with RESEND_WEBHOOK_SECRET). A delivered
 * email opens the membership (purchase confirmation) and starts the clock to cancel; a bounced one is sent
 * again (lib/notices/events.ts, kwn_delivery_event).
 */
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { deliveryEvent, verifyEvent } from "../../../../lib/notices/events";
import { WEBHOOK_SECRET } from "../../../../lib/notices/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim() ?? "";
  if (!WEBHOOK_SECRET.test(secret)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  const body = await request.text();
  if (body.length > 64_000 || !verifyEvent(secret, { id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"), signature: request.headers.get("svix-signature") }, body)) {
    return Response.json({ error: "signature" }, { status: 400, headers: AUTH_HEADERS });
  }
  const event = deliveryEvent(body);
  if (!event) return Response.json({ ok: true }, { headers: AUTH_HEADERS });
  const db = getDb();
  if (!db) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  // Any of these events means the provider accepted the email. Record that first, in case the run that sent it could not.
  if (event.request) {
    const accepted = await db.rpc("kwn_accepted", { send: event.request.send, basis_ms: event.request.basis, provider: event.providerId, at: event.at.toISOString() });
    if (accepted.error || typeof accepted.data !== "boolean") return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
  const result = await db.rpc("kwn_delivery_event", { provider: event.providerId, event: event.event, at: event.at.toISOString() });
  // A failure asks the provider to try again later. An id not recorded yet waits for its send (kwn_finish).
  if (result.error || typeof result.data !== "boolean") {
    return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  }
  return Response.json({ ok: true }, { headers: AUTH_HEADERS });
}
