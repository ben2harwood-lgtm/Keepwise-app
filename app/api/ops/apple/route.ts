/** The Apple catch-up run. Only the timer, holding NOTICES_JOB_SECRET (32+ characters), may call it. */
import { createHash, timingSafeEqual } from "node:crypto";
import { AUTH_HEADERS } from "../../../../lib/auth/policy";
import { catchUp } from "../../../../lib/billing/apple/catch-up";
import { appleStore } from "../../../../lib/billing/apple/store";
import { getDb } from "../../../../lib/db";
import { senderFromEnv } from "../../../../lib/notices/provider";
import { RequestBudget } from "../../../../lib/notices/request-budget";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();
function authorised(request: Request): boolean {
  const secret = process.env.NOTICES_JOB_SECRET ?? ""; const header = request.headers.get("authorization") ?? "";
  return secret.length >= 32 && header.startsWith("Bearer ") && timingSafeEqual(digest(header.slice(7)), digest(secret));
}

export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "not_allowed" }, { status: 404, headers: AUTH_HEADERS });
  const store = appleStore(); const client = getDb();
  // Not set up yet is a choice, not a fault (workers/timer/worker.mjs).
  if (!store) return Response.json({ error: "apple_off" }, { status: 409, headers: AUTH_HEADERS });
  if (!client) return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS });
  const budget = new RequestBudget();
  try {
    const result = await catchUp(budget.db(client), store, senderFromEnv(process.env, budget.fetch()), new Date(), budget, budget.fetch());
    return Response.json(result, { status: result.failed ? 500 : 200, headers: AUTH_HEADERS });
  } catch { return Response.json({ error: "unavailable" }, { status: 503, headers: AUTH_HEADERS }); }
}
