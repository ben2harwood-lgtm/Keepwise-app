/** Edge guards for middleware.ts: a per-IP request limit on /api and /auth, and a 405 for unsupported HTTP methods.
 * The limit is a best-effort sliding window held in the memory of each Worker instance (no new binding or paid service),
 * so it blunts rapid scripted bursts rather than giving an exact global count. Billing and email webhooks and health
 * checks are never limited. */

const WINDOW_MS = 60_000;
/** Generous for normal use: a person clicking around makes a handful of API calls a minute. */
export const RATE_LIMIT_MAX = 120;
const MAX_TRACKED_IPS = 5_000;

const hits = new Map<string, number[]>();

export function isLimitedPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (!(path === "/api" || path.startsWith("/api/") || path === "/auth" || path.startsWith("/auth/"))) return false;
  // The webhook handlers verify provider signatures. Delivery batches can exceed the interactive limit.
  if (path === "/api/billing/webhook" || path.startsWith("/api/billing/webhook/")) return false;
  if (path === "/api/notices/events" || path === "/api/billing/apple/notifications") return false;
  if (path === "/api/health" || path === "/api/healthz" || path === "/api/ops/health") return false;
  return true;
}

export function clientIp(headers: Headers): string | null {
  const ip = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip");
  return ip?.trim() || null;
}

/** True when this request is over the limit. Requests with no client address are not counted. */
export function overLimit(ip: string | null, now = Date.now()): boolean {
  if (!ip) return false;
  const recent = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS);
  // Only accepted requests occupy slots, so retries cannot grow the history or extend the window.
  const limited = recent.length >= RATE_LIMIT_MAX;
  if (!limited) recent.push(now);
  hits.delete(ip); hits.set(ip, recent);
  if (hits.size > MAX_TRACKED_IPS) hits.delete(hits.keys().next().value as string);
  return limited;
}

export function resetRateLimit(): void { hits.clear(); }

const SUPPORTED = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

export function methodSupported(method: string): boolean { return SUPPORTED.has(method.toUpperCase()); }

export function allowHeader(pathname: string): string {
  return /^\/(api|auth)(\/|$)/.test(pathname) ? "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" : "GET, HEAD, OPTIONS";
}
