import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkNoChildPii } from "@/lib/pii";

/**
 * POST /api/schools — school/PTA enquiry (spec §5.2, content `13`). B2B adult
 * contact capture. Stores the enquiry when Supabase is configured; otherwise it
 * accepts the request so local previews still work without secrets.
 *
 * Note: this is adult contact data (a staff/PTA member). It deliberately does NOT
 * collect child data; `organisation` is the institution, never a child's school.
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

  const { contact_name, email, organisation, role, message } = (body ?? {}) as {
    contact_name?: string;
    email?: string;
    organisation?: string;
    role?: string;
    message?: string;
  };

  if (!contact_name || !email || !organisation) {
    return NextResponse.json(
      { ok: false, error: "missing_fields" },
      { status: 400 },
    );
  }

  const db = getDb();
  if (db) {
    // supabase-js v2 resolves to { error } instead of throwing — a silent
    // insert failure here would lose a school enquiry (register F1).
    const { error } = await db.from("enquiries").insert({
      kind: "school",
      contact_name,
      email,
      organisation,
      role: role ?? null,
      message: message ?? null,
      props_jsonb: {},
    });
    if (error) {
      console.error("school enquiry insert failed", error);
      return NextResponse.json(
        { ok: false, error: "storage_failed" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
