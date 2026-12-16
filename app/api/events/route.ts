import { readRecord } from "../../../contracts/primitives";
import { getDb } from "../../../lib/db";
import { countableEvent, measurementEnabled, type EventType } from "../../../lib/events";
import { isFunnelEvent } from "../../../lib/funnel";
import { recordFunnelEvent } from "../../../lib/funnel-server";

export const runtime = "nodejs";

// A valid single string field never contains a comma. Reject duplicate keys before
// JSON.parse can collapse them, and preserve the 4 KiB limit for streamed bodies.
async function readEvent(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  return raw.includes(",") ? null : JSON.parse(raw);
}

export async function POST(req: Request) {
  if (!measurementEnabled()) return new Response(null, { status: 404 });

  const body = await readEvent(req).catch(() => null);
  const event = readRecord<{ type: EventType }>(body, { type: countableEvent });
  if (!event) return Response.json({ ok: false, error: "invalid_event" }, { status: 400 });

  if (isFunnelEvent(event.type)) return recordFunnelEvent(event.type, req);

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
