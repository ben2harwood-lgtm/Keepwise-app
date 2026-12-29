import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as changeMembership } from "../app/api/account/membership/route";
import { serve as middleware } from "../middleware";
import { isMembersNoCheckout, isSalesPath, salesShown, servedPath } from "../lib/release";
import { isFreeSiteOnly } from "../lib/account-release.mjs";

vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "absent", user: null }) }));

// "Members, no checkout" (KEEPWISE_RELEASE=r0m): invited families can sign in and use the library and Founding Families,
// and no route can start a purchase. A member who has already paid can still cancel or get a refund.
const origin = "https://keepwise.test";
const status = (path: string, method = "GET") => middleware(new NextRequest(new URL(path, origin), { method })).status;
beforeEach(() => { for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY"]) vi.stubEnv(key, ""); });
afterEach(() => vi.unstubAllEnvs());

const buyingRoutes = [
  "/pricing", "/pricing/", "/checkout/system", "/checkout/stay-current", "/api/billing/checkout",
  "/api/billing/local",
];
// The gift page and its POST stay for a gift already bought. The POST sells nothing here (tests/gift-sales.test.tsx).
const leavingRoutes = ["/api/billing/gift", "/api/account/membership", "/api/account/refund", "/api/billing/webhook"];
const memberRoutes = ["/sign-in", "/auth", "/account", "/account/delete", "/library", "/library/first-phone", "/gift", "/founding", "/api/billing/founding"];
const freeRoutes = ["/", "/start", "/plan", "/emergency", "/terms", "/privacy", "/guides", "/topics"];

describe("members, no checkout", () => {
  it("is its own release, neither free-only nor sales", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    expect(isMembersNoCheckout()).toBe(true);
    expect(isFreeSiteOnly()).toBe(false);
    expect(salesShown()).toBe(false);
    vi.stubEnv("KEEPWISE_RELEASE", " R0M ");
    expect(isMembersNoCheckout()).toBe(true);
  });

  it("closes every buying route, with any method", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    for (const path of buyingRoutes) for (const method of ["GET", "POST"]) expect(status(path, method), `${method} ${path}`).toBe(404);
  });

  it("opens sign-in, the account, the library and Founding Families, and the free site", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    for (const path of [...memberRoutes, ...freeRoutes]) expect(status(path), path).toBe(200);
  });

  it("lets a member who has already paid leave, and lets Stripe tell us about it, but refuses an upgrade or an undo", async () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    vi.stubEnv("APP_URL", origin);
    for (const path of leavingRoutes) expect(status(path, "POST"), path).toBe(200);
    const press = (action: string) => changeMembership(new Request(origin + "/api/account/membership", { method: "POST",
      body: "action=" + action, headers: { origin, "content-type": "application/x-www-form-urlencoded" } }));
    expect((await press("upgrade&quote=q&start=v")).status).toBe(404);
    expect((await press("resume")).status).toBe(404);
    expect((await press("cancel&membership=m")).headers.get("location")).toBe("/sign-in?next=%2Faccount");
  });

  it("keeps links to member pages and drops links to buying pages", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    for (const path of ["/library", "/account", "/sign-in", "/founding"]) expect(servedPath(path), path).toBe(path);
    for (const path of ["/pricing", "/checkout/system", "/api/billing/checkout"]) expect(servedPath(path), path).toBeUndefined();
  });

  it("does not widen the other releases", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0");
    for (const path of [...memberRoutes, ...buyingRoutes, ...leavingRoutes]) expect(status(path), path).toBe(404);
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const path of ["/pricing", "/gift", "/api/billing/founding"]) expect(status(path), path).toBe(200);
  });

  it("recognises buying paths exactly, and not Founding Families", () => {
    for (const path of buyingRoutes) expect(isSalesPath(path), path).toBe(true);
    for (const path of [...leavingRoutes, "/api/billing/founding", "/library", "/pricingfoo", "/account"]) expect(isSalesPath(path), path).toBe(false);
  });
});
