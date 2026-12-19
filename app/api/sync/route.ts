/**
 * POST /api/sync: end-to-end encrypted household sync (G3-SYNC, docs/sync/G3-SYNC-DESIGN.md).
 * Signed-in adults only, same origin only, never cached. The body carries public keys, wrapped keys and
 * ciphertext; this route never decrypts or logs it. Off (404) unless lib/sync/switch.ts says live; while paused only "leave" is accepted.
 */
import { getAdultSession } from "../../../lib/auth/session";
import { AUTH_HEADERS, sameOriginPost } from "../../../lib/auth/policy";
import { getDb } from "../../../lib/db";
import { hasLibraryAccess } from "../../../lib/access";
import { syncLive, syncPaused } from "../../../lib/sync/switch";
import { MAX_SYNC_BODY_CHARS, SyncError, handleSync, readSyncRequest } from "../../../lib/sync/server";

export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: AUTH_HEADERS });

/** Reads at most `limit` bytes. "too_large" if longer; "invalid" if missing or not UTF-8. Never buffers more. */
async function readCapped(request: Request, limit: number): Promise<{ text: string } | { error: "too_large" | "invalid" }> {
  const reader = request.body?.getReader();
  if (!reader) return { error: "invalid" };
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    length += result.value.byteLength;
    if (length > limit) { await reader.cancel().catch(() => undefined); return { error: "too_large" }; }
    chunks.push(result.value);
  }
  const all = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(all) }; } catch { return { error: "invalid" }; }
}

export async function POST(request: Request) {
  // One switch (lib/sync/switch.ts): off answers 404 like any unlisted route; paused allows only leaving.
  const live = syncLive(); const paused = syncPaused();
  if (!live && !paused) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  if (!sameOriginPost(request)) return reply({ error: "request_not_allowed" }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ error: "invalid_request" }, 415);
  const header = request.headers.get("content-length");
  if (header !== null && !/^\d{1,9}$/.test(header)) return reply({ error: "invalid_request" }, 400);
  if (Number(header ?? "0") > MAX_SYNC_BODY_CHARS) return reply({ error: "too_large" }, 413);

  // Who is asking before reading the body, so an unsigned-in caller can't make the server hold anything.
  const session = await getAdultSession();
  if (session.status !== "authenticated") return reply({ error: "sign_in_required" }, 401);
  const read = await readCapped(request, MAX_SYNC_BODY_CHARS);
  if ("error" in read) return read.error === "too_large" ? reply({ error: "too_large" }, 413) : reply({ error: "invalid_request" }, 400);
  const text = read.text;
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return reply({ error: "invalid_request" }, 400); }
  const body = readSyncRequest(parsed);
  if (!body) return reply({ error: "invalid_request" }, 400);
  if (!live && body.action !== "leave") return reply({ error: "sync_paused" }, 403);

  const db = getDb();
  if (!db) return reply({ error: "sync_unavailable" }, 503);
  try {
    const result = await handleSync(db, session.user.id, body, hasLibraryAccess(session.user));
    return reply(result.body, result.status);
  } catch (error) {
    if (error instanceof SyncError) return reply({ error: error.code }, error.status);
    return reply({ error: "sync_unavailable" }, 503);
  }
}
