import { createHash } from "node:crypto";
import type { AdultSession } from "../auth/session";
import { accessOpen, membershipAccessDays, membershipEndsAt } from "../membership";

// Internal draft only. No route or environment setting turns this on.
const PARTNER_CODES_ENABLED = false;

type Partner = { id: string; active: boolean };
export interface PartnerCode {
  partner_id: string;
  code_hash: string | null;
  issued_at: string;
  expires_at: string;
  access_days: number;
  revoked_at: string | null;
  redeemed_at: string | null;
  recipient_id: string | null;
}

interface Redemption {
  partner: Partner;
  code: PartnerCode;
  session: AdultSession;
  input: string;
  now: number;
}

/** Pure transition on a trusted snapshot. Never use this result as proof of a committed grant. */
export function redeemPartnerCode(request: Redemption, enabled = PARTNER_CODES_ENABLED) {
  const { partner, code, session, input, now } = request;
  if (enabled !== true || partner.active !== true || !partner.id || code.partner_id !== partner.id) return null;
  if (session.status !== "authenticated" || !session.user.id || !(session.expiresAt * 1000 > now)) return null;
  if (code.revoked_at !== null || code.redeemed_at !== null || code.recipient_id !== null ||
      !(Date.parse(code.issued_at) <= now) || !code.expires_at || !accessOpen(code.expires_at, now)) return null;

  // Same format as the gift handler. Only the digest is held until use.
  const secret = input.replace(/[ -]/g, "").toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(secret) || createHash("sha256").update(secret).digest("hex") !== code.code_hash) return null;

  const days = membershipAccessDays(String(code.access_days));
  if (days === null) return null;
  const start = new Date(now).toISOString();
  const end = membershipEndsAt([start], days);
  if (!end) return null;
  return {
    code: { ...code, code_hash: null, recipient_id: session.user.id, redeemed_at: start },
    window: { access_starts: start, access_ends: end },
  };
}

type ReportRow = Pick<PartnerCode, "partner_id" | "redeemed_at" | "recipient_id">;

/** Server input must be the complete set of issued codes, one row per code. */
export function partnerReport(partner: Partner, codes: readonly ReportRow[], enabled = PARTNER_CODES_ENABLED) {
  if (enabled !== true || partner.active !== true || !partner.id) return null;
  const minimum = 10;
  const adults = new Set<string>();
  let issued = 0;
  let redeemed = 0;
  for (const code of codes) {
    if (code.partner_id !== partner.id) continue;
    issued++;
    if (code.redeemed_at !== null) {
      redeemed++;
      if (code.recipient_id) adults.add(code.recipient_id);
    }
  }
  // The partner knows how many codes were issued. Subtraction must not reveal a small group.
  return {
    issued: issued >= minimum ? issued : null,
    redeemed: adults.size >= minimum && issued - redeemed >= minimum ? redeemed : null,
  };
}
