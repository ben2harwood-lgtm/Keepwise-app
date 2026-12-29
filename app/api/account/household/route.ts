/** Leave every shared household from the account page, live or paused (lib/sync/leave.ts). */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { adultTag } from "../../../../lib/household/adult-tag";
import { getDb } from "../../../../lib/db";
import { syncDisclosed } from "../../../../lib/sync/switch";
import { leaveAllHouseholds } from "../../../../lib/sync/leave";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/account?result=${result}` } });
export async function POST(request: Request): Promise<Response> {
  if (!syncDisclosed()) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  if ([...form.keys()].sort().join() !== "action,owner" || form.get("action") !== "leave") return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Faccount" } });
    // A page left open by one adult never acts for the one who has signed in since.
    if (form.get("owner") !== adultTag(session.user.id)) return back("held");
    const db = getDb();
    if (!db) return back("held");
    await leaveAllHouseholds(db, session.user.id);
    return back("left");
  } catch { return back("held"); }
}
