import type { Reference } from "./classify";
import { ACTIVE_CATEGORIES, TEST_SITES, type Category } from "./sites";

/** How long one answer is shared: briefly when both sites were up, more briefly after any problem. */
export const REFERENCE_FRESH_MS = 60_000;
export const REFERENCE_RETRY_MS = 20_000;
export const REFERENCE_TIMEOUT_MS = 4_000;
/** The test logo is well under this; a bigger body isn't the image we expect. */
export const REFERENCE_MAX_BYTES = 64 * 1024;

/** Reads at most `limit` bytes; null if the body is longer. */
async function boundedText(response: Response, limit: number): Promise<string | null> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

/** Anything a plain logo never needs: scripts, embedded HTML, handlers, entity tricks and outside references. */
const UNEXPECTED_SVG = [
  /<script/i, /<foreignObject/i, /\son[a-z]+\s*=/i, /javascript:/i, /<!DOCTYPE/i, /<!ENTITY/i,
  /(?:xlink:)?href\s*=\s*["']?\s*(?!#)[^"'\s>]/i, /url\(\s*["']?\s*(?!#)[^)"'\s]/i, /@import/i,
];

/** True only for a plain SVG a browser would decode as the expected logo: an SVG media type, an <svg> root, a
 * closing tag, and nothing on the unexpected list. */
export function looksLikeSvg(contentType: string | null, body: string): boolean {
  const media = contentType?.split(";", 1)[0].trim().toLowerCase();
  if (media !== "image/svg+xml") return false;
  if (UNEXPECTED_SVG.some((pattern) => pattern.test(body))) return false;
  const start = body.replace(/^\uFEFF/, "").replace(/^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*/, "");
  return /^<svg[\s>]/i.test(start) && /<\/svg>\s*$/i.test(body.trim());
}

/**
 * Server side: whether KeepWise can fetch Cloudflare's published test images right now, as images, so the browser
 * set-up check never reads an outage or an error page at the test site as a filter block. It takes no input and
 * keeps nothing about the caller. One answer (and one refresh in flight) is shared by every caller for a
 * minute (20 seconds after any problem), so each active test site gets at most one request in each interval however many
 * people run the check. A test site that is switched off (ADULT_FILTER_TEST_ENABLED) is never fetched.
 */
export function createReferenceCheck(fetcher: typeof fetch = fetch, now: () => number = Date.now, categories: readonly Category[] = ACTIVE_CATEGORIES) {
  let cached: { at: number; value: Record<Category, Reference> } | null = null;
  let refreshing: Promise<Record<Category, Reference>> | null = null;

  async function reach(category: Category): Promise<Reference> {
    try {
      const response = await fetcher(TEST_SITES[category].url, {
        method: "GET",
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(REFERENCE_TIMEOUT_MS),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return "down";
      }
      const body = await boundedText(response, REFERENCE_MAX_BYTES);
      return body !== null && looksLikeSvg(response.headers.get("content-type"), body) ? "up" : "down";
    } catch {
      return "unknown";
    }
  }

  async function refresh(): Promise<Record<Category, Reference>> {
    // A switched-off test site is never fetched; it reads as unknown.
    const entries = await Promise.all(categories.map(async (category) => [category, await reach(category)] as const));
    const value = { malware: "unknown", adult: "unknown", ...Object.fromEntries(entries) } as Record<Category, Reference>;
    cached = { at: now(), value };
    return value;
  }

  return function reference(): Promise<Record<Category, Reference>> {
    const allUp = cached && categories.every((category) => cached?.value[category] === "up");
    if (cached && now() - cached.at <= (allUp ? REFERENCE_FRESH_MS : REFERENCE_RETRY_MS)) return Promise.resolve(cached.value);
    refreshing ??= refresh().finally(() => { refreshing = null; });
    return refreshing;
  };
}
