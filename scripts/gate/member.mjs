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
 *     Signs the test member in once (so their account exists) and applies the made-up "paid" event
 *     through the same database functions the real purchase path uses (scripts/local-stack/billing-event.mjs).
 *
 * browser.mjs calls memberCookie() before each member route, so a session never runs out mid-run.
 * Sign-in goes the real way: POST /auth/request, the code from the stand-in's outbox, POST /auth/code.
 * It never calls /api/account/membership (that path talks to the payment provider) or anything off this machine.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** A made-up address on a reserved test domain. */
export const MEMBER_EMAIL = "gate-member@example.test";
export const SESSION_COOKIE = "kw_adult_session";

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
  const session = cookiePairs(signedIn).find((pair) => pair.startsWith(`${SESSION_COOKIE}=`));
  if (signedIn.status !== 303 || !session) {
    throw new Error(`test member: /auth/code answered ${signedIn.status} ${signedIn.headers.get("location") ?? ""}`);
  }
  return session.slice(SESSION_COOKIE.length + 1);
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

async function up(out, appUrl) {
  // scripts/local-stack refuses NODE_ENV=production; the stack itself is development-only tooling.
  const { startStack } = await import("../local-stack/stack.mjs");
  const dir = mkdtempSync(join(tmpdir(), "keepwise-gate-member-"));
  // Started as root, embedded-postgres runs initdb as its own user, which must be able to write here.
  if (process.getuid?.() === 0) chmodSync(dir, 0o777);
  const stack = await startStack({ dir, pgPort: Number(process.env.GATE_MEMBER_PG_PORT ?? 54339), apiPort: 0, appUrl,
    log: (line) => console.log(`[member] ${line}`) });
  const certs = makeCertificate(dir);
  const proxy = await startProxy(certs, stack.apiUrl);
  const supabaseUrl = `https://127.0.0.1:${proxy.address().port}`;
  const env = { ...stack.env, SUPABASE_URL: supabaseUrl, NODE_EXTRA_CA_CERTS: certs.cert };
  delete env.LOCAL_BILLING; // made-up purchase events go through billing-event.mjs, not the app
  delete env.APP_URL; // each member server sets its own: APP_URL=https://localhost:<its port>
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "member.env"), Object.entries(env).map(([k, v]) => `${k}=${JSON.stringify(String(v))}`).join("\n") + "\n");
  writeFileSync(join(out, "member.json"), JSON.stringify({ appUrl, supabaseUrl, standIn: stack.apiUrl, outboxUrl: `${stack.apiUrl}/outbox`, email: MEMBER_EMAIL }, null, 2));
  console.log(`[member] stand-in ${stack.apiUrl}, TLS proxy ${supabaseUrl}, env in ${join(out, "member.env")}`);
  const stop = async () => { proxy.close(); await stack.stop(); process.exit(0); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

async function pay(out, server) {
  const info = JSON.parse(readFileSync(join(out, "member.json"), "utf8"));
  await memberCookie({ server, outboxUrl: info.outboxUrl });
  const port = new URL(info.standIn).port;
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("../local-stack/billing-event.mjs", import.meta.url)), "paid", info.email],
    { env: { ...process.env, LOCAL_STACK_API_PORT: port }, encoding: "utf8" });
  process.stdout.write(run.stdout); process.stderr.write(run.stderr);
  if (run.status !== 0 || !/"paid"/.test(run.stdout)) throw new Error("test member: the made-up payment did not apply");
  // The receipt page takes the paid billing intent's id (app/account/page.tsx links it; browser.mjs fills
  // {purchase} in config.json member.query). Made-up service key from scripts/local-stack/config.mjs.
  const key = "local-stack-service-role-key";
  const rows = await (await fetch(`${info.standIn}/rest/v1/billing_intents?select=id,paid_at&tier=eq.system`,
    { headers: { apikey: key, authorization: `Bearer ${key}` } })).json();
  const purchase = rows.find((row) => row.paid_at)?.id;
  if (!purchase) throw new Error("test member: no paid purchase row after the made-up payment");
  writeFileSync(join(out, "member.json"), JSON.stringify({ ...info, purchase }, null, 2));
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
