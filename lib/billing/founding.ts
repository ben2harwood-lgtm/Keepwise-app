import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

/** Founding Families: a free, invited 12-month Family window. It is never a purchase (supabase/migrations/kw_founding_families.sql). */
export const FOUNDING_MONTHS = 12;
export const FOUNDING_CODE_VALID_DAYS = 60;

/** Off unless Ben sets FOUNDING_FAMILIES=1 once he is ready to invite people. */
export function foundingOpen(env: Record<string, string | undefined> = process.env): boolean {
  return env.FOUNDING_FAMILIES === "1";
}

export function newFoundingCode(): string {
  return randomBytes(16).toString("hex");
}

/** The shape people type: 32 hex characters, with or without dashes or spaces, in any case. */
export function readFoundingCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.replace(/[ -]/g, "").toLowerCase();
  return /^[a-f0-9]{32}$/.test(code) ? code : null;
}

export const foundingDigest = (code: string) => createHash("sha256").update(code).digest("hex");

export const showFoundingCode = (code: string) => code.match(/.{4}/g)!.join("-");

/** The adult's own active grant end date, or null. Never reads purchase, subscription or payment tables. */
export async function foundingEnds(db: SupabaseClient, adult: string, now = new Date()): Promise<string | null> {
  const { data, error } = await db.from("kw_founding_grants").select("ends_at").eq("recipient_id", adult).is("revoked_at", null)
    .gt("ends_at", now.toISOString()).maybeSingle();
  if (error) throw new Error("founding_unavailable");
  return data?.ends_at ?? null;
}

/** Display only. A redeemed grant stays on record after it leaves the access window. */
export async function foundingEndedAt(db: SupabaseClient, adult: string): Promise<string | null> {
  const { data, error } = await db.from("kw_founding_grants").select("ends_at,revoked_at").eq("recipient_id", adult).maybeSingle();
  if (error || !data) return null;
  const end = data.revoked_at && Date.parse(data.revoked_at) < Date.parse(data.ends_at) ? data.revoked_at : data.ends_at;
  return Date.parse(end) <= Date.now() ? end : null;
}

/** Plain-language terms shown beside the code box. Free, invited, ends by itself, never a charge. */
export const FOUNDING_TERMS = [
  "Free Family membership for 12 months, starting the moment you use your code. No card, no payment, nothing to cancel.",
  "It ends by itself after 12 months and never turns into a charge. Buying afterwards is your choice, and we’ll tell you before it ends.",
  "We’d love honest feedback: three short check-ins at about 2, 6 and 12 weeks. You don’t have to say anything nice.",
  "Quotes are optional. We only use your words with your OK, we’ll say you had a free membership, and you can take it back.",
  "No one is paid and nobody has to promote anything. You can stop at any time by emailing hello@keepwise.uk.",
] as const;
