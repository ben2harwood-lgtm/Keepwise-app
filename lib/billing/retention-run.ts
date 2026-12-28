import { getDb } from "../db";
import { retentionRunning } from "../legal";

/**
 * The timer runs deletion every six hours on the UK clock. One missed run leaves 12 hours between two (13 when the
 * clocks go back), and must not change the privacy notice. Two in a row mean it has stopped.
 */
export const RUN_WITHIN_MS = 13.5 * 60 * 60_000;
/** The database's clock can be a little ahead of this one. A time further ahead than this proves nothing. */
export const CLOCK_ALLOWANCE_MS = 5 * 60_000;

/** Deletion is switched on AND the timer finished a run recently enough. When the database can't say, it doesn't count. */
export async function deletionRuns(now = Date.now()): Promise<boolean> {
  if (!retentionRunning()) return false;
  try {
    const { data, error } = await getDb()!.rpc("kws_last_retention_run");
    const ran = error ? NaN : Date.parse(String(data));
    return now - ran < RUN_WITHIN_MS && ran - now <= CLOCK_ALLOWANCE_MS;
  } catch { return false; }
}
