/**
 * The gate's test member (CI only, made-up data only). It lets the 10/10 gate check /account and /library/*
 * as a signed-in, paid member without any change to app code and without any real service:
 *  - the local test stack (scripts/local-stack: real PostgreSQL built from the SQL files, plus the stand-in
 *    for the hosted sign-in and data API) in a fresh temporary folder;
 *  - a TLS proxy in front of the stand-in with a certificate made for this run, because a production build
 *    only accepts an https SUPABASE_URL (lib/auth/session.ts authConfig). The app server trusts that one
 *    certificate through NODE_EXTRA_CA_CERTS; nothing else does.
 *
 *   node scripts/gate/member.mjs up --out gate-out/member [--app-url https://localhost:3101]
 *     Starts the stack and proxy, writes <out>/member.env (env for the member app servers, which add
 *     APP_URL=https://localhost:<port> themselves) and
 *     <out>/member.json, then keeps running until it is stopped.
 *   node scripts/gate/member.mjs pay --out gate-out/member --server http://localhost:3101
 *     Signs the test member in once (so their account exists) and gives them a made-up auto-renewing
 *     membership through the same database functions the payment provider's events go through.
 *
 * browser.mjs calls memberCookie() before each member route, so a session never runs out mid-run.
 * Sign-in goes the real way: POST /auth/request, the code from the stand-in's outbox, POST /auth/code.
 * It never calls /api/account/membership (that path talks to the payment provider) or anything off this machine.
 * The gate only loads pages; it never presses "Cancel renewal" or any other button.
 */
import { expectedPence } from "../../lib/pricing.ts";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** A made-up address on a reserved test domain. */
export const MEMBER_EMAIL = "gate-member@example.test";
/** The app gives each sign-in its own cookie name (lib/auth/renewal.ts). This is a made-up one. */
export const SESSION_COOKIE = "kw_adult_session-" + "0".repeat(36);
/** Names that sign-in as the one this browser uses (lib/auth/renewal.ts CURRENT_COOKIE). Without it the site takes nobody as signed in. */
export const CURRENT = { name: "kw_adult_current", value: "0".repeat(20) };
/** Both, as a request carries them. */
export const sessionHeader = (cookie) => `${CURRENT.name}=${CURRENT.value}; ${SESSION_COOKIE}=${cookie}`;

const cookiePairs = (response) =>
  response.headers.getSetCookie().map((line) => line.split(";")[0]).filter((pair) => !/=$/.test(pair));

/**
 * Signs the test member in against one app server and returns the session cookie value.
 * `server` is where the app listens (http, this machine); `appUrl` is its configured APP_URL, which
 * sameOriginPost compares with the Origin header exactly, port included. By convention a member server on
 * http://localhost:N runs with APP_URL=https://localhost:N (the workflow sets it), so Chromium's localhost
 * rule lets the Secure session cookie ride plain http on this machine.
 */
export async function memberCookie({ server, appUrl = server.replace(/^http:/, "https:"), outboxUrl, email = MEMBER_EMAIL }) {
  const form = (fields) => new URLSearchParams(fields).toString();
  const post = (path, body, cookie) => fetch(server + path, {
    method: "POST", redirect: "manual", body,
    headers: { "content-type": "application/x-www-form-urlencoded", origin: appUrl, ...(cookie ? { cookie } : {}) },
  });
  const asked = await post("/auth/request", form({ email, adult: "yes", next: "/library" }));
  const flow = cookiePairs(asked).join("; ");
  if (asked.status !== 303 || !/sent=1/.test(asked.headers.get("location") ?? "") || !flow) {
    throw new Error(`test member: /auth/request answered ${asked.status} ${asked.headers.get("location") ?? ""}`);
  }
  const mail = await (await fetch(`${outboxUrl}?format=json`)).json();
  const code = mail.find((m) => m.to === email && m.state === "ready")?.code;
  if (!code) throw new Error("test member: no sign-in code in the stand-in outbox");
  const signedIn = await post("/auth/code", form({ code, next: "/library" }), flow);
  const session = cookiePairs(signedIn).find((pair) => pair.startsWith("kw_adult_session-"));
  if (signedIn.status !== 303 || !session) {
    throw new Error(`test member: /auth/code answered ${signedIn.status} ${signedIn.headers.get("location") ?? ""}`);
  }
  return session.slice(session.indexOf("=") + 1);
}

/** A certificate for 127.0.0.1 made for this run only, acting as its own authority. */
function makeCertificate(dir) {
  const key = join(dir, "standin-key.pem");
  const cert = join(dir, "standin-cert.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=keepwise-gate-standin",
    "-addext", "subjectAltName=IP:127.0.0.1", "-addext", "basicConstraints=critical,CA:TRUE",
    "-keyout", key, "-out", cert], { stdio: "ignore" });
  return { key, cert };
}

/** https://127.0.0.1:<port> → the stand-in. Method, path, headers (Host included) and body pass through unchanged. */
function startProxy({ key, cert }, target) {
  const to = new URL(target);
  const server = createHttpsServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
    const upstream = httpRequest({ host: to.hostname, port: to.port, method: req.method, path: req.url, headers: req.headers }, (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502); res.end(); });
    req.pipe(upstream);
  });
  return new Promise((ready) => server.listen(0, "127.0.0.1", () => ready(server)));
}

export function memberServerEnv(stackEnv, supabaseUrl, cert) {
  // The R1 server also serves signed-out pages. Keep their release configuration:
  // the stand-in's fictional seller and support inbox belong only to local checkout rehearsals.
  return {
    BILLING_MODE: "off",
    SUPABASE_URL: supabaseUrl,
    SUPABASE_ANON_KEY: stackEnv.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: stackEnv.SUPABASE_SERVICE_ROLE_KEY,
    NODE_EXTRA_CA_CERTS: cert,
  };
}

async function up(out, appUrl) {
  // scripts/local-stack refuses NODE_ENV=production; the stack itself is development-only tooling.
  const { startStack } = await import("../local-stack/stack.mjs");
  const dir = mkdtempSync(join(tmpdir(), "keepwise-gate-member-"));
  // Started as root, embedded-postgres runs initdb as its own user, which must be able to write here.
  if (process.getuid?.() === 0) chmodSync(dir, 0o777);
  const pgPort = Number(process.env.GATE_MEMBER_PG_PORT ?? 54339);
  const stack = await startStack({ dir, pgPort, apiPort: 0, appUrl,
    log: (line) => console.log(`[member] ${line}`) });
  const certs = makeCertificate(dir);
  const proxy = await startProxy(certs, stack.apiUrl);
  const supabaseUrl = `https://127.0.0.1:${proxy.address().port}`;
  const env = memberServerEnv(stack.env, supabaseUrl, certs.cert);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "member.env"), Object.entries(env).map(([k, v]) => `${k}=${JSON.stringify(String(v))}`).join("\n") + "\n");
  writeFileSync(join(out, "member.json"), JSON.stringify({ appUrl, supabaseUrl, pgPort, standIn: stack.apiUrl, outboxUrl: `${stack.apiUrl}/outbox`, email: MEMBER_EMAIL }, null, 2));
  console.log(`[member] stand-in ${stack.apiUrl}, TLS proxy ${supabaseUrl}, env in ${join(out, "member.env")}`);
  const stop = async () => { proxy.close(); await stack.stop(); process.exit(0); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

/**
 * The test member holds an auto-renewing membership (all memberships auto-renew), set up the way the payment
 * provider's events would: a bound checkout intent, kws_bind_subscription, then kws_apply_event with a paid first
 * invoice and an active subscription state (shapes from tests-db/subscriptions.test.ts). Made-up ids only, straight
 * into this run's made-up database; no provider and no app endpoint is involved. Access opened 3 days ago, so the
 * library is open and /account shows the membership card with "Cancel renewal".
 */
async function pay(out, server) {
  const info = JSON.parse(readFileSync(join(out, "member.json"), "utf8"));
  await memberCookie({ server, outboxUrl: info.outboxUrl }); // the account exists once the member has signed in
  const require = createRequire(createRequire(import.meta.url).resolve("embedded-postgres"));
  const { Client } = require("pg");
  const db = new Client({ host: "127.0.0.1", port: info.pgPort, user: "postgres", password: "local-stack", database: "app" });
  await db.connect();
  try {
    const one = async (text, values) => (await db.query(text, values)).rows[0];
    const user = await one("select id, auth_subject from users where email = $1", [info.email]);
    if (!user?.auth_subject) throw new Error("test member: no signed-in account");
    const day = 86_400_000; const now = Date.now();
    const iso = (t) => new Date(t).toISOString();
    const made = (prefix) => `${prefix}_gatemadeup${randomUUID().replaceAll("-", "")}`;
    const amountPence = expectedPence("family-year");
    const intent = await one(`insert into billing_intents (user_id, auth_subject, tier, plan, price_id, amount_pence, period_start, period_end, session_id)
      select $1, $2, 'system', 'family-year', 'price_gatemadeup', $4, s, ((s at time zone 'Europe/London') + interval '365 days') at time zone 'Europe/London', $3 from (select now() - interval '3 days' as s) start
      returning id, period_start, period_end`, [user.id, user.auth_subject, made("cs_test"), amountPence]);
    const starts = iso(intent.period_start); const ends = iso(intent.period_end);
    const sub = made("sub");
    await db.query("select * from kws_bind_subscription($1, $2, 'family-year', $3, $4, now() - interval '4 days')", [intent.id, sub, starts, ends]);
    const apply = (event) => {
      const e = { version: "1", ...event };
      return db.query("select kws_apply_event($1::jsonb, $2)", [JSON.stringify(e), createHash("sha256").update(JSON.stringify(e)).digest("hex")]);
    };
    await apply({ id: made("evt"), kind: "invoice_paid", subscription: sub, invoice: made("in"), paymentId: made("pi"), amountPence,
      currency: "GBP", renewal: false, paidAt: starts, periodEnd: ends, occurredAt: iso(now - 3 * day + 60_000) });
    await apply({ id: made("evt"), kind: "subscription_state", subscription: sub, status: "active", periodEnd: ends,
      cancelAtPeriodEnd: false, endedAt: "", occurredAt: iso(now - 3 * day + 120_000) });
    // Team 12: the made-up member has had their purchase confirmation, which opens access (kwn_confirmation.sql).
    await db.query(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
      select s.user_id, 'purchase_confirmation_copy', p.invoice_id, 'sent', 1, now(), now(), now(), 'gate'
      from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where s.user_id = $1 and not p.renewal
      on conflict (kind, key) do nothing`, [user.id]);
    await db.query(`insert into kws_start_requests(intent_id, requested_at, wording)
  select s.intent_id, p.paid_at - interval '1 minute', case when (p.paid_at at time zone 'Europe/London')::date < date '2027-01-01' then '2026-12-11.2' else '2027-01-01.1' end
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where s.user_id = $1 and not p.renewal and s.intent_id is not null
    and not exists (select 1 from kws_start_requests r where r.intent_id = s.intent_id and r.requested_at <= p.paid_at)`, [user.id]);
    const window = await one("select access_starts, access_ends from kws_access_window($1)", [user.id]);
    if (!window) throw new Error("test member: the made-up membership did not open access");
    // The receipt page takes the membership's checkout intent id (app/account/page.tsx links it; browser.mjs
    // fills {purchase} in config.json member.query).
    writeFileSync(join(out, "member.json"), JSON.stringify({ ...info, purchase: intent.id }, null, 2));
    console.log(`[member] ${info.email}: auto-renewing membership open until ${iso(window.access_ends)}`);
  } finally { await db.end(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const arg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
  const out = resolve(arg("--out", "gate-out/member"));
  const job = args[0] === "up" ? up(out, arg("--app-url", "https://localhost:3101"))
    : args[0] === "pay" ? pay(out, arg("--server", "http://localhost:3101"))
    : Promise.reject(new Error("Usage: node scripts/gate/member.mjs up|pay --out <dir>"));
  job.catch((error) => { console.error(error.message); process.exit(1); });
}
