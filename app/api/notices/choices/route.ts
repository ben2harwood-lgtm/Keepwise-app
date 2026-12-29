/** Save only the signed-in member's quarterly reminder choice. */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { adultTag } from "../../../../lib/household/adult-tag";
import { getDb } from "../../../../lib/db";
import { saveCheckin } from "../../../../lib/notices/choices";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/library/emails?result=${result}` } });
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  // Reject stale radar forms. An unticked check-in box is absent.
  const keys = [...form.keys()];
  if (form.get("form") !== "emails" || keys.some((k) => !["form", "owner", "checkin"].includes(k)) ||
      keys.length !== new Set(keys).size || (form.has("checkin") && form.get("checkin") !== "on")) {
    return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  }
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Flibrary%2Femails" } });
    }
    // A form left open by one adult never changes the choice of the one who has signed in since.
    if (form.get("owner") !== adultTag(session.user.id)) return back("held");
    const db = getDb();
    if (!db) return back("held");
    await saveCheckin(db, session.user.id, form.has("checkin"));
    return back("saved");
  } catch { return back("held"); }
}
