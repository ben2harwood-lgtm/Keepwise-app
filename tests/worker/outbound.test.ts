/**
 * Runs our server-side requests inside workerd, the program Cloudflare runs the site on. Node accepts request settings
 * that workerd refuses, so a test in Node alone can pass while every such request fails once the site is deployed.
 * Miniflare starts workerd here. It comes with wrangler, at the version we deploy with. Nothing leaves this machine:
 * the made-up provider below answers every outgoing request.
 */
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Miniflare, Response as WorkerResponse, type Request as WorkerRequest } from "miniflare";

const KEY = "sk_test_madeup";
const token = (claims: object) => `e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.madeup`;
const now = Math.floor(Date.now() / 1000);
const session = token({ exp: now + 3600, amr: [{ method: "otp", timestamp: now - 60 }] });
/** The 30 days are over, so the site signs the adult out at the provider too. */
const lapsed = token({ exp: now + 3600, amr: [{ method: "otp", timestamp: now - 31 * 86_400 }] });

const ENTRY = `
import { renewSession } from "./lib/auth/renewal";
import { stripeConfig, stripeRequest } from "./lib/billing/fulfilment";
import { getDb } from "./lib/db";
import { getAuthClient, revokeProviderSession, verifyProviderIdentity } from "./lib/auth/session";
import { isTemporaryEmailFailure } from "./lib/auth/policy";
import { resendSender } from "./lib/notices/provider";
export default { async fetch(request) {
  const settle = async work => { try { return { value: await work() }; } catch (error) { return { error: String(error?.message ?? error) }; } };
  switch (new URL(request.url).pathname) {
    case "/renew": return Response.json(await settle(() => renewSession("renew-token")));
    case "/stripe-read": return Response.json(await settle(() => stripeRequest(stripeConfig(), "/v1/prices/price_madeup")));
    case "/stripe-write": return Response.json(await settle(() => stripeRequest(stripeConfig(), "/v1/refunds", new URLSearchParams({ a: "b" }), "once")));
    case "/stripe-delete": return Response.json(await settle(() => stripeRequest(stripeConfig(), "/v1/subscriptions/sub_madeup", undefined, undefined, fetch, "DELETE")));
    case "/database": return Response.json(await settle(async () => { const { data, error } = await getDb().from("users").select("id"); return { data, failed: !!error }; }));
    case "/database-write": return Response.json(await settle(async () => { const { error } = await getDb().rpc("kws_madeup", { a: 1 }); return { failed: !!error }; }));
    case "/sign-out-everywhere": return Response.json(await settle(async () => ({ failed: !!(await getDb().auth.admin.signOut("madeup", "global")).error })));
    // The functions the site really signs out and checks a sign-in with, on the client they really use (A02 J01-13).
    case "/revoke": return Response.json(await settle(async () => ({ revoked: await revokeProviderSession("madeup-token", "global") })));
    case "/identity": return Response.json(await settle(() => verifyProviderIdentity(getAuthClient(), "madeup-token")));
    case "/account-delete": return Response.json(await settle(async () => ({ failed: !!(await getDb().auth.admin.deleteUser("00000000-0000-4000-8000-000000000000")).error })));
    case "/sign-in-email": return Response.json(await settle(async () => ({ failed: !!(await getAuthClient().auth.signInWithOtp({ email: "adult@example.test" })).error })));
    case "/code": case "/link": return Response.json(await settle(async () => {
      const { data, error } = await getAuthClient().auth.verifyOtp(new URL(request.url).pathname === "/code"
        ? { email: "adult@example.test", token: "12345678", type: "email" } : { token_hash: "a".repeat(40), type: "email" });
      return error ? (isTemporaryEmailFailure(error) ? "unavailable" : "refused") : data.session?.access_token;
    }));
    case "/email": return Response.json(await settle(() => resendSender({ from: "a@example.test", apiKey: "madeup" })
      .send({ to: "adult@example.test", subject: "Made up", text: "Made up", html: "<p>Made up</p>", idempotencyKey: "once" })));
    case "/refused": return Response.json(await settle(() => fetch("https://provider.example/", { redirect: "error" }).then(r => r.status)));
  }
  return new Response(null, { status: 404 });
} };`;

let worker: Miniflare;
let answer: (request: WorkerRequest) => WorkerResponse;
let calls: { method: string; url: string }[] = [];

beforeAll(async () => {
  const root = path.resolve(__dirname, "../..");
  const { outputFiles } = await build({
    stdin: { contents: ENTRY, resolveDir: root, loader: "ts" }, bundle: true, write: false, format: "esm", target: "es2022",
    platform: "node", conditions: ["workerd", "worker"], external: ["node:*", "cloudflare:*"], logLevel: "silent",
    tsconfig: path.join(root, "tsconfig.json"),
    // The page framework is not part of these requests, and it can only be bundled by its own build.
    plugins: [{ name: "no-framework", setup(b) {
      b.onResolve({ filter: /^next(\/|$)/ }, args => ({ path: args.path, namespace: "no-framework" }));
      b.onLoad({ filter: /.*/, namespace: "no-framework" }, () => ({ contents: "module.exports = {};", loader: "js" }));
    } }],
  });
  // The same date and flags as the deployed site, so this fails if they ever change what a request may ask for.
  const config = readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
  const compatibilityDate = config.match(/"compatibility_date":\s*"([^"]+)"/)![1];
  const compatibilityFlags = JSON.parse(config.match(/"compatibility_flags":\s*(\[[^\]]*\])/)![1]) as string[];
  worker = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: outputFiles[0].text, compatibilityDate, compatibilityFlags,
    bindings: { NODE_ENV: "production", APP_URL: "https://site.example", SUPABASE_URL: "https://provider.example", SUPABASE_ANON_KEY: "madeup", SUPABASE_SERVICE_ROLE_KEY: "madeup",
      BILLING_MODE: "test", STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: `whsec_${"a".repeat(32)}`,
      STRIPE_PRICE_SYSTEM: "price_madeup" },
    outboundService: (request: WorkerRequest) => {
      calls.push({ method: request.method, url: request.url });
      return answer(request);
    },
  }));
  await worker.ready;
}, 60_000);
it("no server code asks for a setting Cloudflare refuses", () => {
  // lib/events.ts runs only in the browser, which accepts it.
  const files = ["lib", "app", "workers", "features", "components"].flatMap(dir => readdirSync(path.join(__dirname, "../..", dir), { recursive: true, encoding: "utf8" })
    .filter(file => /\.(ts|tsx|mjs)$/.test(file)).map(file => `${dir}/${file}`));
  const using = [...files, "middleware.ts"].filter(file => /redirect:\s*["']error["']/.test(readFileSync(path.join(__dirname, "../..", file), "utf8")));
  expect(using).toEqual(["lib/events.ts"]);
});

afterAll(async () => { await worker?.dispose(); });
beforeEach(() => { calls = []; });

const ask = async (route: string) => (await worker.dispatchFetch(`https://site.example${route}`)).json() as Promise<{ value?: unknown; error?: string }>;

it("runs where the setting we must not use really is refused", async () => {
  answer = () => new WorkerResponse("ok");
  expect((await ask("/refused")).error).toMatch(/redirect/i);
  expect(calls).toEqual([]);
});

it("renews a kept sign-in", async () => {
  answer = () => WorkerResponse.json({ access_token: session, refresh_token: "next-token" });
  expect((await ask("/renew")).value).toMatchObject({ status: "renewed", session, renew: "next-token" });
  expect(calls).toEqual([{ method: "POST", url: "https://provider.example/auth/v1/token?grant_type=refresh_token" }]);
});

it("ends a sign-in whose 30 days are over, at the provider too", async () => {
  answer = () => WorkerResponse.json({ access_token: lapsed, refresh_token: "next-token" });
  expect((await ask("/renew")).value).toEqual({ status: "ended" });
  expect(calls.map(call => call.url)).toContain("https://provider.example/auth/v1/logout?scope=local");
});

it.each([["/stripe-read", "GET"], ["/stripe-write", "POST"], ["/stripe-delete", "DELETE"]])("reaches Stripe: %s", async (route, method) => {
  answer = () => WorkerResponse.json({ object: "madeup" });
  expect(await ask(route)).toEqual({ value: { object: "madeup" } });
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ method, url: expect.stringMatching(/^https:\/\/api\.stripe\.com\/v1\//) });
});

it("reaches the database, the sign-in service and the email sender", async () => {
  answer = request => request.url.includes("/rest/") ? WorkerResponse.json([{ id: "a" }])
    : request.url.includes("resend") ? WorkerResponse.json({ id: "sent" }) : WorkerResponse.json({});
  expect((await ask("/database")).value).toEqual({ data: [{ id: "a" }], failed: false });
  expect(await ask("/sign-out-everywhere")).toEqual({ value: { failed: false } });
  expect(await ask("/sign-in-email")).toEqual({ value: { failed: false } });
  expect((await ask("/email")).value).toEqual({ id: "sent" });
  expect(calls).toHaveLength(4);
});

it.each([301, 302, 303, 307, 308])("never follows a %s with a key or token, and treats it as a failure", async status => {
  answer = () => new WorkerResponse(null, { status, headers: { location: "https://elsewhere.example/" } });
  // Not "ended": a provider that moves us on must not sign the adult out.
  expect((await ask("/renew")).value).toEqual({ status: "unavailable" });
  for (const route of ["/stripe-read", "/stripe-write", "/stripe-delete"]) expect((await ask(route)).error).toBe("stripe_unavailable");
  expect((await ask("/database")).value).toMatchObject({ failed: true });
  expect((await ask("/sign-out-everywhere")).value).toEqual({ failed: true });
  expect((await ask("/sign-in-email")).value).toEqual({ failed: true });
  expect((await ask("/email")).error).toBe(`send_failed:status_${status}`);
  expect(calls).toHaveLength(8);
  expect(calls.filter(call => call.url.includes("elsewhere"))).toEqual([]);
});

it("signs out and checks a sign-in through the real functions", async () => {
  answer = request => request.url.includes("/auth/v1/user") ? WorkerResponse.json({ id: "adult", email: "adult@example.test", email_confirmed_at: "2026-12-01T00:00:00Z", is_anonymous: false, phone: "" })
    : new WorkerResponse(null, { status: 204 });
  expect((await ask("/revoke")).value).toEqual({ revoked: true });
  expect((await ask("/identity")).value).toEqual({ id: "adult", email: "adult@example.test" });
  expect(calls).toEqual([
    { method: "POST", url: "https://provider.example/auth/v1/logout?scope=global" },
    { method: "GET", url: "https://provider.example/auth/v1/user" },
  ]);
});

/** A02 J01-1 and J01-2: a redirect with a body that reads as success, or as a refusal, is neither. */
it.each([301, 302, 303, 307, 308])("a %s is never a sign-out, a refused sign-in or a deleted account, whatever its body says", async status => {
  for (const body of ["null", "{}", "[]", '{"code":404,"error_code":"user_not_found","msg":"User not found"}',
    '{"code":403,"error_code":"session_not_found","msg":"Session not found"}']) {
    answer = () => new WorkerResponse(body, { status, headers: { location: "https://elsewhere.example/", "content-type": "application/json" } });
    expect((await ask("/revoke")).value, body).toEqual({ revoked: false });
    expect((await ask("/identity")).error, body).toBe("auth_unavailable");
    expect(await ask("/account-delete"), body).toEqual({ value: { failed: true } });
    expect((await ask("/database-write")).value, body).toEqual({ failed: true });
  }
  expect(calls.filter(call => call.url.includes("elsewhere"))).toEqual([]);
});

it.each([301, 302, 303, 307, 308])("a %s whose body is JSON null is still a failed database write or sign-out", async status => {
  answer = () => new WorkerResponse("null", { status, headers: { location: "https://elsewhere.example/", "content-type": "application/json" } });
  expect((await ask("/database-write")).value).toEqual({ failed: true });
  expect((await ask("/database")).value).toMatchObject({ failed: true });
  expect((await ask("/sign-out-everywhere")).value).toEqual({ failed: true });
  expect(calls.filter(call => call.url.includes("elsewhere"))).toEqual([]);
});

/** The real sign-in client reads these answers itself, so what it makes of each body is part of the test. */
it.each(["/code", "/link"])("tells an outage from a wrong code: %s", async route => {
  const location = { location: "https://elsewhere.example/" };
  const html = { "content-type": "text/html" };
  for (const outage of [
    ...[301, 302, 303, 307, 308].flatMap(status => [
      () => new WorkerResponse(null, { status, headers: location }),
      () => new WorkerResponse("<p>Moved</p>", { status, headers: { ...location, ...html } }),
      () => WorkerResponse.json({ msg: "moved" }, { status, headers: location }),
    ]),
    ...[403, 500, 502, 503].map(status => () => new WorkerResponse("<p>Try later</p>", { status, headers: html })),
    () => WorkerResponse.json({ msg: "slow down" }, { status: 429 }),
    () => WorkerResponse.json({ msg: "broken" }, { status: 500 }),
  ]) {
    calls = [];
    answer = outage;
    expect(await ask(route)).toEqual({ value: "unavailable" });
    expect(calls.map(call => call.url)).toEqual(["https://provider.example/auth/v1/verify"]);
  }
  answer = () => WorkerResponse.json({ code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, { status: 403 });
  expect(await ask(route)).toEqual({ value: "refused" });
  answer = () => WorkerResponse.json({ access_token: session, refresh_token: "next-token", token_type: "bearer", expires_in: 3600, user: { id: "adult" } });
  expect(await ask(route)).toEqual({ value: session });
});
