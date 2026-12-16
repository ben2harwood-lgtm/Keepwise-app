import { AUTH_HEADERS, readAuthForm, sameOriginPost } from "../../../lib/auth/policy";
import { funnelEnabled, isBrowserMetric } from "../../../lib/funnel";
import { increment } from "../../../lib/funnel-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(status: number) {
  return new Response(null, { status, headers: { ...AUTH_HEADERS, "X-Robots-Tag": "noindex, nofollow" } });
}

/** Aggregate counters only. Never accept the historical session/props payload. */
export async function POST(request: Request) {
  if (!funnelEnabled()) return reply(404);
  // A no-referrer POST can have an opaque Origin. Require the browser's same-origin signal then.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return reply(403);
  if (!sameOriginPost(request) && !(site === "same-origin" && request.headers.get("origin") === "null")) {
    return reply(403);
  }
  if (new URL(request.url).search) return reply(400);
  let form: URLSearchParams;
  try { form = await readAuthForm(request); } catch { return reply(400); }
  const metric = form.get("event");
  if (form.size !== 1 || !isBrowserMetric(metric)) return reply(400);
  return reply(await increment(metric) ? 204 : 503);
}
