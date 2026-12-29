/**
 * Team 12: the email provider's delivery events (Resend webhooks, signed the Svix way). Accepting an email
 * is not delivering it: a dated "sent" records dispatch, a "delivered" opens access, and a "bounced" event sends the notice again. "failed" and "suppressed" mean
 * the email never went, so they count as bounced.
 * Every other event is ignored.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** How far an event's signed time may be from ours (Svix's own tolerance). */
const TOLERANCE_MS = 5 * 60_000;

/** True when the body was signed with this webhook secret ("whsec_<base64>") within the last 5 minutes. */
export function verifyEvent(secret: string, headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string, now = new Date()): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature || !/^\d{1,12}$/.test(timestamp) || id.length > 200) return false;
  if (Math.abs(now.getTime() - Number(timestamp) * 1000) > TOLERANCE_MS) return false;
  if (!secret.startsWith("whsec_")) return false;
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  if (key.length === 0) return false;
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest();
  for (const part of signature.split(" ")) {
    const [version, value] = part.split(",", 2);
    if (version !== "v1" || !value) continue;
    const given = Buffer.from(value, "base64");
    if (given.length === expected.length && timingSafeEqual(given, expected)) return true;
  }
  return false;
}

export interface DeliveryEvent { providerId: string; event: "sent" | "delivered" | "bounced"; at: Date;
  /** The ledger send and the basis of its key, from our own tags (lib/notices/job.ts). */
  request?: { send: string; basis: number } }

/** Tags come back as a map. The list they were sent as is read too. */
function requestTag(tags: unknown): DeliveryEvent["request"] {
  const read = (name: string): unknown => Array.isArray(tags) ? tags.find((t) => t?.name === name)?.value
    : tags && typeof tags === "object" ? (tags as Record<string, unknown>)[name] : undefined;
  const send = read("send"); const basis = read("basis");
  return typeof send === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(send) && typeof basis === "string" && /^\d{13}$/.test(basis)
    ? { send, basis: Number(basis) } : undefined;
}

/** The delivery event in a verified body, or null for any event we don't act on. */
export function deliveryEvent(body: string): DeliveryEvent | null {
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return null; }
  const e = parsed as { type?: unknown; created_at?: unknown; data?: { email_id?: unknown; tags?: unknown } } | null;
  const event = e?.type === "email.sent" ? "sent" : e?.type === "email.delivered" ? "delivered" : ["email.bounced", "email.failed", "email.suppressed"].includes(String(e?.type)) ? "bounced" : null;
  const providerId = e?.data?.email_id;
  if (!event || typeof providerId !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(providerId)) return null;
  const at = typeof e?.created_at === "string" ? new Date(e.created_at) : new Date(NaN);
  if (event !== "bounced" && Number.isNaN(at.getTime())) return null;
  const request = requestTag(e?.data?.tags);
  return { providerId, event, at: Number.isNaN(at.getTime()) ? new Date() : at, ...(request ? { request } : {}) };
}
