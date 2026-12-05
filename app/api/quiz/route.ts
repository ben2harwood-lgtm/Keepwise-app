import { NextResponse } from "next/server";
import { checkNoChildPii } from "@/lib/pii";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store", "Pragma": "no-cache" };

/** No authorised sender exists. Accept only an empty capability request, never
 * an email, answers, score or marketing consent. No database/provider is used. */
export async function POST(req: Request) {
  const invalid = () => NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400, headers });
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return invalid();
  let body: unknown;
  try {
    const reader = req.body?.getReader();
    if (!reader) return invalid();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256) { await reader.cancel(); return invalid(); }
      chunks.push(value);
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch { return invalid(); }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      !checkNoChildPii(body).ok || Object.keys(body).length !== 0) return invalid();
  return NextResponse.json({ ok: false, error: "email_unavailable" }, { status: 503, headers });
}
