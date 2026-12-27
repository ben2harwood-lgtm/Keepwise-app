/** A02 J01-1 and J01-2: a redirect is a failed request, even when its body reads like a good answer. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const moved = (body: string | null, status = 302) => new Response(body, {
  status, headers: { location: "https://elsewhere.example/", ...(body ? { "content-type": "application/json" } : {}) },
});
let calls: { url: string; redirect?: RequestRedirect }[] = [];
let answer: () => Response;

beforeEach(() => {
  vi.resetModules();
  calls = [];
  vi.stubEnv("SUPABASE_URL", "https://provider.example");
  vi.stubEnv("SUPABASE_ANON_KEY", "madeup");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "madeup");
  vi.stubEnv("APP_URL", "https://site.example");
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input instanceof Request ? input.url : input), redirect: init?.redirect });
    return answer();
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([301, 302, 303, 307, 308])("refuses a %s whatever its body, and never follows it", async status => {
  const { fetchWithoutRedirects, REDIRECT_REFUSED } = await import("../lib/no-redirect-fetch");
  for (const body of [null, "null", "{}", "[]", '{"error_code":"user_not_found"}']) {
    answer = () => moved(body, status);
    const refused = await fetchWithoutRedirects("https://provider.example/rest/v1/x", { redirect: "follow" });
    expect(refused.status).toBe(502);
    expect(refused.ok).toBe(false);
    expect(await refused.json()).toEqual({ code: REDIRECT_REFUSED, message: `${REDIRECT_REFUSED}: ${status}` });
  }
  expect(calls.every(call => call.redirect === "manual" && !call.url.includes("elsewhere"))).toBe(true);
});

it("passes every other answer through unchanged, errors included", async () => {
  const { fetchWithoutRedirects } = await import("../lib/no-redirect-fetch");
  for (const status of [200, 201, 204, 400, 404, 500]) {
    answer = () => new Response(status === 204 ? null : "null", { status });
    expect((await fetchWithoutRedirects("https://provider.example/")).status).toBe(status);
  }
});

it("a database write answered by a redirect with a JSON null body fails", async () => {
  const { getDb } = await import("../lib/db");
  answer = () => moved("null");
  const rpc = await getDb()!.rpc("kws_record_event", { event: "madeup" });
  expect(rpc.error).not.toBeNull();
  const insert = await getDb()!.from("users").insert({ id: "a" });
  expect(insert.error).not.toBeNull();
  // The admin side of the same client: deleting a user answered by a redirect is not "already deleted".
  answer = () => moved('{"code":404,"error_code":"user_not_found","msg":"User not found"}');
  const deleted = await getDb()!.auth.admin.deleteUser("11111111-1111-4111-8111-111111111111");
  expect(deleted.error).not.toBeNull();
  expect(deleted.error?.code).not.toBe("user_not_found");
  expect(calls.filter(call => call.url.includes("elsewhere"))).toEqual([]);
  // One request each: a refused redirect is not retried.
  expect(calls).toHaveLength(3);
});

it("the sign-in client reads a redirect as an outage, not a refusal or a success", async () => {
  const { getAuthClient, verifyProviderIdentity, revokeProviderSession } = await import("../lib/auth/session");
  answer = () => moved('{"code":403,"error_code":"session_not_found","msg":"Session not found"}');
  await expect(verifyProviderIdentity(getAuthClient()!, "madeup")).rejects.toThrow("auth_unavailable");
  answer = () => moved("null");
  expect(await revokeProviderSession("madeup", "global")).toBe(false);
  expect(calls.every(call => call.redirect === "manual")).toBe(true);
});

it("the sign-in client reads a sign-in ended on another device as signed out, not as an outage", async () => {
  const { getAuthClient, verifyProviderIdentity } = await import("../lib/auth/session");
  for (const [status, error_code] of [[403, "session_not_found"], [403, "bad_jwt"], [403, "user_not_found"]] as const) {
    answer = () => new Response(JSON.stringify({ code: status, error_code, msg: "No" }), { status, headers: { "content-type": "application/json" } });
    expect(await verifyProviderIdentity(getAuthClient()!, "madeup"), error_code).toBeNull();
  }
});
