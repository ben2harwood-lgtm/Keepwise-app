import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { foundingDigest, foundingOpen, readFoundingCode } from "../../../../lib/billing/founding";

export const runtime = "nodejs";
const redirect = (Location: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location } });

/** Redeem a Founding Families code. Free and invited: no payment, card or renewal is involved. */
export async function POST(request: Request): Promise<Response> {
  if (!foundingOpen()) return new Response("Not found", { status: 404, headers: AUTH_HEADERS });
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  try {
    const form = await readAuthForm(request);
    if (form.size !== 1 || form.getAll("code").length !== 1) return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
    const session = await getAdultSession();
    if (session.status !== "authenticated") return redirect("/sign-in?next=%2Ffounding");
    const code = readFoundingCode(form.get("code"));
    if (!code) return redirect("/founding?result=invalid");
    const db = getDb();
    if (!db) return redirect("/founding?result=held");
    const { error } = await db.rpc("kw_redeem_founding", { adult: session.user.id, digest: foundingDigest(code) });
    // The database refuses every bad code with this one message. Anything else is our fault, not the code's.
    if (error) return redirect(error.message === "founding_unavailable" ? "/founding?result=invalid" : "/founding?result=held");
    return redirect("/library");
  } catch {
    return redirect("/founding?result=held");
  }
}
