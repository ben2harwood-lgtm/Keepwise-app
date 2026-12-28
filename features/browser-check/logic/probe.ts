import type { Attempt, Reference, RunObservations } from "./classify";
import { ACTIVE_CATEGORIES, OTHER_SITE_CONTROL, PROBE_BUDGET, TEST_SITES, type Category } from "./sites";

const defaultPause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The only images the check ever loads. Typed as a union of constants so the privacy guard can pin each host. */
export type ProbeBase = typeof CONTROL_PATH | typeof OTHER_SITE_CONTROL.url | (typeof TEST_SITES)[Category]["url"];
/** Loads `${base}?kw=${query}`; `query` is the fresh token plus the try number. */
export type LoadImage = (base: ProbeBase, query: string, timeoutMs: number) => Promise<Attempt>;

export type FetchReference = () => Promise<Record<Category, Reference>>;

export const REFERENCE_PATH = "/api/set-up-check/reference";
/** A small image served by KeepWise itself: if this doesn't load, the connection is the problem. */
export const CONTROL_PATH = "/icon.svg";

/** The same list at run time: the type alone can be cast away, so the loader refuses anything else, including
 * a test site that is switched off (ADULT_FILTER_TEST_ENABLED). */
export const PROBE_BASES: ReadonlySet<string> = new Set<string>([
  CONTROL_PATH, OTHER_SITE_CONTROL.url, ...ACTIVE_CATEGORIES.map((category) => TEST_SITES[category].url),
]);

const unknownReference = (): Record<Category, Reference> => ({ malware: "unknown", adult: "unknown" });

/**
 * Loads one image without adding it to the page. No referrer is sent and nothing is read from the image:
 * only whether it loaded, and how long that took.
 */
export function browserImageLoader(now: () => number = () => performance.now(), allowed: ReadonlySet<string> = PROBE_BASES): LoadImage {
  return (base, query, timeoutMs) => new Promise<Attempt>((resolve, reject) => {
    if (!allowed.has(base)) {
      reject(new Error("The set-up check only loads its own fixed images."));
      return;
    }
    const image = new Image();
    const started = now();
    let settled = false;
    const finish = (attempt: Attempt) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (attempt.result === "timed-out") image.src = "";
      resolve(attempt);
    };
    const timer = setTimeout(() => finish({ result: "timed-out" }), timeoutMs);
    image.referrerPolicy = "no-referrer";
    image.decoding = "async";
    image.onload = () => finish({ result: "loaded", ms: Math.round(now() - started) });
    image.onerror = () => finish({ result: "failed", ms: Math.round(now() - started) });
    image.src = `${base}?kw=${encodeURIComponent(query)}`;
  });
}

/** The browser waits at most this long for the server reference, body included. */
export const REFERENCE_DEADLINE_MS = 6_000;

/** Asks KeepWise's server whether it can reach the same test images right now. Any problem, or no answer within
 * the deadline, reads as unknown, so a stalled request can never hold the check on "Checking". */
export function serverReference(fetcher: typeof fetch = fetch, deadlineMs = REFERENCE_DEADLINE_MS): FetchReference {
  return async () => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<Record<Category, Reference>>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve(unknownReference());
      }, deadlineMs);
    });
    const ask = (async () => {
      try {
        const response = await fetcher(REFERENCE_PATH, { cache: "no-store", credentials: "omit", signal: controller.signal });
        if (!response.ok) return unknownReference();
        const body: unknown = await response.json();
        return parseReference(body);
      } catch {
        return unknownReference();
      }
    })();
    try {
      return await Promise.race([ask, deadline]);
    } finally {
      clearTimeout(timer);
    }
  };
}

export function parseReference(body: unknown): Record<Category, Reference> {
  const read = (value: unknown): Reference => value === "up" || value === "down" ? value : "unknown";
  if (!body || typeof body !== "object") return unknownReference();
  const record = body as Record<string, unknown>;
  return { malware: read(record.malware), adult: read(record.adult) };
}

/** A fresh random token so no cached copy of an image can stand in for a real load. */
export function freshToken(random: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes)): string {
  return Array.from(random(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}


/**
 * One run: the server reference, KeepWise's image and a neutral other-site image before and after, and every active test
 * site tried `PROBE_BUDGET.attempts` times with a pause between tries (the two sites in parallel).
 */
export async function runBrowserCheck({ load, reference, online, token, pause = defaultPause, categories = ACTIVE_CATEGORIES }: {
  load: LoadImage;
  reference: FetchReference;
  online: () => boolean;
  token: string;
  pause?: (ms: number) => Promise<void>;
  /** The test sites to load. Anything switched off is never loaded and reads as not run. */
  categories?: readonly Category[];
}): Promise<RunObservations> {
  const control = (attempt: number) => load(CONTROL_PATH, `${token}-c${attempt}`, PROBE_BUDGET.timeoutMs);
  const other = (attempt: number) => load(OTHER_SITE_CONTROL.url, `${token}-o${attempt}`, PROBE_BUDGET.timeoutMs);
  const [seen, before, otherBefore] = await Promise.all([reference(), control(0), other(0)]);
  const sites = await Promise.all(categories.map(async (category) => {
    const attempts: Attempt[] = [];
    for (let attempt = 0; attempt < PROBE_BUDGET.attempts; attempt += 1) {
      if (attempt > 0) await pause(PROBE_BUDGET.pauseMs);
      attempts.push(await load(TEST_SITES[category].url, `${token}-${attempt}`, PROBE_BUDGET.timeoutMs));
    }
    return [category, attempts] as const;
  }));
  const [after, otherAfter] = await Promise.all([control(1), other(1)]);
  return {
    online: online(),
    control: [before, after],
    otherSiteControl: [otherBefore, otherAfter],
    sites: { malware: [], adult: [], ...Object.fromEntries(sites) } as Record<Category, Attempt[]>,
    reference: seen,
  };
}
