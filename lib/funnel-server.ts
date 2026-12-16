import { AUTH_HEADERS, sameOriginPost } from "./auth/policy";
import { getDb } from "./db";
import { countableEvent, measurementEnabled } from "./events";
import { funnelEnabled, matchesTool, type FunnelEvent } from "./funnel";

async function increment(metric: FunnelEvent): Promise<boolean> {
  try {
    const db = getDb();
    if (!db) return false;
    const { error } = await db.rpc("kw_funnel_increment", { metric });
    return !error;
  } catch { return false; }
}

/** HTTP callers can report free tool actions. Only F4 can attest to a confirmation. */
export async function recordFunnelEvent(type: FunnelEvent, source: Request | "confirmed") {
  if (!measurementEnabled() || !funnelEnabled()) return new Response(null, { status: 404 });
  const invalid = () => Response.json({ ok: false, error: "invalid_event" }, { status: 400 });
  if (!countableEvent(type)) return invalid();
  if (source === "confirmed") {
    if (type !== "opt_in_confirmed") return invalid();
  } else {
    // A no-referrer browser POST may have an opaque Origin.
    const site = source.headers.get("sec-fetch-site");
    const opaque = site === "same-origin" && source.headers.get("origin") === "null";
    if ((site && site !== "same-origin") || (!opaque && !sameOriginPost(source))) {
      return new Response(null, { status: 403 });
    }
    if (new URL(source.url).search || source.headers.has("referer") || !matchesTool(type)) return invalid();
  }
  const ok = await increment(type);
  return Response.json(ok ? { ok } : { ok, error: "unavailable" }, {
    status: ok ? 202 : 503, headers: { ...AUTH_HEADERS, "X-Robots-Tag": "noindex, nofollow" },
  });
}

/** F4 server hook. Call only after a successful pending → confirmed transition. */
export async function countConfirmedOptIn() {
  return recordFunnelEvent("opt_in_confirmed", "confirmed");
}
