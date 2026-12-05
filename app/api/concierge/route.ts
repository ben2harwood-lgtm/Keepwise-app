import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkNoChildPii } from "@/lib/pii";

/**
 * POST /api/concierge - Concierge enquiry capture.
 *
 * Adult contact data only. Broad age bands and household scope are allowed; child
 * names, schools, screenshots, messages, account handles and incident detail are
 * explicitly not requested.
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

  const {
    contact_name,
    email,
    age_bands,
    household_scope,
    preferred_contact,
    message,
    parent_carer_confirmed,
  } = (body ?? {}) as {
    contact_name?: string;
    email?: string;
    age_bands?: string[];
    household_scope?: string;
    preferred_contact?: string;
    message?: string;
    parent_carer_confirmed?: boolean;
  };

  if (
    !contact_name ||
    !email ||
    !household_scope ||
    parent_carer_confirmed !== true
  ) {
    return NextResponse.json(
      { ok: false, error: "missing_fields" },
      { status: 400 },
    );
  }

  const db = getDb();
  if (db) {
    // supabase-js v2 resolves to { error } instead of throwing — a silent
    // insert failure here would lose a paying-intent enquiry (register F1).
    const { error } = await db.from("enquiries").insert({
      kind: "concierge",
      contact_name,
      email,
      organisation: null,
      role: null,
      message: message ?? null,
      props_jsonb: {
        age_bands: Array.isArray(age_bands) ? age_bands : [],
        household_scope,
        preferred_contact: preferred_contact ?? null,
        parent_carer_confirmed,
      },
    });
    if (error) {
      console.error("concierge enquiry insert failed", error);
      return NextResponse.json(
        { ok: false, error: "storage_failed" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
