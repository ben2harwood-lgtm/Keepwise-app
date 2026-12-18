"use server";

import { headers } from "next/headers";
import { answerScreened, type AskResult } from "../../lib/ask/answer";
import { askEntitled } from "../../lib/ask/entitlement";
import { askEnabled } from "../../lib/ask/flag";
import { dailyAllowance, monthlyCap } from "../../lib/ask/limits";
import { activeProvider } from "../../lib/ask/provider";
import { screen } from "../../lib/ask/rules";
import { appOrigin } from "../../lib/auth/policy";
import { getAdultSession } from "../../lib/auth/session";
import { getDb } from "../../lib/db";

const closed = { status: "unavailable" } as const;

/**
 * The only way in: a same-origin POST (server action) from a signed-in named tester with a current membership,
 * while the flag is on. The question stays in this request: it is never stored, logged or sent anywhere.
 * Only counts are written (supabase/migrations/kw_ask.sql).
 */
export async function askAction(input: unknown): Promise<AskResult> {
  if (!askEnabled() || !input || typeof input !== "object" || Array.isArray(input)) return closed;
  const origin = appOrigin();
  if (!origin || (await headers()).get("origin") !== origin) return closed;
  const session = await getAdultSession();
  if (session.status !== "authenticated" || !askEntitled(session.user)) return closed;
  const { question } = input as Record<string, unknown>;
  if (Object.keys(input).join(",") !== "question" || typeof question !== "string") return closed;

  const db = getDb();
  const outcome = async (name: "answered" | "declined" | "refused" | "emergency") => {
    try { await db?.rpc("kw_ask_outcome", { p_outcome: name }); } catch { /* counts are best effort */ }
  };

  const screened = screen(question);
  // Official help is shown whatever the caps or the database say.
  if (screened.kind === "emergency") { await outcome("emergency"); return { status: "emergency" }; }
  if (screened.kind !== "ok") { await outcome("refused"); return { status: "decline", reason: screened.kind }; }

  if (!db) return closed;
  const provider = activeProvider();
  const { data, error } = await db.rpc("kw_ask_take", {
    p_actor: session.user.id, p_month_cap: monthlyCap(), p_day_allowance: dailyAllowance(provider.maxCostPence),
  });
  if (error || !data || typeof data !== "object") return closed;
  const taken = data as { status?: unknown; remaining?: unknown };
  if (taken.status === "month" || taken.status === "day") return { status: "capped", which: taken.status };
  if (taken.status !== "ok" || typeof taken.remaining !== "number") return closed;

  const result = await answerScreened(screened.question, provider);
  await outcome(result.status === "answer" ? "answered" : "declined");
  return result.status === "answer" ? { ...result, remaining: taken.remaining } : result;
}
