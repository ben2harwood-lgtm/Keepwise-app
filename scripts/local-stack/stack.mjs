/**
 * Starts the local test stack: real PostgreSQL (from node_modules, data under .local-stack/) built
 * from the real SQL files, plus the stand-in for the hosted service. Development only.
 */
import { KEYS, ROOT, SQL_FILES } from "./config.mjs";
import EmbeddedPostgres from "embedded-postgres";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createStandIn } from "./stand-in.mjs";

const DATABASE = "app";

/**
 * Model a fresh hosted project: its three API roles, explicit grants for objects in `public`,
 * and an `auth` schema. kw005 names these roles, so plain PostgreSQL
 * needs them first. `local_stack.applied` remembers which SQL files this database was built from.
 */
const HOSTED_BASELINE = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  confirmation_sent_at timestamptz,
  recovery_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create schema if not exists local_stack;
create table if not exists local_stack.applied (
  file text primary key, sha256 text not null, applied_at timestamptz not null default now()
);`;

/**
 * @param {{ dir: string, pgPort: number, apiPort: number, appUrl: string, reset?: boolean,
 *   now?: () => number, otpTtlSeconds?: number, log?: (line: string) => void }} options
 * `reset` rebuilds the made-up database from the SQL files. `now` lets a test move the stand-in's clock.
 */
export async function startStack({ dir, pgPort, apiPort, appUrl, reset = false, now = Date.now, otpTtlSeconds = 3600, log = () => {} }) {
  const dataDir = path.join(dir, "pg");
  const outboxDir = path.join(dir, "outbox");
  await mkdir(outboxDir, { recursive: true });
  const pgLog = [];
  const keep = (message) => { pgLog.push(String(message)); if (pgLog.length > 30) pgLog.shift(); };
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir, port: pgPort, user: "postgres", password: "local-stack", persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: keep, onError: keep,
  });
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) await pg.initialise();
  try { await pg.start(); } catch {
    throw new Error(`PostgreSQL did not start on port ${pgPort}. Is another copy already running?\n${pgLog.join("")}`);
  }
  let client; let server;
  const stop = async () => {
    if (server) { server.closeAllConnections(); await new Promise((done) => server.close(done)); }
    if (client) await client.end().catch(() => {});
    await pg.stop();
  };
  try {
    const admin = pg.getPgClient("postgres");
    await admin.connect();
    if (reset) await admin.query(`drop database if exists ${DATABASE} with (force)`);
    const exists = await admin.query("select 1 from pg_database where datname = $1", [DATABASE]);
    if (exists.rowCount === 0) await admin.query(`create database ${DATABASE}`);
    await admin.end();

    client = pg.getPgClient(DATABASE);
    await client.connect();
    await client.query(HOSTED_BASELINE);
    // Internal Circle rehearsals, Ask KeepWise rehearsals (KW-ASK1) and the dark yearly re-check only. Never part of the hosted install list.
    const files = [...SQL_FILES, ...(process.env.CIRCLE_TEST_ADULTS?.trim() ? ["supabase/migrations/kw_circle.sql"] : []),
      ...(process.env.KEEPWISE_YEARLY_RECHECK?.trim() === "1" ? ["supabase/migrations/kwn_yearly_recheck.sql"] : [])];
    if (process.env.ASK_TEST_ADULTS?.trim()) files.push("supabase/migrations/kw_ask.sql");
    for (const file of files) {
      const text = await readFile(path.join(ROOT, file), "utf8");
      const sha256 = createHash("sha256").update(text).digest("hex");
      const applied = await client.query("select sha256 from local_stack.applied where file = $1", [file]);
      if (applied.rows[0]?.sha256 === sha256) continue;
      if (applied.rowCount) {
        throw new Error(`${file} has changed since this local database was built. Start again with --reset to rebuild the made-up database.`);
      }
      try { await client.query(text); } catch (error) {
        await client.query("rollback").catch(() => {});
        throw new Error(`${file} did not apply: ${error.message}`);
      }
      await client.query("insert into local_stack.applied (file, sha256) values ($1, $2)", [file, sha256]);
      log(`applied ${file}`);
    }

    // One connection, one statement at a time. API requests run as the role their key stands for,
    // so the real grants and row-level rules decide what each key can do.
    /** @typedef {Promise<{ rows: any[], rowCount: number | null }>} Rows */
    let queue = Promise.resolve();
    /** @type {(work: () => Rows) => Rows} */
    const inTurn = (work) => { const result = queue.then(work); queue = result.then(() => {}, () => {}); return result; };
    /** @type {(text: string, values?: unknown[]) => Rows} */
    const sql = (text, values = []) => inTurn(() => client.query(text, values));
    /** @type {(role: "service_role" | "anon", text: string, values?: unknown[]) => Rows} */
    const asRole = (role, text, values = []) => inTurn(async () => {
      await client.query("begin");
      try {
        await client.query(`set local role ${role}`);
        const result = await client.query(text, values);
        await client.query("commit");
        return result;
      } catch (error) { await client.query("rollback"); throw error; }
    });

    server = createServer(createStandIn({ sql, asRole, appUrl, outboxDir, now, otpTtlSeconds, log }));
    await new Promise((ready, failed) => {
      server.once("error", (error) => failed(new Error(`The stand-in could not listen on 127.0.0.1:${apiPort}: ${error.message}`)));
      server.listen(apiPort, "127.0.0.1", ready);
    });
    const apiUrl = `http://127.0.0.1:${server.address().port}`;
    return {
      apiUrl, outboxDir, sql, stop,
      /** A second, separate connection (for tests of concurrent transactions). The caller ends it. */
      connect: async () => { const extra = pg.getPgClient(DATABASE); await extra.connect(); return extra; },
      env: { LOCAL_BILLING: "1", BILLING_MODE: "off", NEXT_PUBLIC_LEGAL_NAME: "Fictional Local Seller Ltd",
        NEXT_PUBLIC_COMPANY_NUMBER: "TEST0001", NEXT_PUBLIC_REGISTERED_IN: "England and Wales", NEXT_PUBLIC_REGISTERED_OFFICE: "2 Fictional Street, Test Town",
        NEXT_PUBLIC_LEGAL_ADDRESS: "1 Fictional Street, Test Town", NEXT_PUBLIC_SUPPORT_EMAIL: "help@example.test",
        ERASURE_RECEIPT_SECRET: "local-stack-fictional-erasure-secret", PLAN_KEPT_SECRET: "local-stack-fictional-plan-reminders-secret",
        SUPABASE_URL: apiUrl, SUPABASE_ANON_KEY: KEYS.anon, SUPABASE_SERVICE_ROLE_KEY: KEYS.service, APP_URL: appUrl },
    };
  } catch (error) { await stop().catch(() => {}); throw error; }
}
