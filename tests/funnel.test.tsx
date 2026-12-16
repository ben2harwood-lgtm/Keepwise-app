import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { POST } from "../app/api/events/route";
import { getDb } from "../lib/db";
import { isLaunchPath } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";

vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
const rpc = vi.fn();
const flag = "NEXT_PUBLIC_FUNNEL_COUNTS";
const origin = "https://example.test";
function post(body: string, headers = {}, query = "") {
  return POST(new Request(origin + "/api/events" + query, { method: "POST", body,
    headers: { origin, "content-type": "application/x-www-form-urlencoded", ...headers } }));
}

beforeEach(() => {
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv(flag, "1");
  vi.mocked(getDb).mockReturnValue({ rpc } as unknown as ReturnType<typeof getDb>);
  rpc.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("defaults closed even on a direct POST and rejects the old arbitrary event shape", async () => {
  vi.stubEnv(flag, undefined);
  expect((await post("event=view_code_word")).status).toBe(404);
  expect((await post('{"type":"visit","sessionId":"abc","props":{"name":"test"}}',
    { "content-type": "application/json" })).status).toBe(404);
  expect(getDb).not.toHaveBeenCalled();
  for (const path of ["/api/events", "/admin/funnel"]) {
    expect(isLaunchPath(path)).toBe(false);
    expect(isFreeSitePath(path)).toBe(false);
  }
});

it("only passes one fixed counter name to the database, never request identifiers", async () => {
  const response = await post("event=view_code_word", {
    "x-forwarded-for": "192.0.2.1", "user-agent": "private", "cf-connecting-ip": "192.0.2.2" });
  expect(response.status).toBe(204);
  expect(response.headers.get("set-cookie")).toBeNull();
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  expect(rpc.mock.calls).toEqual([["kw_funnel_increment", { metric: "view_code_word" }]]);
});

it("rejects extras, duplicate fields, oversized inputs, arbitrary values and spoofed confirmations", async () => {
  for (const body of ["", "event=view_code_word&sessionId=x", "event=view_code_word&props=x",
    "event=card_printed&event=card_printed", "event=opt_in_confirmed", "event=view_first_hour",
    "event=" + "a".repeat(4097), "event=__proto__", "event=view_code_word%0A"]) {
    expect((await post(body)).status).toBe(400);
  }
  expect((await post("event=card_printed", {}, "?email=test")).status).toBe(400);
  expect((await post("event=card_printed", { origin: "https://other.test" })).status).toBe(403);
  expect(getDb).not.toHaveBeenCalled();
});

it("does not echo database errors or claim success on failure", async () => {
  rpc.mockRejectedValue(new Error("private"));
  const response = await post("event=share_code_word");
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private");
});

it("counts only eligible views, a share tap and a card print without cookies, referrers or input", async () => {
  const { watchTool, countShareTap } = await import("../lib/funnel-client");
  const fetch = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetch);
  const browser = Object.assign(new EventTarget(), { location: { pathname: "/code-word", search: "?secret=private" } });
  vi.stubGlobal("window", browser);
  vi.stubEnv(flag, "");
  watchTool("/code-word");
  countShareTap();
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv(flag, "1");
  const stop = watchTool("/code-word");
  countShareTap();
  browser.dispatchEvent(new Event("afterprint"));
  stop?.();
  browser.dispatchEvent(new Event("afterprint"));
  for (const path of ["/start", "/plan", "/sample", "/checklist", "/family-pact"]) {
    browser.location.pathname = path;
    watchTool(path);
  }
  for (const path of ["/first-hour", "/emergency", "/library/check", "/code-word/private", "/account", "/"]) {
    browser.location.pathname = path;
    watchTool(path);
    countShareTap();
  }
  expect(fetch.mock.calls).toEqual(["view_code_word", "share_code_word", "card_printed", "view_start",
    "view_plan", "view_sample", "view_checklist", "view_family_pact"].map(event => ["/api/events", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", mode: "same-origin",
    body: new URLSearchParams({ event }),
  }]));
});

it("only the server confirmation hook can count a confirmed opt-in, with no arguments", async () => {
  const { countConfirmedOptIn } = await import("../lib/funnel-server");
  vi.stubEnv(flag, undefined);
  await countConfirmedOptIn();
  expect(getDb).not.toHaveBeenCalled();
  vi.stubEnv(flag, "1");
  await countConfirmedOptIn();
  expect(rpc.mock.calls).toEqual([["kw_funnel_increment", { metric: "opt_in_confirmed" }]]);
});

it("the count page requires both flags, refuses production and shows only daily totals", async () => {
  const { default: Page, metadata } = await import("../app/admin/funnel/page");
  expect(metadata.robots).toEqual({ index: false, follow: false });
  vi.stubEnv("ADMIN_LOCAL", "");
  await expect(Page()).rejects.toThrow();
  vi.stubEnv("ADMIN_LOCAL", "1");
  vi.stubEnv("NODE_ENV", "production");
  await expect(Page()).rejects.toThrow();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv(flag, "0");
  await expect(Page()).rejects.toThrow();
  expect(getDb).not.toHaveBeenCalled();
  vi.stubEnv(flag, "1");
  rpc.mockResolvedValue({ data: [{ day: "2026-12-16", metric: "view_code_word", total: 12,
    extra: "private" }], error: null });
  const html = renderToStaticMarkup(await Page());
  expect(rpc.mock.calls).toEqual([["kw_funnel_counts"]]);
  expect(html).toContain("2026-12-16");
  expect(html).toContain("12</td>");
  expect(html).not.toContain("private");
});

it("runs retention on the authorised daily send even without visits or a configured sender", async () => {
  const { POST: notices } = await import("../app/api/ops/notices/route");
  const secret = "a".repeat(32);
  vi.stubEnv("NOTICES_JOB_SECRET", secret);
  vi.stubEnv("NOTICES_SENDER", "");
  const run = (token: string, mode: string, only?: string) => notices(new Request(origin + "/api/ops/notices", {
    method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify({ mode, only }),
  }));
  vi.stubEnv(flag, "");
  await run(secret, "send");
  vi.stubEnv(flag, "1");
  await run("wrong", "send");
  await run(secret, "send", "confirmations");
  expect(rpc).not.toHaveBeenCalled();
  await run(secret, "send");
  expect(rpc.mock.calls).toEqual([["kw_funnel_prune"]]);
});

it("accepts the browser form on a same-origin no-referrer POST and rejects cross-site or legacy traffic", async () => {
  const { countShareTap } = await import("../lib/funnel-client");
  const { track } = await import("../lib/events");
  vi.stubGlobal("window", { location: { pathname: "/plan", search: "?answer=private" } });
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await track({ type: "visit", sessionId: "private" });
  countShareTap();
  expect(fetch).toHaveBeenCalledTimes(1);
  const [path, init] = fetch.mock.calls[0];
  const request = new Request(origin + path, init);
  expect(await request.clone().text()).toBe("event=share_plan");
  request.headers.set("origin", "null");
  request.headers.set("sec-fetch-site", "same-origin");
  expect((await POST(request)).status).toBe(204);
  expect((await post("event=share_plan", { origin: "null", "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect((await post('{"type":"visit","sessionId":"private"}', { "content-type": "application/json" })).status).toBe(400);
  expect(rpc.mock.calls).toEqual([["kw_funnel_increment", { metric: "share_plan" }]]);
});

it("never collects in study mode even when flagged and retains no browser state", async () => {
  const { watchTool } = await import("../lib/funnel-client");
  const { countConfirmedOptIn } = await import("../lib/funnel-server");
  vi.stubEnv("KEEPWISE_STUDY", "1");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  watchTool("/start");
  await countConfirmedOptIn();
  expect((await post("event=view_start")).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
  expect(getDb).not.toHaveBeenCalled();
});
