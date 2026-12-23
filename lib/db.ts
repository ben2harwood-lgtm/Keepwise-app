import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase (Postgres) client — spec §4. The DB is provisioned in M2; at M1 the
 * app must build and run WITHOUT secrets. So this returns a client only when the
 * service env is configured, and `null` otherwise. Callers MUST handle null and
 * degrade gracefully (e.g. analytics no-ops locally). This keeps CI green and
 * local/preview usable before any database exists.
 *
 * Founder action (batched): provision Supabase and set the env vars below to
 * turn on event/quiz persistence. Schema lives in supabase/schema.sql.
 */
let cached: SupabaseClient | null | undefined;

export function getDb(): SupabaseClient | null {
  if (cached !== undefined) return cached;

  const url = process.env.SUPABASE_URL;
  // Service-role key — server-side only. Never expose to the browser.
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    cached = null;
    return cached;
  }

  cached = createClient(url, key, {
    auth: { persistSession: false },
    // Never follow a redirect: it would carry the service key to another address. A 3xx comes back as an error.
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "manual" }) },
  });
  return cached;
}
