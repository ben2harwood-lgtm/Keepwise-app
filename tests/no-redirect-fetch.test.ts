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

it("only a 204 confirms a sign-out, never a page that answers 200 (Astra Q11 J01-2)", async () => {
  const { revokeProviderSession } = await import("../lib/auth/session");
  for (const [status, body] of [[200, "[]"], [200, "{}"], [200, "<html>Welcome</html>"], [201, null], [202, null]] as const) {
    answer = () => new Response(body, { status });
    for (const scope of ["local", "global"] as const) expect(await revokeProviderSession("madeup", scope), `${status} ${body}`).toBe(false);
  }
  answer = () => new Response(null, { status: 204 });
  expect(await revokeProviderSession("madeup", "global")).toBe(true);
});

it("the sign-in client reads a sign-in ended on another device as signed out, not as an outage", async () => {
  const { getAuthClient, verifyProviderIdentity } = await import("../lib/auth/session");
  for (const [status, error_code] of [[403, "session_not_found"], [403, "bad_jwt"], [403, "user_not_found"]] as const) {
    answer = () => new Response(JSON.stringify({ code: status, error_code, msg: "No" }), { status, headers: { "content-type": "application/json" } });
    expect(await verifyProviderIdentity(getAuthClient()!, "madeup"), error_code).toBeNull();
  }
});

/** R69 J01-2: the library drops the status of any answer that names session_not_found, so these must not reach it. */
it.each([408, 429, 500, 503, 507, 520])("a %s is an outage for a sign-in and an emailed code, even when it names session_not_found", async status => {
  const { getAuthClient, verifyProviderIdentity } = await import("../lib/auth/session");
  const { isTemporaryEmailFailure } = await import("../lib/auth/policy");
  for (const error_code of ["session_not_found", "bad_jwt", "otp_expired"]) {
    answer = () => new Response(JSON.stringify({ code: status, error_code, msg: "No" }), { status, headers: { "content-type": "application/json" } });
    await expect(verifyProviderIdentity(getAuthClient()!, "madeup"), error_code).rejects.toThrow("auth_unavailable");
    const { error } = await getAuthClient()!.auth.verifyOtp({ email: "adult@example.test", token: "123456", type: "email" });
    expect(error?.status, error_code).toBe(status);
    expect(isTemporaryEmailFailure(error!), error_code).toBe(true);
  }
});

/** R69 J01-8: the key or token has already gone by the time a redirect to https arrives. */
it("no Supabase client sends anything over plain http, except to this computer outside production", async () => {
  answer = () => new Response(null, { status: 204 });
  const clients = async () => {
    vi.resetModules();
    const { getDb } = await import("../lib/db");
    const { getAuthClient, revokeProviderSession } = await import("../lib/auth/session");
    const { renewSession } = await import("../lib/auth/renewal");
    await renewSession("renew-token");
    return { db: getDb() !== null, auth: getAuthClient() !== null, revoked: await revokeProviderSession("madeup", "global") };
  };
  const none = { db: false, auth: false, revoked: false };
  const all = { db: true, auth: true, revoked: true };
  for (const url of ["http://provider.example", "http://127.0.0.1.provider.example", "ftp://localhost", "https://a:b@provider.example", "not an address"]) {
    vi.stubEnv("SUPABASE_URL", url);
    expect(await clients(), url).toEqual(none);
  }
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NODE_ENV", "production");
  expect(await clients()).toEqual(none);
  expect(calls).toEqual([]);
  vi.stubEnv("NODE_ENV", "test");
  expect(await clients()).toEqual(all);
  vi.stubEnv("SUPABASE_URL", "https://provider.example"); vi.stubEnv("NODE_ENV", "production");
  expect(await clients()).toEqual(all);
});

/** R69 J01-1: a failure the database client would read as no error is given an error body, keeping its status. */
const failed = (status: number, body: string | null, type = "application/json") =>
  new Response(body, { status, headers: body === null ? {} : { "content-type": type } });

it("passes every 2xx answer through untouched: same status, body and headers, empty ones included", async () => {
  const { fetchWithoutRedirects } = await import("../lib/no-redirect-fetch");
  for (const [status, body] of [[204, null], [200, null], [200, ""], [201, '[{"id":"a"}]'], [200, "null"]] as const) {
    const original = new Response(body, { status, headers: { "content-range": "0-0/1", "x-made-up": "kept", ...(body ? { "content-type": "application/json" } : {}) } });
    answer = () => original;
    const passed = await fetchWithoutRedirects("https://provider.example/rest/v1/x");
    expect(passed).toBe(original);
    expect(passed.status).toBe(status);
    expect([...passed.headers]).toEqual([...original.headers]);
    expect(await passed.text()).toBe(body ?? "");
  }
});

it("gives a failure with no real error in its body an error body, with the same status", async () => {
  const { fetchWithoutRedirects } = await import("../lib/no-redirect-fetch");
  for (const [status, body] of [[404, null], [404, ""], [404, "[]"], [404, '[{"id":"a"}]'], [401, "null"], [403, "null"],
    [500, "null"], [500, "false"], [400, '""'], [503, "<html>Busy</html>"], [409, "{}"]] as const) {
    answer = () => failed(status, body);
    const answered = await fetchWithoutRedirects("https://provider.example/rest/v1/x");
    expect(answered.status, `${status} ${body}`).toBe(status);
    expect(await answered.json()).toEqual({ code: `http_${status}`, message: `http_${status}: the service answered with no error details` });
  }
});

it("passes a real error object through as it came", async () => {
  const { fetchWithoutRedirects } = await import("../lib/no-redirect-fetch");
  for (const [status, body] of [[400, '{"code":"P0001","message":"payment_in_progress","details":null,"hint":null}'],
    [404, '{"code":404,"error_code":"user_not_found","msg":"User not found"}'], [500, '{"message":"boom"}']] as const) {
    answer = () => failed(status, body);
    const answered = await fetchWithoutRedirects("https://provider.example/rest/v1/x");
    expect(answered.status).toBe(status);
    expect(await answered.text()).toBe(body);
  }
});

it("a database write whose failure has an empty, array or JSON null body fails", async () => {
  const { getDb } = await import("../lib/db");
  for (const [status, body] of [[404, null], [404, "[]"], [401, "null"], [403, "null"], [500, "null"]] as const) {
    answer = () => failed(status, body);
    const rpc = await getDb()!.rpc("kwe_erase_account", { subject: "madeup" });
    expect(rpc.error, `${status} ${body}`).not.toBeNull();
    expect(rpc.status).toBe(status);
    expect(rpc.error?.code).toBe(`http_${status}`);
    const insert = await getDb()!.from("users").insert({ id: "a" });
    expect(insert.error, `${status} ${body}`).not.toBeNull();
  }
  // A real database refusal keeps its own code and words.
  answer = () => failed(400, '{"code":"P0001","message":"payment_in_progress","details":null,"hint":null}');
  const refused = await getDb()!.rpc("kwe_erase_account", { subject: "madeup" });
  expect(refused.error).toMatchObject({ code: "P0001", message: "payment_in_progress" });
});

it("account erasure does not return normally when the database answered an empty 404 or JSON null", async () => {
  const { getDb } = await import("../lib/db");
  const { eraseAccount, deleteProviderUser } = await import("../lib/account-erasure");
  // terminalProofs reads payment rows first: an empty list, then the erasure call fails.
  for (const body of [null, "null", "[]"]) {
    let step = 0;
    answer = () => (step++ === 0 ? new Response("[]", { status: 200, headers: { "content-type": "application/json" } }) : failed(404, body));
    await expect(eraseAccount(getDb()!, "11111111-1111-4111-8111-111111111111", "11111111-1111-4111-8111-111111111111", "receipt", async () => "x"))
      .rejects.toThrow("erasure_unavailable");
  }
  // The provider's real 404 for a user already deleted is still the successful retry; an empty 404 is not.
  answer = () => failed(404, '{"code":404,"error_code":"user_not_found","msg":"User not found"}');
  await expect(deleteProviderUser(getDb()!, "11111111-1111-4111-8111-111111111111")).resolves.toBeUndefined();
  answer = () => failed(404, null);
  await expect(deleteProviderUser(getDb()!, "11111111-1111-4111-8111-111111111111")).rejects.toThrow("provider_deletion_pending");
});

it("the sign-in client still reads a timeout, a limit, a fault or an unreadable failure as an outage", async () => {
  const { getAuthClient, verifyProviderIdentity } = await import("../lib/auth/session");
  for (const [status, body] of [[408, null], [429, "null"], [500, null], [503, "null"], [403, "[]"], [401, ""],
    [429, '{"code":429,"error_code":"over_request_rate_limit","msg":"Slow"}']] as const) {
    answer = () => failed(status, body);
    await expect(verifyProviderIdentity(getAuthClient()!, "madeup"), `${status} ${body}`).rejects.toThrow("auth_unavailable");
  }
});
