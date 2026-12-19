/**
 * Team 12: one-click unsubscribe from an opt-in email (RFC 8058). Mail apps POST here with the
 * body "List-Unsubscribe=One-Click" and the signed link's query; our own page posts the same fields
 * as a form. The HMAC in the link is the only authority: no session, no cookies. GET does nothing,
 * so link scanners can't unsubscribe anyone.
 */
import { AUTH_HEADERS, readAuthForm } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { readUnsubscribe } from "../../../../lib/notices/tokens";
import { unsubscribe } from "../../../../lib/notices/choices";
import { stopCircleReminders } from "../../../../lib/circle/reminders";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  const query = new URL(request.url).searchParams;
  const fromPage = form.get("from") === "page";
  const pick = (name: string) => (fromPage ? form.get(name) : query.get(name)) ?? undefined;
  if (!fromPage && form.get("List-Unsubscribe") !== "One-Click") return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  const target = readUnsubscribe({ u: pick("u"), k: pick("k"), t: pick("t") });
  const page = (state: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/emails/unsubscribe?state=${state}` } });
  if (!target) return fromPage ? page("invalid") : new Response("Invalid link", { status: 400, headers: AUTH_HEADERS });
  const db = getDb();
  try {
    if (!db) throw new Error("unavailable");
    if (target.kind === "circle") await stopCircleReminders(db, target.userId);
    else await unsubscribe(db, target.userId, target.kind);
  } catch {
    return fromPage ? page("held") : new Response("Try again later", { status: 503, headers: AUTH_HEADERS });
  }
  return fromPage ? page(`done-${target.kind}`) : new Response("Unsubscribed", { status: 200, headers: AUTH_HEADERS });
}
