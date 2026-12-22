"use server";
/**
 * KW-RECHECK: turn the yearly re-check email on or off for the signed-in adult. Does nothing while the flag is off
 * (lib/recheck/flag.ts), for another site's request, for a signed-out visitor or without a member library.
 */
import { headers } from "next/headers";
import { appOrigin } from "../auth/policy";
import { getAdultSession } from "../auth/session";
import { getDb } from "../db";
import { canAccessLibrary } from "../guard";
import { optInEmailsReady } from "../notices/provider";
import { saveRecheckEmail } from "./email";
import { yearlyRecheckOn } from "./flag";

export type RecheckEmailResult = "on" | "off" | "held";

export async function setRecheckEmail(on: unknown): Promise<RecheckEmailResult> {
  if (!yearlyRecheckOn() || typeof on !== "boolean") return "held";
  const origin = appOrigin();
  if (!origin || (await headers()).get("origin") !== origin) return "held";
  // Turning it on needs a working sender and unsubscribe links; turning it off always works.
  if (on && !optInEmailsReady()) return "held";
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated" || !(await canAccessLibrary())) return "held";
    const db = getDb();
    if (!db) return "held";
    await saveRecheckEmail(db, session.user.id, on);
    return on ? "on" : "off";
  } catch { return "held"; }
}
