import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

/** Founding Families: a free, invited 12-month Family window. It is never a purchase (supabase/migrations/kw_founding_families.sql). */
export const FOUNDING_MONTHS = 12;
export const FOUNDING_CODE_VALID_DAYS = 60;

/** Codes work only while Ben has FOUNDING_FAMILIES=1. Set it to "closed", never blank, once invitations stop. */
export function foundingOpen(env: Record<string, string | undefined> = process.env): boolean {
  return env.FOUNDING_FAMILIES === "1";
}

/** The privacy notice keeps covering the free years, and the records behind them, after invitations stop. */
export function foundingDisclosed(env: Record<string, string | undefined> = process.env): boolean {
  return foundingOpen(env) || env.FOUNDING_FAMILIES === "closed";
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

/** Both windows set viaGift. Only a later gift can extend the selected window beyond an active grant. */
export function giftCoversAccess(accessEnd: string, foundingEnd: string | null): boolean {
  return !foundingEnd || Date.parse(accessEnd) > Date.parse(foundingEnd);
}

/** Plain-language terms shown beside the code box. Free, invited, ends by itself, never a charge. */
export const foundingTerms = (sharing: boolean) => [
  "Free Family membership for 12 months, starting the moment you use your code. No card and no payment.",
  "Your invitation works once and expires 60 days after we make it. When you use it, we record when it was issued and used, and your free year’s start and end dates.",
  sharing ? "It covers your household: adults you link to your KeepWise household get the same free year while they stay linked."
    : "It covers the adult who uses the code. Household sharing isn’t open yet, so other adults can’t use the library on your free year.",
  "Your free year ends automatically. You will never be charged. To end your free membership early, email hello@keepwise.uk. You can stop feedback emails separately.",
  "We will send a separate service message before your free year ends. It will not renew or charge you.",
  "We would like to ask for feedback about 2, 6 and 12 weeks after you join. You can decline these messages or stop them at any time without losing your free year. You never have to reply.",
  "We will ask separately before publishing your words. We will show you the quote, where it will appear and how long we want to use it. We will say that you had a free membership. You can withdraw permission at any time. We will remove the quote from places we control and stop using it. We cannot recall copies other people have already made.",
  "No one is paid and nobody has to promote anything.",
];
