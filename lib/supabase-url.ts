/**
 * The one address check for every server-side request to Supabase (R69 J01-8), made before the first request because a
 * key or sign-in token has already left by the time a redirect to https arrives. Https only. Outside production, plain
 * http to this computer is allowed for the local stack. Null means there is no address we may use.
 * Edge-safe: no imports, because middleware reaches this file.
 */
export function supabaseUrl(env: Record<string, string | undefined> = process.env): string | null {
  const url = env.SUPABASE_URL;
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && !(env.NODE_ENV !== "production" &&
        parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname))) return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  } catch { return null; }
  return url;
}
