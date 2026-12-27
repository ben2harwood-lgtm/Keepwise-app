import { getDb } from "../db";
import { retentionRunning } from "../legal";

/** The timer runs deletion every six hours, so a day without one means it has stopped. */
export const RUN_WITHIN_MS = 24 * 60 * 60_000;

/** Deletion is switched on AND a run finished in the last day. When the database can't say, it doesn't count. */
export async function deletionRuns(now = Date.now()): Promise<boolean> {
  if (!retentionRunning()) return false;
  try {
    const { data, error } = await getDb()!.rpc("kws_last_retention_run");
    const ran = error ? NaN : Date.parse(String(data));
    // The database's clock can be a little ahead of this one.
    return Math.abs(now - ran) < RUN_WITHIN_MS;
  } catch { return false; }
}
