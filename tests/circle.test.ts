import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { serve as middleware } from "../middleware";
import { circleEnabled, circleTester, circleLimits } from "../lib/circle/entitlement";
import { preparePlan, readPlan } from "../lib/circle/plan";
import { circleAction } from "../app/circle/action";
import { tokenHash } from "../lib/sync/server";
import Page, { metadata } from "../app/circle/page";
import { COURSE_OPEN } from "./helpers/switch-state";

const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), origin: vi.fn() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: mocks.session }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: mocks.rpc }) }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: mocks.origin }) }));
const adult = { id: crypto.randomUUID(), email: "adult@example.test", hasPaidPurchase: true, isCurrent: true };
const origin = "http://localhost:3000";
beforeEach(() => {
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("CIRCLE_TEST_ADULTS", adult.email);
  mocks.origin.mockReturnValue(origin);
  mocks.session.mockResolvedValue({ status: "authenticated", user: adult });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("lets only the exact Circle route through middleware for local testing without wider preview", () => {
  const status = (path: string) => middleware(new NextRequest(new URL(path, origin))).status;
  vi.stubEnv("LAUNCH_ALL", undefined);
  vi.stubEnv("KEEPWISE_PREVIEW", undefined);
  vi.stubEnv("KEEPWISE_STUDY", undefined);
  vi.stubEnv("KEEPWISE_RELEASE", undefined);
  for (const off of [undefined, "", " , "]) {
    vi.stubEnv("CIRCLE_TEST_ADULTS", off);
    expect(status("/circle")).toBe(404);
  }
  vi.stubEnv("CIRCLE_TEST_ADULTS", adult.email);
  expect(status("/circle")).toBe(200);
  for (const path of ["/circle/other", "/circle-other", "/api/circle", "/course", "/admin"]) {
    // /course is off the list until its LAUNCH_PENDING line opens it; then it is served like any launch page.
    expect(status(path), path).toBe(path === "/course" && COURSE_OPEN ? 200 : 404);
  }
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(status("/circle")).toBe(404);
  vi.stubEnv("KEEPWISE_RELEASE", undefined);
  vi.stubEnv("NODE_ENV", "production");
  expect(status("/circle")).toBe(404);
});

it("is closed by default even for a payer and never available in production, R0 or preview", async () => {
  vi.stubEnv("CIRCLE_TEST_ADULTS", "");
  expect(circleEnabled()).toBe(false);
  expect(metadata.robots).toMatchObject({ index: false, follow: false });
  await expect(Page()).rejects.toThrow(/404/);
  expect(await circleAction({ action: "state" })).toEqual({ status: "unavailable" });
  expect(mocks.session).not.toHaveBeenCalled();
  vi.stubEnv("CIRCLE_TEST_ADULTS", adult.email);
  for (const [name, value] of [["KEEPWISE_RELEASE", "r0"], ["KEEPWISE_PREVIEW", "1"], ["NODE_ENV", "production"]]) {
    vi.stubEnv(name, value);
    expect(circleTester(adult.email)).toBe(false);
    vi.stubEnv(name, "");
  }
});

it("uses fixed choices sealed for this Circle only, never completion data", async () => {
  const { sealed, key } = await preparePlan(["callback"]);
  expect(JSON.stringify(sealed)).not.toContain("callback");
  expect(await readPlan(sealed, key)).toEqual(["callback"]);
  await expect(readPlan(sealed, (await preparePlan(["contacts"])).key)).rejects.toThrow();
  await expect(preparePlan(["callback", "done"] as never)).rejects.toThrow();
  await expect(preparePlan([])).rejects.toThrow();
});

it("binds invitation to the signed-in payer, sends only ciphertext and token hash to SQL", async () => {
  expect(circleLimits).toEqual({ households: 4, adults: 8, phaseHouseholds: 2 });
  const { sealed } = await preparePlan(["callback"]);
  const id = crypto.randomUUID();
  mocks.rpc.mockResolvedValue({ data: { status: "pending", id } });
  const result = await circleAction({ action: "invite", consent: true, sealed });
  if (result.status !== "pending" || !result.token) throw Error("no invitation");
  expect(mocks.rpc).toHaveBeenCalledWith("kw_circle", {
    p_actor: adult.id, p_action: "invite", p_hash: tokenHash(result.token), p_sealed: sealed,
  });
  expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain(result.token);
  mocks.session.mockResolvedValue({ status: "authenticated", user: { ...adult, viaGift: true } });
  expect(await circleAction({ action: "invite", consent: true, sealed })).toEqual({ status: "unavailable" });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});

it("lets a free tester accept by consent and leave only their current plan", async () => {
  const token = "a".repeat(43);
  const id = crypto.randomUUID();
  mocks.session.mockResolvedValue({ status: "authenticated", user: { ...adult, hasPaidPurchase: false, isCurrent: false } });
  mocks.rpc.mockResolvedValue({ data: { status: "guest", id, sealed: (await preparePlan(["callback"])).sealed } });
  expect((await circleAction({ action: "accept", token, consent: true })).status).toBe("guest");
  expect(mocks.rpc).toHaveBeenCalledWith("kw_circle", { p_actor: adult.id, p_action: "accept", p_hash: tokenHash(token) });
  mocks.rpc.mockResolvedValue({ data: { status: "none" } });
  expect(await circleAction({ action: "remove", id })).toMatchObject({ status: "none" });
  expect(mocks.rpc).toHaveBeenLastCalledWith("kw_circle", { p_actor: adult.id, p_action: "remove", p_id: id });
});

it("rejects cross-origin, non-testers, unsigned requests, extra fields, missing consent and check-ins", async () => {
  for (const command of [{ action: "accept", consent: false, token: "a".repeat(43) },
    { action: "accept", consent: true, token: "bad" }, { action: "state", adult: adult.id },
    { action: "invite", sealed: { ct: "text" }, consent: true }, { action: "check-in" }, { action: "remove" }]) {
    expect(await circleAction(command)).toEqual({ status: "unavailable" });
  }
  mocks.session.mockResolvedValueOnce({ status: "absent" })
    .mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "else@example.test" } });
  await circleAction({ action: "state" });
  await circleAction({ action: "state" });
  mocks.origin.mockReturnValue("https://other.example.test");
  await circleAction({ action: "state" });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("never lists Circle for launch or indexing, or grants household access to a guest", async () => {
  const { isLaunchPath } = await import("../lib/launch");
  const { sitemapPaths } = await import("../app/sitemap");
  expect(isLaunchPath("/circle")).toBe(false);
  expect(sitemapPaths()).not.toContain("/circle");
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, viaHousehold: true } });
  expect((await Page()).props.payer).toBe(false);
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "other@example.test" } });
  await expect(Page()).rejects.toThrow(/404/);
});

it("does not offer a plan for an expired, inherited or unpaid membership or accept extra fields on ciphertext", async () => {
  const { sealed } = await preparePlan(["contacts"]);
  const command = { action: "invite", consent: true, sealed };
  for (const change of [{ viaHousehold: true }, { isCurrent: false }, { hasPaidPurchase: false }]) {
    mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, ...change } });
    expect(await circleAction(command)).toEqual({ status: "unavailable" });
  }
  expect(await circleAction({ ...command, sealed: { ...sealed, message: "text" } })).toEqual({ status: "unavailable" });
  expect(await circleAction({ ...command, consent: false })).toEqual({ status: "unavailable" });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("keeps database errors private", async () => {
  mocks.rpc.mockResolvedValue({ error: { message: "details" } });
  expect(await circleAction({ action: "state" })).toEqual({ status: "unavailable" });
});
