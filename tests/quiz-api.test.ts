import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/pii", async () => import("../lib/pii"));
vi.mock("@/lib/db", () => ({ getDb: () => { throw new Error("Database must not be used"); } }));
import { POST } from "../app/api/quiz/route";
function request(body: string, contentType = "application/json") {
  return new Request("http://localhost/api/quiz", { method: "POST", headers: { "content-type": contentType }, body });
}
describe("unavailable quiz email boundary", () => {
  it("never acknowledges a send/queue, with or without configured database values", async () => {
    vi.stubEnv("SUPABASE_URL", "https://fixture.invalid");
    try {
      const response = await POST(request("{}"));
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ ok: false, error: "email_unavailable" });
      expect(response.headers.get("cache-control")).toBe("no-store");
    } finally { vi.unstubAllEnvs(); }
  });
  it.each(["null", "[]", "1", '"hello"', "{", '{"score":4,"band":"good"}',
    '{"answers":[0,2,0,0,0,0,0,0]}', '{"email":"adult@example.invalid","adult_opt_in":true}',
    '{"email":7}', '{"marketing_consent":true}', '{"child_name":"fixture"}',
    '{"unexpected":{"school":"fixture"}}', '{"__proto__":{}}', " ".repeat(257) + "{}"])(
    "rejects unsupported data with a generic error: %s", async (body) => {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ ok: false, error: "invalid_request" });
    });
  it("rejects non-JSON media types and read exceptions", async () => {
    expect((await POST(request("{}", "text/plain"))).status).toBe(400);
    const broken = new Request("http://localhost/api/quiz", { method: "POST",
      headers: { "content-type": "application/json" },
      body: new ReadableStream({ start(controller) { controller.error(new Error("private detail")); } }),
      duplex: "half",
    } as RequestInit);
    const response = await POST(broken);
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("private detail");
  });
});
