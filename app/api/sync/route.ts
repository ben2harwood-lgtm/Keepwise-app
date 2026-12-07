/**
 * POST /api/sync: end-to-end encrypted household sync (G3-SYNC, docs/sync/G3-SYNC-DESIGN.md).
 * Signed-in adults only, same origin only, never cached. The body carries public keys, wrapped keys and
 * ciphertext; this route never decrypts or logs it. Off (404) until "/api/sync" is on the launch list.
 */
import { getAdultSession } from "../../../lib/auth/session";
import { AUTH_HEADERS, sameOriginPost } from "../../../lib/auth/policy";
import { getDb } from "../../../lib/db";
import { hasLibraryAccess } from "../../../lib/access";
import { MAX_SYNC_BODY_CHARS, SyncError, handleSync, readSyncRequest } from "../../../lib/sync/server";

export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: AUTH_HEADERS });

export async function POST(request: Request) {
  if (!sameOriginPost(request)) return reply({ error: "request_not_allowed" }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "invalid_request" }, 415);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_SYNC_BODY_CHARS) return reply({ error: "too_large" }, 413);
  const text = await request.text();
  if (text.length > MAX_SYNC_BODY_CHARS) return reply({ error: "too_large" }, 413);
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return reply({ error: "invalid_request" }, 400); }
  const body = readSyncRequest(parsed);
  if (!body) return reply({ error: "invalid_request" }, 400);

  const session = await getAdultSession();
  if (session.status !== "authenticated") return reply({ error: "sign_in_required" }, 401);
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
