import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "@/contracts/capability";
import { classifyRun, classifySite, type Attempt, type RunObservations } from "@/features/browser-check/logic/classify";
import { compareNetworks } from "@/features/browser-check/logic/compare";
import {
  MAX_RUNS, addRun, browserName, parseHistory, parseRouterMarks, savedRun, type SavedRun,
} from "@/features/browser-check/logic/history";
import {
  PROBE_BASES, browserImageLoader, freshToken, parseReference, runBrowserCheck, serverReference, type ProbeBase,
} from "@/features/browser-check/logic/probe";
import { REFERENCE_FRESH_MS, REFERENCE_MAX_BYTES, REFERENCE_RETRY_MS, createReferenceCheck, looksLikeSvg } from "@/features/browser-check/logic/reference";
import { ACTIVE_CATEGORIES, ADULT_FILTER_TEST_ENABLED, CATEGORIES, PROBE_BUDGET } from "@/features/browser-check/logic/sites";
import { manifest } from "@/features/browser-check/manifest";
import BrowserCheckScreen from "@/features/browser-check/ui";
import { GET as referenceGet } from "@/app/api/set-up-check/reference/route";
import { referenceOpen } from "@/features/browser-check/gate";
import { comparisonText, headlines, nextSteps, runSummary } from "@/features/browser-check/ui/copy";
import { ROUTER_STEP_IDS } from "@/features/browser-check/ui/setup-steps";

/** The adult-content test switched on, so its logic stays tested while ADULT_FILTER_TEST_ENABLED is false. */
const BOTH = CATEGORIES;

const loaded: Attempt = { result: "loaded", ms: 120 };
const blockedFast: Attempt = { result: "failed", ms: 15 };
const failedSlow: Attempt = { result: "failed", ms: PROBE_BUDGET.fastFailureMs + 1 };
const timedOut: Attempt = { result: "timed-out" };

function observe(overrides: Partial<RunObservations> & { malware?: Attempt[]; adult?: Attempt[] } = {}): RunObservations {
  const { malware = [blockedFast, blockedFast], adult = [blockedFast, blockedFast], ...rest } = overrides;
  return {
    online: true,
    control: [loaded, loaded],
    otherSiteControl: [loaded, loaded],
    sites: { malware, adult },
    reference: { malware: "up", adult: "up" },
    ...rest,
  };
}

describe("browser set-up check: reading one test site", () => {
  it("reads a fast failure as a block only with a working connection and a server that reached the site", () => {
    expect(classifySite(observe(), "malware")).toEqual({ outcome: "blocked", reason: "fast-failure-with-reference" });
  });

  it("reads every load as reached, whatever else happened", () => {
    expect(classifySite(observe({ malware: [loaded, loaded], online: false, control: [] }), "malware"))
      .toEqual({ outcome: "reached", reason: "reached" });
  });

  it.each([
    ["offline", observe({ online: false })],
    ["control-failed", observe({ control: [loaded, blockedFast] })],
    ["control-failed", observe({ control: [] })],
    ["other-site-control-failed", observe({ otherSiteControl: [blockedFast, loaded] })],
    ["timed-out", observe({ malware: [blockedFast, timedOut] })],
    ["slow-failure", observe({ malware: [blockedFast, failedSlow] })],
    ["reference-down", observe({ reference: { malware: "down", adult: "up" } })],
    ["reference-unknown", observe({ reference: { malware: "unknown", adult: "up" } })],
    ["not-run", observe({ malware: [blockedFast] })],
  ] as const)("never calls an ordinary failure a block (%s)", (reason, observations) => {
    expect(classifySite(observations, "malware")).toEqual({ outcome: "could-not-verify", reason });
  });

  it("reads one load and one failure as reached (often a second DNS address that doesn't filter)", () => {
    expect(classifySite(observe({ malware: [loaded, blockedFast] }), "malware")).toEqual({ outcome: "reached", reason: "reached-once" });
    expect(classifyRun(observe({ malware: [blockedFast, loaded] }), "cloudflare-family", BOTH).headline).toBe("expected-block-absent");
  });

  it("uses a tight fast-failure limit", () => {
    expect(PROBE_BUDGET.fastFailureMs).toBeLessThanOrEqual(1_000);
    expect(PROBE_BUDGET.pauseMs).toBeGreaterThanOrEqual(400);
  });

  it("treats a failure exactly at the fast limit as fast", () => {
    const edge: Attempt = { result: "failed", ms: PROBE_BUDGET.fastFailureMs };
    expect(classifySite(observe({ malware: [edge, edge] }), "malware").outcome).toBe("blocked");
  });
});

describe("browser set-up check: the headline", () => {
  it("needs every expected block for 'Block observed'", () => {
    expect(classifyRun(observe(), "cloudflare-family", BOTH).headline).toBe("block-observed");
    expect(classifyRun(observe({ adult: [loaded, loaded] }), "cloudflare-security", BOTH).headline).toBe("block-observed");
  });

  it("calls a reached site the filter should block 'Expected block absent', even if another site couldn't be read", () => {
    expect(classifyRun(observe({ adult: [loaded, loaded] }), "cloudflare-family", BOTH).headline).toBe("expected-block-absent");
    expect(classifyRun(observe({ malware: [loaded, loaded], adult: [timedOut, timedOut] }), "cloudflare-family", BOTH).headline)
      .toBe("expected-block-absent");
  });

  it("says 'Couldn't verify' when an expected block can't be read", () => {
    expect(classifyRun(observe({ adult: [timedOut, timedOut] }), "cloudflare-family", BOTH).headline).toBe("could-not-verify");
  });

  it("ignores sites the chosen filter doesn't block", () => {
    expect(classifyRun(observe({ adult: [timedOut, timedOut] }), "cloudflare-security", BOTH).headline).toBe("block-observed");
  });

  it("makes no 'expected' claim for another or unknown filter", () => {
    expect(classifyRun(observe({ malware: [loaded, loaded], adult: [loaded, loaded] }), "other", BOTH).headline).toBe("no-block-observed");
    expect(classifyRun(observe({ malware: [loaded, loaded] }), "other", BOTH).headline).toBe("block-observed");
    expect(classifyRun(observe({ malware: [loaded, loaded], adult: [timedOut, timedOut] }), "other", BOTH).headline).toBe("could-not-verify");
  });
});

function run(network: SavedRun["network"], at: string, malware: SavedRun["sites"]["malware"], adult: SavedRun["sites"]["adult"] = malware): SavedRun {
  return { at, network, browser: "Safari", expectation: "cloudflare-family", headline: "block-observed", sites: { malware, adult } };
}

describe("what to do next", () => {
  it("names only the sites actually blocked", () => {
    const partial = observe({ adult: [loaded, loaded] });
    for (const expectation of ["cloudflare-security", "other"] as const) {
      const steps = nextSteps(classifyRun(partial, expectation, BOTH)).join(" ");
      expect(steps).toContain("Possible block in this browser on this network: Cloudflare’s malware test site.");
      expect(steps).toContain("Cloudflare’s adult-content test site loaded at least once here");
      expect(steps).not.toMatch(/filtered for the test sites/);
    }
    expect(nextSteps(classifyRun(partial, "cloudflare-security", BOTH)).join(" ")).toContain("a malware and phishing filter isn’t meant to block it");
    expect(nextSteps(classifyRun(observe(), "cloudflare-family", BOTH))[0])
      .toBe("Possible block in this browser on this network: Cloudflare’s malware test site and Cloudflare’s adult-content test site.");
  });

  it("keeps an unread site's reason next to a block", () => {
    const steps = nextSteps(classifyRun(observe({ adult: [timedOut, timedOut] }), "cloudflare-security", BOTH)).join(" ");
    expect(steps).toContain("Cloudflare’s adult-content test site: The load didn’t finish in time");
  });

  it("says which site was blocked when an expected block is absent", () => {
    expect(nextSteps(classifyRun(observe({ adult: [loaded, loaded] }), "cloudflare-family", BOTH))[0])
      .toBe("Possible block here: Cloudflare’s malware test site. Loaded at least once: Cloudflare’s adult-content test site.");
  });
});

describe("home network check", () => {
  it("asks for the missing network first", () => {
    expect(compareNetworks([])).toEqual({ kind: "needs-run", missing: ["home-wifi", "mobile-data"] });
    expect(compareNetworks([run("home-wifi", "2026-12-07T10:00:00Z", "blocked")])).toEqual({ kind: "needs-run", missing: ["mobile-data"] });
  });

  it.each([
    ["blocked", "blocked", "both-filtered"],
    ["blocked", "reached", "home-only"],
    ["reached", "blocked", "mobile-only"],
    ["reached", "reached", "neither"],
  ] as const)("home %s, mobile %s → %s", (home, mobile, kind) => {
    const result = compareNetworks([run("home-wifi", "2026-12-07T10:00:00Z", home), run("mobile-data", "2026-12-07T10:05:00Z", mobile)]);
    expect(result).toMatchObject({ kind, category: "malware" });
  });

  it("uses the latest run on each network, and the adult site when malware couldn't be read", () => {
    const runs = [
      run("home-wifi", "2026-12-07T09:00:00Z", "reached"),
      run("home-wifi", "2026-12-07T10:00:00Z", "could-not-verify", "blocked"),
      run("mobile-data", "2026-12-07T10:05:00Z", "reached", "reached"),
      run("other-wifi", "2026-12-07T11:00:00Z", "blocked"),
    ];
    expect(compareNetworks(runs, BOTH)).toMatchObject({ kind: "home-only", category: "adult" });
  });

  it("never lets one site's result stand for the other", () => {
    const runs = [run("home-wifi", "2026-12-07T10:00:00Z", "reached", "blocked"), run("mobile-data", "2026-12-07T10:05:00Z", "reached", "reached")];
    const result = compareNetworks(runs, BOTH);
    expect(result).toMatchObject({ kind: "neither", category: "malware", otherCategory: { category: "adult", kind: "home-only" } });
    const text = comparisonText(result);
    expect(text.title).toBe("Cloudflare’s malware test site: loaded at least once on both networks");
    expect(text.body).toContain("Cloudflare’s adult-content test site gave a different result: possible block on home Wi-Fi only.");
  });

  it("asks for a rerun when neither site was read clearly on both", () => {
    const runs = [run("home-wifi", "2026-12-07T10:00:00Z", "could-not-verify"), run("mobile-data", "2026-12-07T10:05:00Z", "blocked")];
    expect(compareNetworks(runs)).toEqual({ kind: "needs-clear-result", category: "malware" });
  });

  it("never says the filter goes with the phone, and dates the compared runs", () => {
    const text = comparisonText(compareNetworks([run("home-wifi", "2026-12-07T10:00:00Z", "blocked"), run("mobile-data", "2026-12-07T10:05:00Z", "blocked")]));
    expect(text.body).not.toMatch(/goes with the phone/);
    expect(text.body).toContain("this device or in this browser");
    expect(text.body).toContain("Compared: home Wi-Fi run 7 December 2026");
  });

  it("words every comparison as a likely cause, never an observed setting", () => {
    for (const kind of ["both-filtered", "home-only", "mobile-only"] as const) {
      const text = comparisonText({ kind, category: "malware", otherCategory: null, home: run("home-wifi", "2026-12-07T10:00:00Z", "blocked"), mobile: run("mobile-data", "2026-12-07T10:00:00Z", "blocked") });
      expect(text.body).toMatch(/\bmay\b/);
      expect(text.body).not.toMatch(/probably/);
      expect(text.title).toMatch(/^Cloudflare’s malware test site: /);
      expect(`${text.title} ${text.body}`).not.toMatch(/\b(safe|protected|guarantee|verified|confirmed)\b/i);
    }
  });
});

describe("results kept in this browser", () => {
  it("keeps only outcomes, the adult's network label, a coarse browser name and the time", () => {
    const saved = savedRun(classifyRun(observe(), "cloudflare-family", BOTH), "home-wifi", "Chrome", new Date("2026-12-07T10:00:00Z"));
    expect(saved).toEqual({
      at: "2026-12-07T10:00:00.000Z", network: "home-wifi", browser: "Chrome", expectation: "cloudflare-family",
      headline: "block-observed", sites: { malware: "blocked", adult: "blocked" },
    });
    expect(parseHistory(JSON.stringify([saved]), BOTH)).toEqual([saved]);
  });

  it("reads a run saved under Samsung's old browser name, shown under the new one (Astra F122)", () => {
    const saved = savedRun(classifyRun(observe(), "cloudflare-family", BOTH), "home-wifi", "Chrome", new Date("2026-12-07T10:00:00Z"));
    const old = { ...saved, browser: "Samsung " + "Internet" };
    expect(parseHistory(JSON.stringify([old]), BOTH)).toEqual([{ ...saved, browser: "Samsung Browser (formerly Samsung Internet)" }]);
  });

  it("drops malformed or unexpected entries and never throws", () => {
    const good = run("home-wifi", "2026-12-07T10:00:00Z", "blocked");
    expect(parseHistory("not json")).toEqual([]);
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory(JSON.stringify({ a: 1 }))).toEqual([]);
    expect(parseHistory(JSON.stringify([good, { ...good, browser: "Chrome 131 on Pixel 9" }, { ...good, network: "BT-Hub-1234" }, { ...good, sites: { malware: "blocked" } }, { ...good, at: "7 Dec 2026" }]), BOTH))
      .toEqual([good]);
    const extra = parseHistory(JSON.stringify([{ ...good, ssid: "Smith family", sites: { ...good.sites, note: "x" } }]), BOTH);
    expect(extra).toEqual([good]);
    expect(Object.keys(extra[0])).not.toContain("ssid");
    expect(parseHistory("x".repeat(20_001))).toEqual([]);
  });

  it("keeps at most ten runs, newest first", () => {
    let history: SavedRun[] = [];
    for (let i = 0; i < 12; i += 1) history = addRun(history, run("home-wifi", new Date(Date.UTC(2026, 11, 7, 10, i)).toISOString(), "blocked"));
    expect(history).toHaveLength(MAX_RUNS);
    expect(history[0].at).toBe("2026-12-07T10:11:00.000Z");
  });

  it("keeps only known router step ticks with dates", () => {
    const marks = { "note-current": "2026-12-07T10:00:00Z", unknown: "2026-12-07T10:00:00Z", "find-dns": "yesterday", "open-settings": "2026-12-07" };
    expect(parseRouterMarks(JSON.stringify(marks), ROUTER_STEP_IDS)).toEqual({ "note-current": "2026-12-07T10:00:00Z" });
    expect(parseRouterMarks("[]", ROUTER_STEP_IDS)).toEqual({});
  });

  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1", "Safari"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1", "Chrome"],
    ["Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36", "Samsung Browser (formerly Samsung Internet)"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0", "Edge"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox"],
    ["curl/8.0", "another browser"],
  ])("names the browser coarsely", (agent, name) => {
    expect(browserName(agent)).toBe(name);
  });
});

describe("running the check", () => {
  it("loads a control before and after, and tries each test site twice with a fresh token", async () => {
    const urls: string[] = [];
    const pauses: number[] = [];
    const observations = await runBrowserCheck({
      pause: async (ms) => { pauses.push(ms); },
      load: async (base, query) => { const url = `${base}?kw=${query}`; urls.push(url); return url.includes("testcategory") ? blockedFast : loaded; },
      reference: async () => ({ malware: "up", adult: "up" }),
      online: () => true,
      token: "abc123",
      categories: BOTH,
    });
    expect(urls.slice(0, 2)).toEqual(["/icon.svg?kw=abc123-c0", "https://upload.wikimedia.org/wikipedia/commons/8/84/Example.svg?kw=abc123-o0"]);
    expect(urls.slice(-2)).toEqual(["/icon.svg?kw=abc123-c1", "https://upload.wikimedia.org/wikipedia/commons/8/84/Example.svg?kw=abc123-o1"]);
    expect(pauses).toEqual([PROBE_BUDGET.pauseMs, PROBE_BUDGET.pauseMs]);
    expect(urls.filter((url) => url.startsWith("https://malware.testcategory.com/"))).toEqual([
      "https://malware.testcategory.com/static/gateway-logo.svg?kw=abc123-0",
      "https://malware.testcategory.com/static/gateway-logo.svg?kw=abc123-1",
    ]);
    expect(urls.filter((url) => url.startsWith("https://nudity.testcategory.com/"))).toHaveLength(2);
    expect(classifyRun(observations, "cloudflare-family", BOTH).headline).toBe("block-observed");
  });

  it("makes a random 16-character token", () => {
    expect(freshToken(() => new Uint8Array([0, 1, 2, 255, 16, 32, 64, 128]))).toBe("000102ff10204080");
  });

  it("gives up on a stalled server reference and reads it as unknown", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const stalled = serverReference(((_url: string, init?: RequestInit) => { signal = init?.signal ?? undefined; return new Promise(() => undefined); }) as typeof fetch, 1_000);
    const pending = stalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await pending).toEqual({ malware: "unknown", adult: "unknown" });
    expect(signal?.aborted).toBe(true);
    vi.useRealTimers();
  });

  it("reads the server reference defensively", async () => {
    expect(parseReference({ malware: "up", adult: "maybe" })).toEqual({ malware: "up", adult: "unknown" });
    expect(parseReference(null)).toEqual({ malware: "unknown", adult: "unknown" });
    const failing = serverReference((async () => { throw new Error("offline"); }) as unknown as typeof fetch);
    expect(await failing()).toEqual({ malware: "unknown", adult: "unknown" });
    const notOk = serverReference((async () => new Response("no", { status: 404 })) as typeof fetch);
    expect(await notOk()).toEqual({ malware: "unknown", adult: "unknown" });
    const calls: [string, RequestInit | undefined][] = [];
    const ok = serverReference((async (url: string, init?: RequestInit) => {
      calls.push([url, init]);
      return Response.json({ malware: "up", adult: "down" });
    }) as typeof fetch);
    expect(await ok()).toEqual({ malware: "up", adult: "down" });
    expect(calls).toEqual([["/api/set-up-check/reference", expect.objectContaining({ cache: "no-store", credentials: "omit" })]]);
  });
});

describe("loading one image in the browser", () => {
  const original = globalThis.Image;
  afterEach(() => {
    globalThis.Image = original;
    vi.useRealTimers();
  });

  function fakeImage(react: (image: { onload: (() => void) | null; onerror: (() => void) | null }) => void) {
    const made: Record<string, unknown>[] = [];
    globalThis.Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      referrerPolicy = "";
      decoding = "";
      private source = "";
      constructor() { made.push(this as unknown as Record<string, unknown>); }
      get src() { return this.source; }
      set src(value: string) { this.source = value; if (value) react(this); }
    } as unknown as typeof Image;
    return made;
  }

  it("reports a load with its time and sends no referrer", async () => {
    const made = fakeImage((image) => image.onload?.());
    let clock = 100;
    const attempt = await browserImageLoader(() => (clock += 40))("/icon.svg", "t-1", 1_000);
    expect(attempt).toEqual({ result: "loaded", ms: 40 });
    expect(made[0]).toMatchObject({ referrerPolicy: "no-referrer", decoding: "async", src: "/icon.svg?kw=t-1" });
  });

  it("refuses any image that isn't one of the check's fixed images, even if the type is cast away", async () => {
    const made = fakeImage((image) => image.onload?.());
    await expect(browserImageLoader()("https://evil.example/p.gif" as ProbeBase, "t", 1_000)).rejects.toThrow(/fixed images/);
    expect(made).toHaveLength(0);
    expect([...PROBE_BASES].sort()).toEqual([
      "/icon.svg",
      "https://malware.testcategory.com/static/gateway-logo.svg",
      "https://upload.wikimedia.org/wikipedia/commons/8/84/Example.svg",
    ]);
    // Switched off (Ben's decision pending): the adult-content test site can't be loaded, even if asked for.
    await expect(browserImageLoader()("https://nudity.testcategory.com/static/gateway-logo.svg", "t", 1_000)).rejects.toThrow(/fixed images/);
    expect(made).toHaveLength(0);
  });

  it("reports a failure with its time", async () => {
    fakeImage((image) => image.onerror?.());
    expect(await browserImageLoader(() => 5)("/icon.svg", "t", 1_000)).toEqual({ result: "failed", ms: 0 });
  });

  it("gives up after the timeout and stops the load", async () => {
    vi.useFakeTimers();
    const made = fakeImage(() => undefined);
    const pending = browserImageLoader(() => 0)("/icon.svg", "t", 1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await pending).toEqual({ result: "timed-out" });
    expect(made[0].src).toBe("");
  });
});

const svgBody = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><path d="M0 0"/></svg>\n';
const svgResponse = () => new Response(svgBody, { headers: { "content-type": "image/svg+xml" } });

describe("server reference", () => {
  it("shares one answer for a minute, and only 20 seconds after a problem", async () => {
    let now = 0;
    let adultUp = false;
    const fetcher = vi.fn(async (url: string) => url.includes("malware") || adultUp ? svgResponse() : new Response("gone", { status: 503 }));
    const reference = createReferenceCheck(fetcher as unknown as typeof fetch, () => now, BOTH);
    expect(await reference()).toEqual({ malware: "up", adult: "down" });
    now = REFERENCE_RETRY_MS;
    await reference();
    expect(fetcher).toHaveBeenCalledTimes(2);
    adultUp = true;
    now = REFERENCE_RETRY_MS + 1;
    expect(await reference()).toEqual({ malware: "up", adult: "up" });
    expect(fetcher).toHaveBeenCalledTimes(4);
    now = REFERENCE_RETRY_MS + 1 + REFERENCE_FRESH_MS;
    await reference();
    expect(fetcher).toHaveBeenCalledTimes(4);
    now += 1;
    await reference();
    expect(fetcher).toHaveBeenCalledTimes(6);
    const throwing = createReferenceCheck((async () => { throw new Error("dns"); }) as unknown as typeof fetch);
    expect(await throwing()).toEqual({ malware: "unknown", adult: "unknown" });
  });

  it("shares one refresh between callers who arrive together", async () => {
    const fetcher = vi.fn(async () => svgResponse());
    const reference = createReferenceCheck(fetcher as unknown as typeof fetch, Date.now, BOTH);
    const answers = await Promise.all(Array.from({ length: 25 }, () => reference()));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new Set(answers.map((answer) => JSON.stringify(answer)))).toEqual(new Set(['{"malware":"up","adult":"up"}']));
  });

  it.each([
    ["an HTML error page sent with 200", () => new Response("<html>oops</html>", { headers: { "content-type": "text/html" } })],
    ["an empty 200", () => new Response("", { headers: { "content-type": "image/svg+xml" } })],
    ["SVG type with a broken body", () => new Response("<svg xmlns='http://www.w3.org/2000/svg'", { headers: { "content-type": "image/svg+xml" } })],
    ["a body larger than the logo could be", () => new Response(`<svg>${"x".repeat(REFERENCE_MAX_BYTES)}</svg>`, { headers: { "content-type": "image/svg+xml" } })],
    ["a redirect", () => new Response(null, { status: 302, headers: { location: "https://example.com/" } })],
  ])("never reports %s as up", async (_name, make) => {
    const reference = createReferenceCheck((async () => make()) as unknown as typeof fetch, Date.now, BOTH);
    expect(await reference()).toEqual({ malware: "down", adult: "down" });
  });

  it.each([
    "<svg><script>alert(1)</script></svg>",
    "<svg><foreignObject><div/></foreignObject></svg>",
    "<svg onload=\"x()\"></svg>",
    "<svg><a href=\"javascript:x()\"/></svg>",
    "<!DOCTYPE svg [<!ENTITY x \"y\">]><svg>&x;</svg>",
    "<svg><image href=\"https://example.com/a.png\"/></svg>",
    "<svg><use xlink:href=\"https://example.com/s.svg#a\"/></svg>",
    "<svg><rect style=\"fill:url(https://example.com/f)\"/></svg>",
    "<svg><style>@import 'https://example.com/x.css';</style></svg>",
  ])("rejects an SVG a plain logo wouldn't contain: %s", (body) => {
    expect(looksLikeSvg("image/svg+xml", body)).toBe(false);
  });

  it("allows in-document references", () => {
    expect(looksLikeSvg("image/svg+xml", '<svg><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use href="#g"/></svg>')).toBe(true);
  });

  it("recognises the SVG it expects", () => {
    expect(looksLikeSvg("image/svg+xml; charset=utf-8", svgBody)).toBe(true);
    expect(looksLikeSvg("text/plain", svgBody)).toBe(false);
    expect(looksLikeSvg(null, svgBody)).toBe(false);
  });

  it("only ever fetches the two published test images, without following redirects", async () => {
    const fetcher = vi.fn(async () => svgResponse());
    await createReferenceCheck(fetcher as unknown as typeof fetch, Date.now, BOTH)();
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0]).sort()).toEqual([
      "https://malware.testcategory.com/static/gateway-logo.svg",
      "https://nudity.testcategory.com/static/gateway-logo.svg",
    ]);
    expect((fetcher.mock.calls[0] as unknown[])[1]).toMatchObject({ redirect: "manual", cache: "no-store" });
  });
});

describe("browser set-up check screen", () => {
  it("is a dark adult capability with its limits stated", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW029", slug: "browser-check", reviewStatus: "draft", release: "dark", mode: "observed-test", audience: ["adult"],
    });
    expect(manifest.limitations.join(" ")).toMatch(/this browser on this network only/);
  });

  it("explains what is loaded before anything runs, and uses the agreed result words", () => {
    const html = renderToStaticMarkup(<BrowserCheckScreen />);
    expect(html).toContain("Start the set-up check");
    expect(html).toContain("each site this browser reaches sees your connection’s address");
    expect(html).toContain("No household plan or saved answers are sent");
    expect(html).toContain("Home network check");
    expect(html).toContain("Set the filter up");
    expect(html).not.toMatch(/\b(safe|protected|guarantee[ds]?|verified)\b/i);
    expect(Object.values(headlines)).toEqual([
      "Possible block in this browser on this network", "Expected block absent",
      "No block observed for Cloudflare’s test site", "Couldn’t verify",
    ]);
  });
});

describe("the adult-content filter test stays off until Ben decides", () => {
  it("is switched off", () => {
    expect(ADULT_FILTER_TEST_ENABLED).toBe(false);
    expect(ACTIVE_CATEGORIES).toEqual(["malware"]);
  });

  it("never loads the adult-content test site in a run", async () => {
    const urls: string[] = [];
    const observations = await runBrowserCheck({
      pause: async () => undefined,
      load: async (base, query) => { urls.push(`${base}?kw=${query}`); return base.includes("testcategory") ? blockedFast : loaded; },
      reference: async () => ({ malware: "up", adult: "unknown" }),
      online: () => true,
      token: "t",
    });
    expect(urls.some((url) => url.includes("nudity"))).toBe(false);
    expect(observations.sites.adult).toEqual([]);
    const decision = classifyRun(observations, "cloudflare-family");
    expect(decision).toMatchObject({ headline: "block-observed", sites: { adult: { outcome: "not-checked" } } });
    expect(nextSteps(decision).join(" ")).not.toMatch(/adult/i);
    const saved = savedRun(decision, "home-wifi", "Safari", new Date("2026-12-28T10:00:00Z"));
    expect(parseHistory(JSON.stringify([saved]))).toEqual([saved]);
  });

  it("never has KeepWise's server fetch it", async () => {
    const fetcher = vi.fn(async () => svgResponse());
    expect(await createReferenceCheck(fetcher as unknown as typeof fetch)()).toEqual({ malware: "up", adult: "unknown" });
    expect(fetcher.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["https://malware.testcategory.com/static/gateway-logo.svg"]);
  });

  it("never names it on the page or in the limits", () => {
    const html = renderToStaticMarkup(<BrowserCheckScreen />);
    expect(html).not.toMatch(/adult-content test|nudity|one for adult content/i);
    expect(`${manifest.jobToBeDone} ${manifest.limitations.join(" ")}`).not.toMatch(/adult-content test|test sites/);
    expect(html).toContain("It never asks a child to visit or test anything.");
    expect(html).toContain("The images load in the background and are never shown.");
    expect(html).toContain("the filter and network you chose");
  });

  it("hides an older run's adult-test result and works its headline out again", () => {
    const old: SavedRun = { at: "2026-12-07T10:00:00.000Z", network: "home-wifi", browser: "Safari", expectation: "cloudflare-family",
      headline: "expected-block-absent", sites: { malware: "blocked", adult: "reached" } };
    expect(parseHistory(JSON.stringify([old]))).toEqual([{ ...old, headline: "block-observed", sites: { malware: "blocked", adult: "not-checked" } }]);
    const other = { ...old, expectation: "other" as const, headline: "block-observed" as const, sites: { malware: "reached", adult: "blocked" } as const };
    expect(parseHistory(JSON.stringify([other]))[0]).toMatchObject({ headline: "no-block-observed", sites: { adult: "not-checked" } });
    const runs = [run("home-wifi", "2026-12-07T10:00:00Z", "could-not-verify", "blocked"), run("mobile-data", "2026-12-07T10:05:00Z", "reached", "reached")];
    expect(compareNetworks(runs)).toEqual({ kind: "needs-clear-result", category: "malware" });
    const both = [run("home-wifi", "2026-12-07T10:00:00Z", "reached", "blocked"), run("mobile-data", "2026-12-07T10:05:00Z", "reached", "reached")];
    expect(compareNetworks(both)).toMatchObject({ kind: "neither", category: "malware", otherCategory: null });
    const summary = runSummary(parseHistory(JSON.stringify([old]))[0]);
    expect(summary).not.toMatch(/Expected block absent/i);
    // The adult-content filter was chosen but not tested, and the kept run says so (Astra roll-109 Q03 J01-5).
    expect(summary).toMatch(/Adult-content filtering was not checked\.$/);
  });

  it("doesn't compare networks on a site no run loaded", () => {
    const runs = [run("home-wifi", "2026-12-28T10:00:00Z", "could-not-verify", "not-checked"), run("mobile-data", "2026-12-28T10:05:00Z", "blocked", "not-checked")];
    expect(compareNetworks(runs)).toEqual({ kind: "needs-clear-result", category: "malware" });
  });
});

describe("the server reference route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is closed while the tool is dark, and open only in all-routes preview", async () => {
    expect(manifest.release).toBe("dark");
    expect(referenceOpen(false)).toBe(false);
    expect(referenceOpen(true)).toBe(true);
    vi.stubEnv("LAUNCH_ALL", "");
    const response = await referenceGet();
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
