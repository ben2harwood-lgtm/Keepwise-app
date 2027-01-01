/**
 * A small stand-in for the hosted service, for development only. It answers only what the app calls:
 *
 *   Sign-in  POST /auth/v1/otp, POST /auth/v1/verify, GET /auth/v1/user, POST /auth/v1/logout,
 *            POST /auth/v1/token?grant_type=refresh_token
 *            POST /auth/v1/admin/{generate_link,users} (the store-review sign-in, lib/auth/reviewer.ts)
 *   Data     GET and POST /rest/v1/{users,purchases,subscriptions,billing_intents}; GET /rest/v1/{billing_subscriptions,billing_payments}
 *            POST /rest/v1/rpc/{kw005_create_intent,kw005_bind_session,kw005_apply_event,kwa8b_create_intent,kwa8b_retire_intent,kwa8d_create_renewal}
 *   Outbox   GET /outbox  (the sign-in "emails"; none is ever sent)
 *
 * Every data request runs as SQL on the real database, as the role its key stands for, so the real
 * constraints, grants and functions decide the result. Anything else gets a 501, so a gap is loud.
 */
import { KEYS } from "./config.mjs";
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { writeFile, readFile } from "node:fs/promises";
import { madeUpEvent, eventDigest, madeUpSessionId } from "./made-up-event.mjs";
import { refundDayEnds } from "../../lib/billing/uk-days.mjs";
import path from "node:path";

const TABLES = ["users", "purchases", "subscriptions", "billing_intents", "kwe_erasure_jobs", "kw_founding_grants", "kwe_delete_requests"];
/** Read only: the auto-renewing membership the account page shows (KW-S2). They change only through kws_apply_event. */
const READ_TABLES = [...TABLES, "billing_subscriptions", "billing_payments", "kwn_payment_dates", "notice_choices", "kws_refund_holds", "kws_failed_refunds", "notice_acknowledgements", "kws_start_requests", "notice_places"];
const FUNCTIONS = [
  ...(process.env.CIRCLE_TEST_ADULTS?.trim() ? ["kw_circle"] : []),
  // KW-RECHECK (dark): only while supabase/migrations/kwn_yearly_recheck.sql is applied.
  ...(process.env.KEEPWISE_YEARLY_RECHECK?.trim() === "1" ? ["kwn_set_recheck", "kwn_due_recheck"] : []),
  ...(process.env.ASK_TEST_ADULTS?.trim() ? ["kw_ask_take", "kw_ask_outcome", "kw_ask_prune"] : []),
  "kws_prepare_upgrade", "kws_create_intent", "kws_can_rejoin", "kws_bind_subscription", "kws_apply_event", "kws_note_start_now", "kws_note_cancel_info", "kws_lapsed_members", "kws_erase_lapsed", "kws_set_access_days", "kws_lapsed_signins", "kws_erase_signin", "kws_clear_short_records", "kws_erase_lapsed_signins", "kws_note_retention_run", "kws_last_retention_run", "kws_retention_work", "kws_keep_retention_place", "kw005_create_intent", "kw005_bind_session", "kw005_apply_event", "kwa8b_create_intent", "kwa8b_retire_intent", "kwa8d_create_renewal", "kwe_erase_account", "kws_access_window", "kws_household_window", "kws_household_browsers", "kws_leave_households", "kwe_erase_noted", "kwe_suppressions_removed",
  "kws_upgrade_request", "kwe_deletion_state", "kwe_queue_deletion", "kwe_cancel_deletion", "kws_hold_refund", "kws_owe_refund", "kws_note_dispute", "kws_close_dispute", "kws_payment_work", "kws_note_checkout", "kws_apply_refunded_payment", "kws_release_refund", "kws_close_refund", "kwe_delete_now", "kwe_end_refunds",
  "kwe_find_person", "kwe_delete_checked", "kwe_withdraw_delete", "kwe_hold_account", "kwe_release_hold", "kwe_held", "kwe_entry_held", "kwe_confirmations_told",
  "kw_funnel_increment", "kw_funnel_prune", "kw_funnel_counts",
  "kw_plus_register", "kw_plus_withdraw", "kw_plus_claim",
  "kws_gifts_for", "kws_gift_confirmation_downloaded", "kws_gift_confirmation_saved", "kws_issue_gift", "kws_gift_code_saved", "kws_redeem_gift", "kws_refund_gift", "kws_gift_refund_work", "kws_retire_unstarted",
  "kws_reviewer_reserve", "kws_reviewer_reset", "kwl_signin_reserve", "kwl_signin_give_back", "kwl_signin_clear",
  "kw_redeem_founding", "kw_revoke_founding", "kw_founding_report",
  // Apple in-app subscriptions (supabase/migrations/kwa_apple.sql).
  "kwa_start", "kwa_billing_source", "kwa_apply", "kwa_seen", "kwa_unseen", "kwa_standing", "kwa_export", "kwa_to_check", "kwa_checked", "kwa_read_to", "kwa_note_read", "kwa_note_unread", "kwa_note_gap", "kwa_alerts_due", "kwa_alerts_told", "kwa_tidy", "kwa_release", "kwa_wait", "kwa_waiting", "kwa_mark_reviewer", "kwa_note_unresolved",
  // Team 12 notices (supabase/migrations/kwn_notices.sql).
  "kwn_record_ack", "kwn_due_acks", "kwn_note_outcome",
  "kwn_request_cancellation", "kwn_complete_cancellation", "kwn_resume", "kwn_cancellation_work",
  "kwn_claim_renewal", "kwn_release_renewal",
  "kwn_member_open", "kwn_set_choices", "kwn_unsubscribe", "kwn_due_gift_confirmations", "kwn_due_renewals", "kwn_renewal_support", "kwn_note_missed", "kwn_missed_alerted", "kwn_due_cooling_off", "kwn_due_optin", "kwn_claim", "kwn_finish", "kwn_late_receipts", "kwn_reword", "kwn_retry_keys", "kwn_not_ready", "kwn_accepted", "kwn_support_place", "kwn_due_confirmations", "kwn_waiting_confirmation", "kwn_confirmation_saved", "kwn_confirmation_downloaded", "kwn_due_payment_failed", "kwn_purchase_copy", "kwn_delivery_event",
  // Team 4 sync (supabase/migrations/kwsync_household.sql).
  "kwsync_create", "kwsync_state", "kwsync_recovery", "kwsync_recover", "kwsync_put", "kwsync_invite", "kwsync_cancel_invites",
  "kwsync_join", "kwsync_approve", "kwsync_decline", "kwsync_rotate", "kwsync_leave", "kwsync_set_recovery"];
const NAME = /^[a-z_][a-z0-9_]*$/;
const SESSION_SECONDS = 3600;

class Reply extends Error {
  constructor(status, body) { super(`reply ${status}`); this.status = status; this.body = body; }
}
const authError = (status, error_code, msg) => new Reply(status, { code: status, error_code, msg });
const notHandled = (what) => new Reply(501, {
  code: "LOCAL_STACK_NOT_HANDLED", message: `The local stand-in does not handle ${what}.`,
  hint: "scripts/local-stack/stand-in.mjs answers only what the app calls. Add the request there if the app now needs it.",
});

const base64url = (value) => Buffer.from(value).toString("base64url");
const sign = (text) => createHmac("sha256", KEYS.jwtSecret).update(text).digest("base64url");
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function readJson(request) {
  const chunks = []; let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Reply(413, { message: "Request too large" });
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new Reply(400, { message: "The request body is not JSON" }); }
}

/** PostgreSQL error to the status and shape the hosted data API gives. */
function databaseError(error) {
  const code = typeof error.code === "string" ? error.code : "XX000";
  const status = { "23503": 409, "23505": 409, "42501": 403, "42883": 404, "42P01": 404, P0001: 400 }[code]
    ?? (/^(P0|XX|25|40|53|57|58)/.test(code) ? 500 : 400);
  return new Reply(status, { code, message: error.message, details: error.detail ?? null, hint: error.hint ?? null });
}

export function createStandIn({ sql, asRole, appUrl, outboxDir, now, otpTtlSeconds, log }) {
  const callback = new URL("/auth/callback", appUrl);
  const links = new Map(); // token hash -> one outbox entry
  const outbox = [];
  const sessions = new Map(); // session id -> { user, provedAt, current, previous, rotatedAt }

  // ── Sign-in ────────────────────────────────────────────────────────────────
  function requireKey(request) {
    if (![KEYS.anon, KEYS.service].includes(request.headers.apikey)) throw authError(401, "no_authorization", "Invalid API key");
  }
  function userJson(row) {
    const at = (value) => (value ? new Date(value).toISOString() : null);
    return {
      id: row.id, aud: "authenticated", role: "authenticated", email: row.email, phone: "",
      email_confirmed_at: at(row.email_confirmed_at), confirmed_at: at(row.email_confirmed_at),
      last_sign_in_at: at(row.last_sign_in_at), created_at: at(row.created_at), updated_at: at(row.created_at),
      app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], is_anonymous: false,
    };
  }
  /** The signed-in user for a bearer token, or a refusal: bad signature, expired or signed out. */
  function claims(request) {
    const token = (request.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    const [head, body, signature, ...rest] = token.split(".");
    const expected = head && body ? Buffer.from(sign(`${head}.${body}`)) : null;
    if (!expected || !signature || rest.length || signature.length !== expected.length ||
        !timingSafeEqual(Buffer.from(signature), expected)) throw authError(403, "bad_jwt", "invalid JWT");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (payload.exp * 1000 <= now()) throw authError(403, "bad_jwt", "invalid JWT: token is expired");
    if (!sessions.has(payload.session_id)) throw authError(403, "session_not_found", "Session from session_id claim in JWT does not exist");
    return payload;
  }

  async function requestLink(request, url) {
    requireKey(request);
    const body = await readJson(request);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw authError(400, "validation_failed", "Unable to validate email address: invalid format");
    if (body.code_challenge) throw notHandled("the PKCE sign-in flow");
    let user = (await sql("select * from auth.users where email = $1", [email])).rows[0];
    if (!user) {
      if (body.create_user === false) throw authError(422, "otp_disabled", "Signups not allowed for otp");
      user = (await sql("insert into auth.users (email) values ($1) returning *", [email])).rows[0];
    }
    // Like the hosted service: a return address it does not recognise is replaced by the site address.
    const asked = url.searchParams.get("redirect_to");
    let redirectTo = appUrl;
    try {
      const target = new URL(asked ?? "");
      if (target.origin === callback.origin && target.pathname === callback.pathname) redirectTo = asked;
    } catch { /* keep the site address */ }
    if (redirectTo !== asked) log(`otp: return address ${asked ?? "(none)"} is not ${callback.href}; using the site address instead`);
    const entry = newLink(user, redirectTo);
    outbox.push(entry);
    const { to, subject, link, code, expiresAt } = entry;
    await writeFile(path.join(outboxDir, `${entry.sentAt.replace(/[:.]/g, "-")}-${entry.tokenHash.slice(0, 8)}.json`),
      `${JSON.stringify({ to, subject, link, code, sentAt: entry.sentAt, expiresAt }, null, 2)}\n`);
    log(`outbox: sign-in link for ${email}`);
    return { status: 200, body: {} };
  }

  /** One unused sign-in per person: a new link replaces any earlier one. */
  function newLink(user, redirectTo) {
    for (const [hash, entry] of links) if (entry.userId === user.id && !entry.used) links.delete(hash);
    const tokenHash = randomBytes(28).toString("hex");
    // Like the hosted service: the same email carries a six-digit code ({{ .Token }}) for the same one-use sign-in.
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const sentAt = now();
    const entry = {
      userId: user.id, tokenHash, code, to: user.email, subject: "Your sign-in link", used: false,
      // The link the hosted email template must build: {{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email
      link: `${redirectTo}&token_hash=${tokenHash}&type=email`,
      sentAt: new Date(sentAt).toISOString(), expiresAt: new Date(sentAt + otpTtlSeconds * 1000).toISOString(),
    };
    links.set(tokenHash, entry);
    return entry;
  }

  /** The server key can make a confirmed adult and a sign-in link without sending an email. */
  async function adminSignIn(action, request) {
    if (apiRole(request) !== "service_role") throw authError(403, "not_admin", "Not allowed");
    const body = await readJson(request);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (action === "users") {
      if (body.email_confirm !== true) throw notHandled("creating an unconfirmed user");
      const made = await sql("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning *", [email]);
      return { status: 200, body: userJson(made.rows[0]) };
    }
    if (body.type !== "magiclink") throw notHandled("this kind of generated link");
    const user = (await sql("select * from auth.users where email = $1", [email])).rows[0];
    if (!user) throw authError(404, "user_not_found", "User with this email not found");
    const { link, code, tokenHash } = newLink(user, appUrl);
    return { status: 200, body: { ...userJson(user), action_link: link, email_otp: code, hashed_token: tokenHash,
      redirect_to: appUrl, verification_type: "magiclink" } };
  }

  async function verifyLink(request) {
    requireKey(request);
    const body = await readJson(request);
    const byCode = typeof body.email === "string" && typeof body.token === "string";
    if (body.type !== "email" || (typeof body.token_hash !== "string" && !byCode)) {
      throw notHandled("this kind of verification (only token_hash, or email with token, with type email)");
    }
    const email = byCode ? body.email.trim().toLowerCase() : "";
    const entry = byCode
      ? [...links.values()].find((item) => item.to === email && item.code === body.token)
      : links.get(body.token_hash);
    if (!entry || entry.used || Date.parse(entry.expiresAt) <= now()) throw authError(403, "otp_expired", "Token has expired or is invalid");
    entry.used = true; // one use: the link and the code are the same sign-in
    const at = new Date(now()).toISOString();
    const user = (await sql(
      "update auth.users set email_confirmed_at = coalesce(email_confirmed_at, $2), last_sign_in_at = $2 where id = $1 returning *",
      [entry.userId, at])).rows[0];
    const sessionId = randomUUID();
    sessions.set(sessionId, { user: user.id, provedAt: Math.floor(now() / 1000) });
    return issue(sessionId, user);
  }

  /** A new hour for one session. Like the hosted service, `amr` keeps the time of the emailed code, not of the renewal. */
  function issue(sessionId, user, rotate = true) {
    const session = sessions.get(sessionId);
    const issued = Math.floor(now() / 1000);
    if (rotate) Object.assign(session, { previous: session.current, current: randomBytes(12).toString("base64url"), rotatedAt: now() });
    const unsigned = `${base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${base64url(JSON.stringify({
      iss: "local-stack", sub: user.id, aud: "authenticated", role: "authenticated", email: user.email,
      session_id: sessionId, is_anonymous: false, amr: [{ method: "otp", timestamp: session.provedAt }], iat: issued, exp: issued + SESSION_SECONDS,
    }))}`;
    return { status: 200, body: {
      access_token: `${unsigned}.${sign(unsigned)}`, token_type: "bearer", expires_in: SESSION_SECONDS,
      expires_at: issued + SESSION_SECONDS, refresh_token: session.current, user: userJson(user),
    } };
  }

  /** Renewal tokens work once. The last one may repeat for ten seconds; any other reuse ends the session. */
  async function renew(request, url) {
    requireKey(request);
    if (url.searchParams.get("grant_type") !== "refresh_token") throw notHandled("this kind of token request");
    const { refresh_token: token } = await readJson(request);
    const refuse = () => authError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
    const found = typeof token === "string" && token ? [...sessions].find(([, s]) => s.current === token || s.previous === token) : null;
    if (!found) throw refuse();
    const [id, session] = found;
    if (session.previous === token && now() - session.rotatedAt > 10_000) { sessions.delete(id); throw refuse(); }
    const user = (await sql("select * from auth.users where id = $1", [session.user])).rows[0];
    if (!user) { sessions.delete(id); throw refuse(); }
    return issue(id, user, session.current === token); // a repeat gets the live token back, not another new one
  }

  async function currentUser(request) {
    requireKey(request);
    const user = (await sql("select * from auth.users where id = $1", [claims(request).sub])).rows[0];
    if (!user) throw authError(403, "user_not_found", "User from sub claim in JWT does not exist");
    return { status: 200, body: userJson(user) };
  }

  function signOut(request, url) {
    requireKey(request);
    const { session_id: id, sub } = claims(request);
    if (url.searchParams.get("scope") === "local") sessions.delete(id);
    else for (const [key, session] of sessions) if (session.user === sub) sessions.delete(key);
    return { status: 204 };
  }

  // ── Data ───────────────────────────────────────────────────────────────────
  function apiRole(request) {
    const key = (request.headers.authorization ?? "").replace(/^Bearer\s+/i, "") || request.headers.apikey;
    if (key === KEYS.service) return "service_role";
    if (key === KEYS.anon) return "anon";
    throw new Reply(401, { message: "Invalid API key", hint: "Use the made-up local keys that start.mjs prints." });
  }
  function columnList(value, what) {
    if (!value || value === "*") return "*";
    const names = value.split(",");
    // The one related-row lookup the app makes: a subscription's own checkout price.
    const PRICE_OF_INTENT = "billing_intents!billing_subscriptions_intent_id_fkey(price_id)";
    const known = (name) => NAME.test(name) || name === PRICE_OF_INTENT;
    if (!names.every(known)) throw notHandled(`${what} "${value}"`);
    return names.map((name) => name === PRICE_OF_INTENT
      ? `(select json_build_object('price_id', i.price_id) from public.billing_intents i where i.id = billing_subscriptions.intent_id) as "billing_intents"`
      : `"${name}"`).join(", ");
  }
  function rowsReply(status, rows, request) {
    if (!(request.headers.accept ?? "").includes("application/vnd.pgrst.object+json")) return { status, body: rows };
    if (rows.length === 1) return { status, body: rows[0] };
    throw new Reply(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned",
      details: `The result contains ${rows.length} rows`, hint: null });
  }

  /** head: count only, as supabase-js asks for it: no rows, and the total in Content-Range. */
  async function readRows(table, request, url, head = false) {
    if (head && !(request.headers.prefer ?? "").includes("count=exact")) throw notHandled("this kind of count");
    const where = []; const values = []; let limit = "";
    for (const [key, value] of url.searchParams) {
      if (key === "select") continue;
      if (key === "limit" && /^[1-9]\d{0,3}$/.test(value)) { limit = ` limit ${value}`; continue; }
      if (!NAME.test(key)) throw notHandled(`the filter ${key}=${value}`);
      if (value === "is.null") { where.push(`"${key}" is null`); continue; }
      if (value === "not.is.null") { where.push(`"${key}" is not null`); continue; }
      if (value === "not.like.support:%") { where.push(`"${key}" not like 'support:%'`); continue; }
      if (/^gt\.\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value)) { values.push(value.slice(3)); where.push(`"${key}" > $${values.length}`); continue; }
      if (!value.startsWith("eq.")) throw notHandled(`the filter ${key}=${value}`);
      values.push(value.slice(3));
      where.push(`"${key}" = $${values.length}`);
    }
    if (head) {
      const { rows } = await asRole(apiRole(request), `select count(*)::int as total from public."${table}"${where.length ? ` where ${where.join(" and ")}` : ""}`, values);
      return { status: 200, headers: { "Content-Range": `*/${rows[0].total}` } };
    }
    const result = await asRole(apiRole(request),
      `select coalesce(json_agg(row_to_json(t)), '[]')::text as body from (select ${columnList(url.searchParams.get("select"), "select")}
         from public."${table}"${where.length ? ` where ${where.join(" and ")}` : ""}${limit}) t`, values);
    return rowsReply(200, JSON.parse(result.rows[0].body), request);
  }

  async function insertRow(table, request, url) {
    const role = apiRole(request);
    const sent = await readJson(request);
    // supabase-js names the columns in the address when it sends a list of rows.
    const rows = Array.isArray(sent) ? sent : [sent];
    const row = rows[0];
    const keys = row && typeof row === "object" && !Array.isArray(row) ? Object.keys(row) : [];
    if (!keys.length || rows.some((other) => Object.keys(other).join() !== keys.join()) ||
        [...url.searchParams.keys()].some((key) => key !== "select" && !(key === "columns" && Array.isArray(sent)))) throw notHandled("this kind of insert");
    const columns = columnList(keys.join(","), "columns");
    const result = await asRole(role,
      `with added as (insert into public."${table}" (${columns}) select ${columns} from json_populate_recordset(null::public."${table}", $1::json) returning *)
       select coalesce(json_agg(row_to_json(t)), '[]')::text as body from (select ${columnList(url.searchParams.get("select"), "select")} from added) t`,
      [JSON.stringify(rows)]);
    if (!(request.headers.prefer ?? "").includes("return=representation")) return { status: 201 };
    return rowsReply(201, JSON.parse(result.rows[0].body), request);
  }

  async function updateErasureJob(request, url) {
    const row = await readJson(request);
    const hash = url.searchParams.get("receipt_hash");
    const subject = url.searchParams.get("subject");
    // A verified recovery sign-in rebinds the pending job to its freshly issued receipt.
    if (Object.keys(row).join(",") === "receipt_hash" && /^[a-f0-9]{64}$/.test(row.receipt_hash ?? "")
      && /^eq\.[0-9a-f-]{36}$/.test(subject ?? "") && !hash) {
      const { rows } = await asRole(apiRole(request), "update kwe_erasure_jobs set receipt_hash=$1 where subject=$2 returning subject, receipt_hash", [row.receipt_hash, subject.slice(3)]);
      return url.searchParams.has("select") ? { status: 200, body: rows } : { status: 204 };
    }
    // Finished, with or without an email still owed for it, or that email has gone.
    const sets = { "subject": "subject=null", "subject,confirm": "subject=null, confirm=false", "confirm": "confirm=false" }[Object.keys(row).join(",")];
    if (!sets || (row.subject ?? null) !== null || (row.confirm ?? false) !== false || !/^eq\.[a-f0-9]{64}$/.test(hash ?? ""))
      throw notHandled("this erasure acknowledgement");
    await asRole(apiRole(request), `update kwe_erasure_jobs set ${sets} where receipt_hash=$1`, [hash.slice(3)]);
    return { status: 204 };
  }

  /** Finds the real function by its argument names, as the hosted data API does, then calls it. */
  async function callFunction(name, request) {
    const role = apiRole(request);
    const args = await readJson(request);
    const given = Object.keys(args).sort().join(",");
    const candidates = (await sql(
      `select (p.proargnames)[1:p.pronargs] as names, p.pronargdefaults as defaults, p.prorettype::regtype::text as returns, p.proretset as many,
         (select array_agg(format_type(a.type, null) order by a.position) from unnest(p.proargtypes::oid[]) with ordinality as a(type, position)) as types
       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [name])).rows;
    // Like PostgREST: arguments with defaults may be left out (only trailing ones have defaults).
    const fits = (candidate) => {
      const names = [...(candidate.names ?? [])]; const keys = Object.keys(args);
      const required = names.slice(0, names.length - (candidate.defaults ?? 0));
      return keys.every((key) => names.includes(key)) && required.every((name) => keys.includes(name));
    };
    const found = candidates.find((candidate) => [...(candidate.names ?? [])].sort().join(",") === given) ?? candidates.find(fits);
    const fn = found && { ...found, ...(() => {
      const keep = (found.names ?? []).map((arg, i) => [arg, found.types[i]]).filter(([arg]) => arg in args);
      return { names: keep.map(([arg]) => arg), types: keep.map(([, type]) => type) };
    })() };
    if (!fn) throw new Reply(404, { code: "PGRST202", message: `Could not find the function public.${name}(${given}) in the schema cache`, details: null, hint: null });
    const values = fn.names.map((arg, i) => args[arg] === null ? null : fn.types[i].startsWith("json") ? JSON.stringify(args[arg])
      : fn.types[i].endsWith("[]") && Array.isArray(args[arg]) ? args[arg].map(String) : String(args[arg]));
    const call = `public."${name}"(${fn.names.map((arg, i) => `"${arg}" := $${i + 1}::${fn.types[i]}`).join(", ")})`;
    if (fn.returns === "void") { await asRole(role, `select ${call}`, values); return { status: 204 }; }
    // Like PostgREST: return JSON, text, boolean, time and whole-number scalars directly. row_to_json requires a record.
    if (!fn.many && ["jsonb", "json", "text", "boolean", "integer", "bigint", "timestamp with time zone"].includes(fn.returns)) {
      const scalar = await asRole(role, `select to_json(${call})::text as body`, values);
      return { status: 200, body: JSON.parse(scalar.rows[0].body) };
    }
    // A single OUT column (kwn_record_ack returns TABLE(key text)) makes a bare
    // function alias a scalar. Project the row first so row_to_json keeps its column name.
    const result = await asRole(role, `select row_to_json(r)::text as body from (select * from ${call}) r`, values);
    // Like PostgREST: a set-returning function answers with an array (possibly empty).
    if (fn.many) return { status: 200, body: result.rows.map((row) => JSON.parse(row.body)) };
    return { status: 200, body: JSON.parse(result.rows[0].body) };
  }

  // Synthetic provider only: durable pending marker, then an idempotent confirmed database event.
  // No refund ledger or entitlement schema is introduced; kw005_apply_event stays authoritative.
  async function localBilling(action, request) {
    if (request.headers.apikey !== KEYS.service) throw new Reply(403, { message: "Service key required" });
    const body = await readJson(request);
    if (Object.keys(body).sort().join(",") !== "intentId,userId" ||
        ![body.intentId, body.userId].every(value => typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value))) {
      throw new Reply(400, { message: "Invalid purchase" });
    }
    const result = await asRole("service_role", `select i.* from billing_intents i join users u on u.id=i.user_id
      where i.id=$1 and i.user_id=$2 and i.auth_subject=u.auth_subject and u.email like '%@example.test'`, [body.intentId, body.userId]);
    const intent = result.rows[0];
    if (!intent || intent.session_id !== madeUpSessionId(intent.id) || intent.price_id !== "price_localstack" || intent.retired_at) {
      throw new Reply(404, { message: "Synthetic purchase not found" });
    }
    const pendingFile = path.join(outboxDir, `refund-${intent.id}.json`);
    let pending = null;
    try { pending = JSON.parse(await readFile(pendingFile, "utf8")); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    if (pending && (pending.intentId !== intent.id || pending.userId !== intent.user_id)) throw new Reply(409, { message: "Refund binding held" });
    if (action === "status") return { status: 200, body: { status: intent.refunded ? "confirmed" : pending ? "pending" : "none" } };
    if (action === "refund" || action === "refund-confirm") {
      if (intent.refunded) return { status: 200, body: { status: "confirmed" } };
      // The account's rule (lib/billing/subscription.ts commercialRefundEnds): to the end of the 14th UK day after
      // the payment day, or of the next working day.
      const paid = new Date(intent.paid_at).valueOf();
      if (!intent.paid_at || !Number.isFinite(paid) || paid > now() || (!pending && now() >= refundDayEnds(new Date(paid)).getTime())) {
        throw new Reply(409, { message: "Outside refund window" });
      }
      if (action === "refund-confirm" && !pending) throw new Reply(409, { message: "No pending refund" });
      if (action === "refund") {
        try { await writeFile(pendingFile, JSON.stringify({ intentId: intent.id, userId: intent.user_id, requestedAt: new Date(now()).toISOString() }), { flag: "wx", mode: 0o600 }); }
        catch (error) { if (error.code !== "EEXIST") throw error; }
        return { status: 200, body: { status: "pending" } };
      }
    }
    const event = madeUpEvent(action === "refund-confirm" ? "refunded" : "paid", intent);
    await asRole("service_role", "select kw005_apply_event($1::jsonb,$2::text)", [JSON.stringify(event), eventDigest(event)]);
    return { status: 200, body: { status: action === "refund-confirm" ? "confirmed" : "paid" } };
  }

  // ── Outbox ─────────────────────────────────────────────────────────────────
  function showOutbox(url) {
    const state = (entry) => entry.used ? "used" : links.get(entry.tokenHash) !== entry ? "replaced by a newer link"
      : Date.parse(entry.expiresAt) <= now() ? "expired" : "ready";
    const list = [...outbox].reverse().map((entry) => ({ to: entry.to, subject: entry.subject, link: entry.link, code: entry.code,
      sentAt: entry.sentAt, expiresAt: entry.expiresAt, state: state(entry) }));
    if (url.searchParams.get("format") === "json") return { status: 200, body: list };
    const items = list.map((mail) => `<li><p><strong>${escapeHtml(mail.to)}</strong> · ${escapeHtml(mail.subject)} · ${escapeHtml(mail.sentAt)} · ${escapeHtml(mail.state)}</p>
      <p><a href="${escapeHtml(mail.link)}">${escapeHtml(mail.link)}</a></p><p>Code: <strong>${escapeHtml(mail.code)}</strong></p></li>`).join("\n");
    return { status: 200, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Local outbox</title><style>body{font:16px/1.5 system-ui;margin:24px;max-width:720px}a{overflow-wrap:anywhere}li{margin-bottom:20px}</style></head>
<body><h1>Local outbox</h1><p>Sign-in links the app asked for since the stack started, newest first. Nothing here was sent as real email.
Open a link in the same browser that asked for it, or type its code there.</p><ul>${items || "<li>No sign-in links yet.</li>"}</ul></body></html>` };
  }

  async function route(request, url) {
    const { method } = request; const pathname = url.pathname;
    if (method === "GET" && pathname === "/outbox") return showOutbox(url);
    if (method === "GET" && pathname === "/favicon.ico") return { status: 204 }; // a browser on the outbox page asks for it
    if (method === "POST" && pathname === "/auth/v1/otp") return requestLink(request, url);
    if (method === "POST" && pathname === "/auth/v1/verify") return verifyLink(request);
    if (method === "GET" && pathname === "/auth/v1/user") return currentUser(request);
    if (method === "POST" && pathname === "/auth/v1/logout") return signOut(request, url);
    if (method === "POST" && pathname === "/auth/v1/token") return renew(request, url);
    const admin = pathname.match(/^\/auth\/v1\/admin\/(generate_link|users)$/);
    if (method === "POST" && admin) return adminSignIn(admin[1], request);
    const synthetic = pathname.match(/^\/local-billing\/(status|pay|refund|refund-confirm)$/);
    if (method === "POST" && synthetic) return localBilling(synthetic[1], request);
    if (method === "DELETE" && /^\/auth\/v1\/admin\/users\/[a-f0-9-]{36}$/.test(pathname)) {
      if (apiRole(request) !== "service_role") throw authError(403, "not_admin", "Not allowed");
      const deleted = await sql("delete from auth.users where id=$1 returning id", [pathname.split("/").at(-1)]);
      if (!deleted.rows.length) throw authError(404, "user_not_found", "User not found");
      return { status: 200, body: {} };
    }
    if (method === "PATCH" && pathname === "/rest/v1/kwe_erasure_jobs") return updateErasureJob(request, url);
    const rpc = pathname.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
    if (method === "POST" && rpc && FUNCTIONS.includes(rpc[1])) return callFunction(rpc[1], request);
    const table = pathname.match(/^\/rest\/v1\/([a-z0-9_]+)$/);
    if (table && READ_TABLES.includes(table[1]) && (method === "GET" || method === "HEAD")) return readRows(table[1], request, url, method === "HEAD");
    if (table && TABLES.includes(table[1]) && method === "POST") return insertRow(table[1], request, url);
    throw notHandled(`${method} ${pathname}`);
  }

  return async function handle(request, response) {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    let reply;
    try { reply = await route(request, url); }
    catch (error) {
      reply = error instanceof Reply ? error : error?.severity && typeof error.code === "string" ? databaseError(error)
        : new Reply(500, { message: `The local stand-in failed: ${error?.message ?? error}` });
      if (reply.status === 501 || reply.status === 500) log(`${reply.status} ${request.method} ${url.pathname}: ${reply.body.message}`);
    }
    const headers = { "Cache-Control": "no-store", ...reply.headers };
    if (reply.html) response.writeHead(reply.status, { ...headers, "Content-Type": "text/html; charset=utf-8" }).end(reply.html);
    else if (reply.body === undefined) response.writeHead(reply.status, headers).end();
    else response.writeHead(reply.status, { ...headers, "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(reply.body));
  };
}
