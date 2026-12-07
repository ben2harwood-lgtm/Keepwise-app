/** Team 12: save the signed-in member's two opt-in email choices (check-in reminders, weekly radar). */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { saveChoices } from "../../../../lib/notices/choices";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/library/emails?result=${result}` } });
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  // Only the two checkboxes and the marker that the form was sent; a box left unticked is simply absent.
  const keys = [...form.keys()];
  if (form.get("form") !== "emails" || keys.some((k) => !["form", "checkin", "radar"].includes(k)) ||
      keys.length !== new Set(keys).size || ["checkin", "radar"].some((k) => form.has(k) && form.get(k) !== "on")) {
    return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  }
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") {
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Flibrary%2Femails" } });
    }
    const db = getDb();
    if (!db) return back("held");
    await saveChoices(db, session.user.id, { checkin: form.has("checkin"), radar: form.has("radar") });
    return back("saved");
  } catch { return back("held"); }
}
