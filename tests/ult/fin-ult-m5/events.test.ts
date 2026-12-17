import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../../../app/api/events/route";
import { getDb } from "../../../lib/db";
import { countableEvent, EVENT_TYPES, track } from "../../../lib/events";
import { FUNNEL_EVENTS } from "../../../lib/funnel";
import * as launch from "../../../lib/launch";
import { analytics } from "../../../scripts/gate/privacy-allow.json";

const insert = vi.fn();
vi.mock("../../../lib/db", () => ({ getDb: vi.fn(() => ({ from: () => ({ insert }) })) }));
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function post(body: unknown) {
  return POST(new Request("https://example.test/api/events", { method: "POST", body: JSON.stringify(body) }));
}

it("matches every countable legacy and funnel event to the privacy inventory", () => {
  const countable = [...EVENT_TYPES, ...FUNNEL_EVENTS].filter(countableEvent);
  expect(countable.sort()).toEqual(Object.keys(analytics).sort());
});

it("keeps direct calls inert while the event route is off the launch list", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  await track({ type: "visit" });
  expect(send).not.toHaveBeenCalled();
  expect((await post({ type: "visit" })).status).toBe(404);
  expect(getDb).not.toHaveBeenCalled();
});

it("in a simulated launch sends only the reviewed count name, without cookies or referrer", async () => {
  vi.spyOn(launch, "isLaunchPath").mockImplementation(path => path === "/api/events");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  await track({ type: "visit", sessionId: "private", props: { details: "private" } });
  await track({ type: "purchase" });
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith("/api/events", expect.objectContaining({
    credentials: "omit", referrerPolicy: "no-referrer", body: JSON.stringify({ type: "visit" }),
  }));
});

it("rejects extra fields and unreviewed names before storage without echoing private input", async () => {
  vi.spyOn(launch, "isLaunchPath").mockReturnValue(true);
  for (const body of [null, [], { type: "purchase" }, { type: "private" }, { type: "visit", sessionId: "private" },
    { type: "visit", props: { note: "private" } }, { type: "visit", childName_private: "private" }]) {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("private");
  }
  expect(getDb).not.toHaveBeenCalled();
});

it("keeps all funnel counts out of legacy storage when the funnel flag is off", async () => {
  vi.spyOn(launch, "isLaunchPath").mockReturnValue(true);
  vi.stubEnv("NEXT_PUBLIC_FUNNEL_COUNTS", undefined);
  for (const type of FUNNEL_EVENTS) {
    expect((await post({ type })).status).toBe(404);
  }
  expect(getDb).not.toHaveBeenCalled();
});

it("stores only a reviewed name per count and never returns a database error detail", async () => {
  vi.spyOn(launch, "isLaunchPath").mockReturnValue(true);
  insert.mockResolvedValue({ error: null });
  for (const type of EVENT_TYPES.filter(countableEvent)) {
    expect((await post({ type })).status).toBe(202);
    expect(insert).toHaveBeenLastCalledWith({ type });
  }
  insert.mockRejectedValueOnce(new Error("private"));
  const failed = await post({ type: "visit" });
  expect(failed.status).toBe(503);
  expect(await failed.text()).not.toContain("private");
  insert.mockResolvedValueOnce({ error: { message: "private" } });
  const refused = await post({ type: "visit" });
  expect(refused.status).toBe(503);
  expect(await refused.text()).not.toContain("private");
  vi.mocked(getDb).mockReturnValueOnce(null);
  expect((await post({ type: "visit" })).status).toBe(503);
});

it.each([["KEEPWISE_RELEASE", "r0"], ["KEEPWISE_PREVIEW", "1"], ["KEEPWISE_STUDY", "1"]])(
  "does not count with %s set even if the event path is listed", async (key, value) => {
    vi.stubEnv(key, value);
    vi.spyOn(launch, "isLaunchPath").mockReturnValue(true);
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    await track({ type: "visit" });
    expect(send).not.toHaveBeenCalled();
    expect((await post({ type: "visit" })).status).toBe(404);
    expect(getDb).not.toHaveBeenCalled();
  });

it("does not let the all-routes development setting authorise measurement", async () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.spyOn(launch, "isLaunchPath").mockReturnValue(true);
  expect((await post({ type: "visit" })).status).toBe(404);
  expect(getDb).not.toHaveBeenCalled();
});
