import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { accountPurchases } from "../../../../lib/billing/account";
export const dynamic = "force-dynamic";
export async function GET() {
  const session = await getAdultSession();
  if (session.status !== "authenticated") return new Response("Sign in required", { status: 401, headers: AUTH_HEADERS });
  try {
    const db = getDb(); if (!db) throw new Error("unavailable");
    return Response.json({ email: session.user.email, purchases: await accountPurchases(db, session.user),
      scope: "Account email and purchase details only. Browser plans are exported separately from the plan page." },
    { headers: { ...AUTH_HEADERS, "Content-Disposition": 'attachment; filename="account-purchases.json"' } });
  } catch { return new Response("Export unavailable", { status: 503, headers: AUTH_HEADERS }); }
}
