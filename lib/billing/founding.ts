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
