import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/billing/founding/route";
import { foundingDigest } from "../lib/billing/founding";
import { adultTag } from "../lib/household/adult-tag";
import { getAdultSession } from "../lib/auth/session";
import { isStoreAppBlockedPath } from "../lib/store-app";

const fixture = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult" } })) }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: fixture.rpc }) }));

const origin = "https://keepwise.test";
const code = "0123456789abcdef0123456789abcdef";
const post = (body: string, from = origin) => POST(new Request(origin + "/api/billing/founding", {
  method: "POST", body: body.includes("owner=") ? body : `${body}&${new URLSearchParams({ owner: adultTag("adult") })}`, headers: { origin: from, "content-type": "application/x-www-form-urlencoded" },
}));
beforeEach(() => { fixture.rpc.mockReset().mockResolvedValue({ data: "2027-12-18T00:00:00Z", error: null }); vi.stubEnv("APP_URL", origin); });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("Founding Families redemption route", () => {
  it("does not exist unless FOUNDING_FAMILIES=1, and touches nothing", async () => {
    expect((await post("code=" + code)).status).toBe(404);
    expect(getAdultSession).not.toHaveBeenCalled();
    expect(fixture.rpc).not.toHaveBeenCalled();
  });

  it("redeems one code for the signed-in adult with only the code's hash, and takes no payment", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    const response = await post("code=0123-4567-89AB-CDEF-0123-4567-89ab-cdef");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/library");
    expect(fixture.rpc.mock.calls).toEqual([["kw_redeem_founding", { adult: "adult", digest: foundingDigest(code) }]]);
  });

  it("sends a refused or malformed code to a neutral answer", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    fixture.rpc.mockResolvedValue({ data: null, error: { message: "founding_unavailable" } });
    expect((await post("code=" + code)).headers.get("location")).toBe("/founding?result=invalid");
    fixture.rpc.mockResolvedValueOnce({ data: null, error: { message: "deletion_scheduled" } });
    expect((await post("code=" + code)).headers.get("location")).toBe("/founding?result=deletion");
    expect((await post("code=nope")).headers.get("location")).toBe("/founding?result=invalid");
    expect(fixture.rpc).toHaveBeenCalledTimes(2);
  });

  it("uses no code up for an adult the page wasn't drawn for (H-check G02 J01-8)", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    expect((await post(`code=${code}&${new URLSearchParams({ owner: adultTag("another") })}`)).headers.get("location")).toBe("/founding?result=held");
    expect((await post(`code=${code}&owner=`)).headers.get("location")).toBe("/founding?result=held");
    expect(fixture.rpc).not.toHaveBeenCalled();
  });

  it("does not blame the code when the database is the problem", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    fixture.rpc.mockResolvedValue({ data: null, error: { message: "TypeError: fetch failed" } });
    expect((await post("code=" + code)).headers.get("location")).toBe("/founding?result=held");
  });

  it("needs a same-origin post, one field and a signed-in adult", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    expect((await post("code=" + code, "https://evil.test")).status).toBe(403);
    expect((await post("code=" + code + "&extra=1")).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null } as never);
    expect((await post("code=" + code)).headers.get("location")).toBe("/sign-in?next=%2Ffounding");
    expect(fixture.rpc).not.toHaveBeenCalled();
  });

  it("stays out of the store apps", () => {
    expect(isStoreAppBlockedPath("/api/billing/founding")).toBe(true);
  });
});
