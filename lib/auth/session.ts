/** Server-only auth integration. No shared mutable auth client or session cache. */
import { syncLive } from "../sync/switch";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { unstable_noStore as noStore } from "next/cache";
import { getDb } from "../db";
import { fetchWithoutRedirects } from "../no-redirect-fetch";
import { supabaseUrl } from "../supabase-url";
import type { AccessUser } from "../access";
import type { AdultIdentity } from "../household/contracts";
import { appOrigin, isTemporarySessionFailure, tokenExpiry } from "./policy";
import { reviewerSignInOver } from "./reviewer";
import { KEEP_SECONDS, provedAt, signInHere } from "./renewal";
import { accessOpen, membershipAccessDays, membershipEndsAt } from "../membership";

export interface VerifiedIdentity { id: string; email: string }
export interface PurchaseAccessRow { user_id: string; tier: string; status: string; updates_until: string | null; purchased_at?: string | null }
/** KW-A8D: a renewal payment (billing_intents, tier stay-current). Read only while MEMBERSHIP_ACCESS_DAYS is set. */
export interface RenewalAccessRow { user_id: string; paid_at: string | null; refunded: boolean }
export interface SubscriptionAccessRow { user_id: string; status: string; current_period_end: string | null }
interface MembershipWindow {
  access_starts: string; access_ends: string; via_gift?: boolean; subscription_ends?: string | null; via_apple?: boolean;
}
export type AdultSession =
  | { status: "authenticated"; user: AccessUser; expiresAt: number;
    /**
     * When the adult last used an emailed link or code. Renewal does not change it, unlike the token's issue time.
     * Missing when the provider did not say: deleting, paying and gift codes then ask for a new code.
     */
    signedInAt?: number }
  | { status: "absent" | "expired" | "invalid" | "unlinked" | "unavailable"; user: null };
export interface SessionIo {
  verify(token: string): Promise<VerifiedIdentity | null>;
  findAdult(subject: string): Promise<AdultIdentity | null>;
  accessRows(userId: string): Promise<{ purchases: PurchaseAccessRow[]; subscriptions: SubscriptionAccessRow[]; renewals?: RenewalAccessRow[];
    /** The adult's subscription or redeemed gift window (kws_access_window). */
    membership?: MembershipWindow | null;
    /** The whole-household window (kws_household_window): another adult's membership, shared through an approved sync household. */
    household?: { access_starts: string; access_ends: string } | null }>;
}
export interface IdentityStore {
  find(subject: string): Promise<AdultIdentity | null>;
  insert(identity: VerifiedIdentity): Promise<AdultIdentity | null>;
}

function authConfig(): { url: string; key: string } | null {
  const url = supabaseUrl();
  const key = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !process.env.SUPABASE_SERVICE_ROLE_KEY || !appOrigin()) return null;
  return { url, key };
}
export function authConfigured(): boolean { return authConfig() !== null; }

/** Fresh anon-key client: verification must not mutate the cached service DB. */
export function getAuthClient(): SupabaseClient | null {
  const config = authConfig();
  return config ? createAuthClient(config.url, config.key) : null;
}

const AUTH_REQUEST_TIMEOUT_MS = 8000;

/** `answered` hears the status of each answer, for a caller that needs more than "no error". */
function createAuthClient(url: string, key: string, signal?: AbortSignal, answered?: (status: number) => void): SupabaseClient {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      const deadline = signal ?? AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS);
      const requestSignal = init?.signal ? AbortSignal.any([deadline, init.signal]) : deadline;
      const response = await fetchWithoutRedirects(input, { ...init, cache: "no-store", signal: requestSignal });
      answered?.(response.status);
      if (response.status !== 408 && response.status !== 429 && response.status < 500) return response;
      // The library turns any answer that names session_not_found into "no session" and drops its status, so a timeout,
      // a limit or a fault would read as signed out (R69 J01-2). Keep the status and leave the body out.
      await response.body?.cancel().catch(() => undefined);
      return new Response(JSON.stringify({ msg: `auth_unavailable: ${response.status}` }),
        { status: response.status, headers: { "content-type": "application/json" } });
    } },
  });
}

export async function verifyProviderIdentity(client: SupabaseClient, token: string): Promise<VerifiedIdentity | null> {
  const { data, error } = await client.auth.getUser(token);
  if (error) {
    // Only the service's own refusal of this token makes it invalid (lib/auth/policy.ts); anything else is an outage.
    if (!isTemporarySessionFailure(error)) return null;
    throw new Error("auth_unavailable");
  }
  const user = data.user;
  // The service names the user and the email field in every real answer, even when the email is blank. One without them
  // says nothing about this adult, so it is an outage and never signs them out (Astra Q11 J01-4).
  // The same goes for the anonymous mark, which every real answer has, and for a time or a phone number that isn't one
  // (roll-44 Q02 J01-4). The times are left out when nothing is confirmed. The phone never is: it is blank when there is
  // none, and without it a phone check could pass for an email one (roll-80 Q06 J01-1).
  const confirmed: unknown = user?.email_confirmed_at ?? null; const phoneConfirmed: unknown = user?.phone_confirmed_at ?? "";
  if (typeof user?.id !== "string" || !user.id || typeof user.email !== "string" || typeof user.is_anonymous !== "boolean" ||
      typeof user.phone !== "string" || typeof phoneConfirmed !== "string" || (confirmed !== null && (typeof confirmed !== "string" || (confirmed !== "" && !Number.isFinite(Date.parse(confirmed)))))) {
    throw new Error("auth_unavailable");
  }
  if (!user.email || !confirmed || user.is_anonymous) return null;
  // KeepWise signs in by email only and never stores a phone number. A code sent to a phone looks the same in the token
  // as an emailed one ("otp"), so an account that has a phone could pass for a fresh email check (Astra Q11 J01-5).
  if (user.phone || phoneConfirmed) return null;
  return { id: user.id, email: user.email };
}

/** Never claim a legacy app row by matching email, including on insert conflict. */
export async function ensureAdultIdentity(identity: VerifiedIdentity, store: IdentityStore): Promise<AdultIdentity | null> {
  const existing = await store.find(identity.id);
  if (existing) return existing.auth_subject === identity.id ? existing : null;
  const created = await store.insert(identity);
  if (created) return created.auth_subject === identity.id ? created : null;
  // Handles only a concurrent creation of THIS subject, not an email collision.
  const concurrent = await store.find(identity.id);
  return concurrent?.auth_subject === identity.id ? concurrent : null;
}

export function identityStore(db: SupabaseClient): IdentityStore {
  return {
    async find(subject) {
      const result = await db.from("users").select("id,auth_subject,email,is_admin").eq("auth_subject", subject).maybeSingle();
      if (result.error) throw new Error("identity_unavailable");
      return result.data as AdultIdentity | null;
    },
    async insert(identity) {
      const result = await db.from("users").insert({
        auth_subject: identity.id, email: identity.email, is_admin: false, marketing_consent: false,
      }).select("id,auth_subject,email,is_admin").single();
      if (result.error) {
        if (result.error.code === "23505") return null;
        throw new Error("identity_unavailable");
      }
      return result.data as AdultIdentity;
    },
  };
}

function currentDay(value: string | null, today: string): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value && value >= today;
}

/** Testable boundary used by actual request reads, with no cookie/JWT authority. */
export async function resolveAdultSession(token: string | null | undefined, io: SessionIo, now = Date.now()): Promise<AdultSession> {
  if (!token) return { status: "absent", user: null };
  const tokenEnds = tokenExpiry(token);
  if (tokenEnds === null) return { status: "invalid", user: null };
  // A token renewed near the end can outlast the 30 days, so the limit is applied here as well as to the cookie.
  const proved = provedAt(token);
  const expiry = proved === null ? tokenEnds : Math.min(tokenEnds, proved + KEEP_SECONDS);
  if (expiry * 1000 <= now) return { status: "expired", user: null };
  try {
    const verified = await io.verify(token);
    if (!verified || reviewerSignInOver(verified.email)) return { status: "invalid", user: null };
    // Never the issue time: a renewed token has a new one, and it proves nothing about the email address (R69 J01-5).
    const timing = proved ? { signedInAt: proved } : {};
    const adult = await io.findAdult(verified.id);
    if (!adult) return { status: "unlinked", user: null };
    if (adult.auth_subject !== verified.id) return { status: "invalid", user: null };
    const rows = await io.accessRows(adult.id);
    const purchases = rows.purchases.filter((p) => p.user_id === adult.id && p.tier === "system" && p.status === "paid");
    const hasPaidPurchase = purchases.length > 0;
    const today = new Date(now).toISOString().slice(0, 10);
    // KW-A8D: with MEMBERSHIP_ACCESS_DAYS unset there is no end and nothing below changes.
    const days = membershipAccessDays();
    const accessEndsAt = hasPaidPurchase && days !== null ? membershipEndsAt([
      ...purchases.map((p) => p.purchased_at),
      ...(rows.renewals ?? []).filter((r) => r.user_id === adult.id && !r.refunded && r.paid_at).map((r) => r.paid_at),
    ], days) : null;
    const isCurrent = hasPaidPurchase && accessOpen(accessEndsAt, now) && (purchases.some((p) => currentDay(p.updates_until, today)) ||
      rows.subscriptions.some((s) => s.user_id === adult.id && s.status === "active" &&
        s.current_period_end !== null && Date.parse(s.current_period_end) > now));
    // KW-S2: an auto-renewing membership carries its own window: open from access_starts (the payment time) to the latest unrefunded paid period, closed on refund or end. It takes precedence.
    const valid = (w: { access_starts: string; access_ends: string } | null | undefined) =>
      !!w && Number.isFinite(Date.parse(w.access_starts)) && Number.isFinite(Date.parse(w.access_ends));
    const isOpen = (w: { access_starts: string; access_ends: string }) => Date.parse(w.access_starts) <= now && Date.parse(w.access_ends) > now;
    const own = valid(rows.membership) ? rows.membership! : null;
    const household = valid(rows.household) ? rows.household! : null;
    // A one-off purchase of their own that is still open (no own window): it keeps its own rules below.
    const ownPurchaseOpen = !own && hasPaidPurchase && accessOpen(accessEndsAt, now);
    // The membership covers the whole household. An open own window always wins; otherwise an OPEN household window
    // (another adult's membership, shared through an approved sync household) is used; otherwise the adult's own
    // window, even an ended one, so they see their own standing; a household window that has not opened or has
    // ended is shown only to an adult with nothing of their own.
    let window: { access_starts: string; access_ends: string } | null = null; let shared = false;
    if (own && isOpen(own)) window = own;
    else if (household && isOpen(household) && !ownPurchaseOpen) { window = household; shared = true; }
    else if (own) window = own;
    else if (household && !hasPaidPurchase) { window = household; shared = true; }
    if (window) {
      // Gift and household cover grant access but never count as the adult's own payment.
      const viaGift = !shared && own?.via_gift === true;
      const subscriptionEnd = own?.via_gift ? own.subscription_ends : own?.access_ends;
      const paid = hasPaidPurchase || Boolean(subscriptionEnd);
      return { status: "authenticated", ...timing, expiresAt: expiry, user: {
        id: adult.id, email: verified.email, isAdmin: adult.is_admin === true,
        hasPaidPurchase: paid, isCurrent: isOpen(window),
        ...(subscriptionEnd ? { hasSubscriptionWindow: true } : {}),
        accessStartsAt: new Date(window.access_starts).toISOString(), accessEndsAt: new Date(window.access_ends).toISOString(),
        ...(viaGift ? { viaGift: true } : {}),
        ...(own?.via_apple === true ? { viaApple: true } : {}),
        ...(shared ? { viaHousehold: true } : {}),
        ...(paid && (shared || viaGift) ? { ownAccessEndsAt: subscriptionEnd ? new Date(subscriptionEnd).toISOString() : accessEndsAt } : {}),
      } };
    }
    return { status: "authenticated", ...timing, expiresAt: expiry, user: {
      id: adult.id, email: verified.email, isAdmin: adult.is_admin === true, hasPaidPurchase, isCurrent,
      ...(days !== null ? { accessEndsAt } : {}),
    } };
  } catch { return { status: "unavailable", user: null }; }
}

export async function getAdultSession(): Promise<AdultSession> {
  if (!authConfigured()) return { status: "unavailable", user: null };
  try {
    noStore();
    // A renewal that crossed a sign-out can put a working session back, so it is refused here for every page and route.
    const token = signInHere(await cookies())?.session;
    const client = getAuthClient();
    const db = getDb();
    if (!client || !db) return { status: "unavailable", user: null };
    const store = identityStore(db);
    return await resolveAdultSession(token, {
      verify: (jwt) => verifyProviderIdentity(client, jwt),
      findAdult: store.find,
      async accessRows(userId) {
        const ends = membershipAccessDays() !== null;
        const [purchases, subscriptions, renewals, membership, household] = await Promise.all([
          db.from("purchases").select(ends ? "user_id,tier,status,updates_until,purchased_at" : "user_id,tier,status,updates_until").eq("user_id", userId).eq("tier", "system").eq("status", "paid"),
          db.from("subscriptions").select("user_id,status,current_period_end").eq("user_id", userId),
          ends ? db.from("billing_intents").select("user_id,paid_at,refunded").eq("user_id", userId).eq("tier", "stay-current") : null,
          db.rpc("kws_access_window", { adult: userId }),
          // Household access only while sharing is live (lib/sync/switch.ts): paused or off, nothing is inherited.
          syncLive() ? db.rpc("kws_household_window", { adult: userId }) : Promise.resolve({ data: [], error: null }),
        ]);
        if (purchases.error || subscriptions.error || renewals?.error || membership.error) throw new Error("access_unavailable");
        const windowRows = (membership.data ?? []) as MembershipWindow[];
        // Sync is a separate migration: only a missing household function means "no household window". Any other
        // failure makes the session unavailable rather than quietly locking a household member out.
        const missing = household.error && ["PGRST202", "42883"].includes(String(household.error.code ?? ""));
        if (household.error && !missing) throw new Error("access_unavailable");
        const householdRows = missing ? [] : (household.data ?? []) as { access_starts: string; access_ends: string }[];
        return { purchases: (purchases.data ?? []) as unknown as PurchaseAccessRow[], subscriptions: subscriptions.data ?? [],
          ...(renewals ? { renewals: (renewals.data ?? []) as RenewalAccessRow[] } : {}), membership: windowRows[0] ?? null,
          household: householdRows[0] ?? null };
      },
    });
  } catch { return { status: "unavailable", user: null }; }
}

/** The adult this very token signs in, or null when it signs in nobody. Throws when that can't be checked. */
export async function tokenAdult(token: string): Promise<string | null> {
  const client = getAuthClient();
  const db = getDb();
  if (!client || !db) throw new Error("auth_unavailable");
  const identity = await verifyProviderIdentity(client, token);
  return identity ? (await identityStore(db).find(identity.id))?.id ?? null : null;
}

/**
 * Ends the sign-in at the provider: this browser's, or every one the adult has. Signing out here only clears this
 * browser too, so its caller may ignore a failure. "Sign out everywhere" must not.
 */
export async function revokeProviderSession(token: string | undefined, scope: "local" | "global" = "local"): Promise<boolean> {
  const url = supabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !url || !key) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), scope === "global" ? 5000 : 1500);
  // The service answers a sign-out with 204 and nothing else (supabase/auth openapi.yaml). The library takes any 2xx, so
  // a page from something in between would read as signed out everywhere (Astra Q11 J01-2).
  let status = 0;
  try {
    const { error } = await createAuthClient(url, key, controller.signal, (s) => { status = s; }).auth.admin.signOut(token, scope);
    return !error && status === 204;
  }
  catch { return false; }
  finally { clearTimeout(timeout); }
}
