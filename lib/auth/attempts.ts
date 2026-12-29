import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clientIp } from "../edge-guard";

/**
 * One count in the database, for the whole site, of sign-in codes tried and sign-in emails asked for (kwl_r113_signin.sql,
 * roll-113 G02 J01-2 and G12 J01-2). It knows an address and a visitor only by a keyed hash, and never says or depends on
 * whether an address has an account. Reviewer accounts keep their own lock (lib/auth/reviewer.ts).
 */

/** Sign-in emails the whole site sends in a day. Far above normal use: it stops a flood from using up the sender's allowance. */
export const SIGN_IN_EMAILS_A_DAY = 1000;

/** One visitor. A home gets a whole /64 of IPv6 addresses, so those count as one. This machine itself is nobody. */
export function visitorOf(ip: string | null): string | null {
  const address = ip?.toLowerCase().replace(/^::ffff:(?=\d+\.)/, "") ?? "";
  if (!address || address === "::1" || address.startsWith("127.")) return null;
  if (!address.includes(":")) return address;
  const [head, tail] = address.split("::");
  const first = head ? head.split(":") : [];
  const last = tail ? tail.split(":") : [];
  const all = tail === undefined ? first : [...first, ...Array(Math.max(0, 8 - first.length - last.length)).fill("0"), ...last];
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

/** The database key is always set wherever there is a database. A new one only starts the counts again. */
function hashes(headers: Headers, email: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("sign_in_count_unavailable");
  const hash = (kind: string, value: string) => createHmac("sha256", key).update(`keepwise:sign-in-count:v1:${kind}:${value}`).digest("hex");
  const visitor = visitorOf(clientIp(headers));
  return { p_address: hash("address", email.trim().toLowerCase()), p_visitor: visitor && hash("visitor", visitor) };
}

/** Counts this code before it is checked. Only true lets it be checked. Throws when it can't be counted. */
export async function mayTryCode(db: SupabaseClient, headers: Headers, email: string): Promise<boolean> {
  const { data, error } = await db.rpc("kwl_signin_reserve", { p_kind: "code", ...hashes(headers, email), p_day_total: null });
  if (error || (data !== "go" && data !== "stop")) throw new Error("sign_in_count_unavailable");
  return data === "go";
}

/** Counts this email before it is asked for. "wait": one has just gone to this address. Throws when it can't be counted. */
export async function maySendEmail(db: SupabaseClient, headers: Headers, email: string): Promise<"go" | "wait" | "stop"> {
  const { data, error } = await db.rpc("kwl_signin_reserve", { p_kind: "email", ...hashes(headers, email), p_day_total: SIGN_IN_EMAILS_A_DAY });
  if (error || !["go", "wait", "stop"].includes(data)) throw new Error("sign_in_count_unavailable");
  if (data === "stop") console.error("sign_in_email_limit_reached");
  return data;
}

/** The code was right, or the sender refused the email. A count that can't be given back runs out by itself. */
export async function giveBack(db: SupabaseClient, headers: Headers, email: string, kind: "code" | "email"): Promise<void> {
  try {
    const { error } = await db.rpc("kwl_signin_give_back", { p_kind: kind, ...hashes(headers, email) });
    if (error) console.error("sign_in_count_not_given_back");
  } catch { console.error("sign_in_count_not_given_back"); }
}
