import { readRecord } from "@/contracts/primitives";
import { getDb } from "@/lib/db";
import { countableEvent, measurementEnabled, type EventType } from "@/lib/events";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!measurementEnabled()) return new Response(null, { status: 404 });

  const body = await req.json().catch(() => null);
  const event = readRecord<{ type: EventType }>(body, { type: countableEvent });
  if (!event) return Response.json({ ok: false, error: "invalid_event" }, { status: 400 });

  try {
    const db = getDb();
    if (db) {
      const { error } = await db.from("events").insert({ type: event.type });
      if (!error) return Response.json({ ok: true }, { status: 202 });
    }
  } catch {
    // Never pass database details into logs or the response.
  }
  return Response.json({ ok: false, error: "unavailable" }, { status: 503 });
}
