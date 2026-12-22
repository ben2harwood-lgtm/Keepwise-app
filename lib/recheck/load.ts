/**
 * KW-RECHECK (server, dark): what the household page passes to the yearly re-check card, or null while the flag is off.
 * The page does its own access check before calling this.
 */
import { getAdultSession } from "../auth/session";
import { getDb } from "../db";
import { optInEmailsReady } from "../notices/provider";
import type { ChangedPage } from "./bundle";
import { readRecheckEmail } from "./email";
import { yearlyRecheckOn } from "./flag";
import { changedPages } from "./pages";

export interface RecheckEmail { available: boolean; on: boolean }

export async function yearlyRecheckData(): Promise<{ changed: ChangedPage[]; email: RecheckEmail | null } | null> {
  if (!yearlyRecheckOn()) return null;
  let email: RecheckEmail | null = null;
  try {
    const session = await getAdultSession();
    const db = getDb();
    if (session.status === "authenticated" && db) email = { available: optInEmailsReady(), on: await readRecheckEmail(db, session.user.id) };
  } catch { email = null; }
  return { changed: changedPages(), email };
}
