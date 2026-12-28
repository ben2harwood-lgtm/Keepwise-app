import { getAdultSession } from "../../../../lib/auth/session";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { getDb } from "../../../../lib/db";
import { accountExport } from "../../../../lib/billing/account";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const session = await getAdultSession();
    if (session.status === "unavailable") throw new Error("unavailable");
    if (session.status !== "authenticated") return new Response("Sign in required", { status: 401, headers: AUTH_HEADERS });
    const db = getDb(); if (!db) throw new Error("unavailable");
    const records = await accountExport(db, session.user);
    return Response.json({ email: session.user.email, ...records,
      scope: "Your account email, purchases, subscriptions, invoice payments, refunds, any subscription through Apple and any Founding Families free year. Amounts are in pence (GBP), except Apple's, which are in thousandths of the currency shown. " +
        "For subscription totals, use payments for the first charge and renewals. Each subscription links to its original purchase by intent_id. " +
        "Browser plans are exported separately from the plan page." },
    { headers: { ...AUTH_HEADERS, "Content-Disposition": 'attachment; filename="account-purchases.json"' } });
  } catch { return new Response("Export unavailable", { status: 503, headers: AUTH_HEADERS }); }
}
