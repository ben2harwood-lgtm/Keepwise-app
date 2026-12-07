import type { Reference } from "./classify";
import { CATEGORIES, TEST_SITES, type Category } from "./sites";

export const REFERENCE_FRESH_MS = 5 * 60_000;
export const REFERENCE_TIMEOUT_MS = 4_000;

/**
 * Server side: whether KeepWise can reach Cloudflare's published test images right now, so the browser set-up
 * check never reads an outage at the test site as a filter block. It takes no input and keeps nothing about the
 * caller. One answer is shared by every caller for five minutes, so the test sites get at most two requests in
 * each interval.
 */
export function createReferenceCheck(fetcher: typeof fetch = fetch, now: () => number = Date.now) {
  let cached: { at: number; value: Record<Category, Reference> } | null = null;

  async function reach(category: Category): Promise<Reference> {
    try {
      const response = await fetcher(TEST_SITES[category].url, {
        method: "GET",
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(REFERENCE_TIMEOUT_MS),
      });
      await response.body?.cancel();
      return response.ok ? "up" : "down";
    } catch {
      return "unknown";
    }
  }

  return async function reference(): Promise<Record<Category, Reference>> {
    if (!cached || now() - cached.at > REFERENCE_FRESH_MS) {
      const entries = await Promise.all(CATEGORIES.map(async (category) => [category, await reach(category)] as const));
      cached = { at: now(), value: Object.fromEntries(entries) as Record<Category, Reference> };
    }
    return cached.value;
  };
}
