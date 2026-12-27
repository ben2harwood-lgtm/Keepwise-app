/**
 * Team 12: "Save your confirmation". Gives the signed-in buyer their purchase confirmation as a file to
 * keep (a durable medium). A download can break off, so sending the file opens nothing. The buyer then presses "open your
 * library" (saved=yes), which records that they have it and opens the membership (lib/notices/waiting.ts); afterwards, and for refunded payments, it gives the same copy again.
 */
import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS, appOrigin, readAuthForm, sameOriginPost } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { confirmationDownloaded, confirmationSaved, purchaseCopy, waitingConfirmation } from "../../../../lib/notices/waiting";
import { isStoreApp } from "../../../../lib/store-app";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const back = (result: string) => new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: `/library?confirmation=${result}` } });
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginPost(request)) return new Response("Forbidden", { status: 403, headers: AUTH_HEADERS });
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS }); }
  const invoice = form.get("invoice") ?? "";
  const saved = form.get("saved") === "yes";
  if ([...form.keys()].some((k) => k !== "invoice" && !(k === "saved" && saved)) || !/^[A-Za-z0-9_]{1,255}$/.test(invoice)) {
    return new Response("Invalid request", { status: 400, headers: AUTH_HEADERS });
  }
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/sign-in?next=%2Flibrary" } });
    const db = getDb(); const origin = appOrigin();
    if (!db || !origin) return back("held");
    if (saved) {
      // The apps can't save the file, so nothing sent from one can say it was saved.
      if (isStoreApp(request.headers.get("user-agent")) || !(await confirmationSaved(db, session.user.id, invoice))) return back("held");
      return new Response(null, { status: 303, headers: { ...AUTH_HEADERS, Location: "/library" } });
    }
    const waiting = await waitingConfirmation(db, session.user.id, origin);
    let copy = waiting && waiting.invoice === invoice ? waiting : null;
    if (copy) {
      // The apps can't save this attachment (brief A8), so an app request must not record the copy as given.
      // There the membership opens once the email is delivered, or from a browser (the form is hidden in the apps).
      if (isStoreApp(request.headers.get("user-agent"))) return back("held");
      if (!(await confirmationDownloaded(db, session.user.id, invoice))) return back("held");
    } else {
      // Already given (or refunded): the same copy, any time, so an interrupted download can be fetched again.
      copy = await purchaseCopy(db, session.user.id, origin, invoice);
      if (!copy) return back("done");
    }
    return new Response(copy.rendered.html, { status: 200, headers: { ...AUTH_HEADERS, "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="keepwise-confirmation-${invoice}.html"` } });
  } catch { return back("held"); }
}
