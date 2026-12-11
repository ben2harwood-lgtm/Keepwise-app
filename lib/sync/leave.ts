/**
 * Leaving every shared household from the account page (server side): works whether sharing is live or paused,
 * and without the browser that joined. kws_household_leave.sql uses the sharing screen's own "leave everywhere".
 */
import type { SupabaseClient } from "@supabase/supabase-js";

/** How many of this adult's browsers are registered in any shared household (waiting or approved). */
export async function householdBrowsers(db: SupabaseClient, user: string): Promise<number> {
  const result = await db.rpc("kws_household_browsers", { adult: user });
  if (result.error || typeof result.data !== "number") throw new Error("sync_unavailable");
  return result.data;
}

/** Leaves every household this adult is in. Returns how many it left. */
export async function leaveAllHouseholds(db: SupabaseClient, user: string): Promise<number> {
  const result = await db.rpc("kws_leave_households", { adult: user });
  if (result.error || typeof result.data !== "number") throw new Error("sync_unavailable");
  return result.data;
}
