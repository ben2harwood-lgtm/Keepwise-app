import { getDb } from "./db";
import { funnelEnabled, isBrowserMetric } from "./funnel";

export async function increment(metric: string): Promise<boolean> {
  if (!funnelEnabled() || !(isBrowserMetric(metric) || metric === "opt_in_confirmed")) return false;
  try {
    const db = getDb();
    if (!db) return false;
    const { error } = await db.rpc("kw_funnel_increment", { metric });
    return !error;
  } catch { return false; }
}

/** F4 server hook. Call only after a successful pending → confirmed transition. */
export async function countConfirmedOptIn() {
  await increment("opt_in_confirmed");
}
