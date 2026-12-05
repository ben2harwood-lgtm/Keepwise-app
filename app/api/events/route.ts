import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { EVENT_TYPES, type EventType } from "@/lib/events";
import { checkNoChildPii } from "@/lib/pii";

/**
 * POST /api/events — funnel event sink (spec §7.12). Cookieless. Persists to the
 * `events` table when the DB is configured; otherwise no-ops with 200 so the app
 * works locally/in preview without secrets.
 *
 * GUARDRAIL: rejects any payload carrying a child-PII field (spec §2).
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const pii = checkNoChildPii(body);
  if (!pii.ok) {
    return NextResponse.json(
      { ok: false, error: "child_pii_rejected", keys: pii.offendingKeys },
      { status: 422 },
    );
  }

  const { type, sessionId, props } = (body ?? {}) as {
    type?: string;
    sessionId?: string;
    props?: Record<string, unknown>;
  };

  if (!type || !EVENT_TYPES.includes(type as EventType)) {
    return NextResponse.json({ ok: false, error: "unknown_type" }, { status: 400 });
  }

  const db = getDb();
  if (db) {
    await db.from("events").insert({
      type,
      session_id: sessionId ?? null,
      props_jsonb: props ?? {},
    });
  }

  // 202 whether or not a DB is wired — analytics is best-effort.
  return NextResponse.json({ ok: true }, { status: 202 });
}
