/**
 * Caps, enforced on the server by the database function kw_ask_take (supabase/migrations/kw_ask.sql).
 *   - Monthly question cap per account: 30 by default. ASK_MONTHLY_CAP may LOWER it (1 to 30), never raise it.
 *   - Daily global cost cap: ASK_DAILY_COST_CAP_PENCE, a whole number of pence. It FAILS CLOSED: unset, blank,
 *     zero, negative or not a whole number means no questions today. The day's question allowance is
 *     floor(cap / provider.maxCostPence).
 * Questions routed to official help (something happening now) or refused before retrieval are never counted and
 * never blocked by a cap.
 */
export const DEFAULT_MONTHLY_CAP = 30;

export function monthlyCap(raw: string | undefined = process.env.ASK_MONTHLY_CAP): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_MONTHLY_CAP;
  const n = /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  return Number.isSafeInteger(n) && n >= 1 && n <= DEFAULT_MONTHLY_CAP ? n : 0;
}

/** Questions allowed across all accounts today, or 0 (closed). */
export function dailyAllowance(maxCostPence: number, raw: string | undefined = process.env.ASK_DAILY_COST_CAP_PENCE): number {
  if (!raw || !/^\d+$/.test(raw.trim())) return 0;
  const cap = Number(raw.trim());
  if (!Number.isSafeInteger(cap) || cap <= 0 || !Number.isFinite(maxCostPence) || maxCostPence <= 0) return 0;
  return Math.floor(cap / maxCostPence);
}
