import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { AdultSession } from "../../lib/auth/session";
import { partnerReport, redeemPartnerCode, type PartnerCode } from "../../lib/partners/codes";

const now = Date.parse("2027-01-02T12:00:00Z");
const adult: AdultSession = {
  status: "authenticated", expiresAt: now / 1000 + 60,
  user: { id: "adult", email: "adult@example.test", isAdmin: false, hasPaidPurchase: false, isCurrent: false },
};
const partner = { id: "one", active: true };
const raw = "0123456789abcdef".repeat(2);
const code: PartnerCode = {
  partner_id: partner.id, code_hash: createHash("sha256").update(raw).digest("hex"),
  issued_at: "2027-01-01T12:00:00Z", expires_at: "2027-01-03T12:00:00Z", access_days: 2,
  revoked_at: null, redeemed_at: null, recipient_id: null,
};
const request = { partner, code, session: adult, input: raw, now };

describe("partner code redemption", () => {
  it("keeps both operations off by default and requires an active partner even when enabled", () => {
    expect(redeemPartnerCode(request)).toBeNull();
    expect(partnerReport(partner, [])).toBeNull();
    const inactive = { ...partner, active: false };
    expect(redeemPartnerCode({ ...request, partner: inactive }, true)).toBeNull();
    expect(partnerReport(inactive, [], true)).toBeNull();
  });

  it("consumes a gift-format code once and proposes only a finite membership window", () => {
    const formatted = raw.toUpperCase().match(/.{4}/g)!.join("- ");
    const result = redeemPartnerCode({ ...request, input: formatted }, true);
    expect(result).toStrictEqual({
      code: { ...code, code_hash: null, recipient_id: adult.user.id, redeemed_at: "2027-01-02T12:00:00.000Z" },
      window: { access_starts: "2027-01-02T12:00:00.000Z", access_ends: "2027-01-04T12:00:00.000Z" },
    });
    expect(code.redeemed_at).toBeNull();
    expect(redeemPartnerCode({ ...request, code: result!.code }, true)).toBeNull();
  });

  it("requires a current adult session and the right partner and secret", () => {
    expect(redeemPartnerCode({ ...request, session: { status: "absent", user: null } }, true)).toBeNull();
    expect(redeemPartnerCode({ ...request, session: { ...adult, expiresAt: now / 1000 } }, true)).toBeNull();
    expect(redeemPartnerCode({ ...request, partner: { id: "other", active: true } }, true)).toBeNull();
    for (const input of ["", raw.slice(1), "a".repeat(32), raw + "!"]) {
      expect(redeemPartnerCode({ ...request, input }, true)).toBeNull();
    }
  });

  it("opens at issue and closes at expiry, with no unlimited fallback", () => {
    expect(redeemPartnerCode({ ...request, now: Date.parse(code.issued_at) }, true)).not.toBeNull();
    for (const change of [
      { issued_at: code.expires_at }, { expires_at: new Date(now).toISOString() },
      { issued_at: "invalid" }, { expires_at: "invalid" }, { revoked_at: code.issued_at },
      { redeemed_at: code.issued_at, recipient_id: null }, { recipient_id: "other" },
      { access_days: 0 }, { access_days: 1.5 }, { access_days: 10000 },
    ]) {
      expect(redeemPartnerCode({ ...request, code: { ...code, ...change } }, true)).toBeNull();
    }
  });
});

describe("one partner's aggregate report", () => {
  const rows = (issued: number, redeemed: number) => Array.from({ length: issued }, (_, i) => ({
    partner_id: partner.id, redeemed_at: i < redeemed ? code.issued_at : null,
    recipient_id: i < redeemed ? "adult-" + i : null,
  }));

  it("suppresses zero through nine and never pools partners", () => {
    const others = rows(20, 10).map(row => ({ ...row, partner_id: "other" }));
    for (let n = 0; n < 10; n++) {
      expect(partnerReport(partner, [...rows(n, n), ...others], true)).toStrictEqual({ issued: null, redeemed: null });
      expect(partnerReport(partner, rows(20, n), true)).toStrictEqual({ issued: 20, redeemed: null });
    }
  });

  it("returns only counts at the threshold and prevents subtraction of small remainders", () => {
    expect(partnerReport(partner, rows(10, 0), true)).toStrictEqual({ issued: 10, redeemed: null });
    expect(partnerReport(partner, rows(20, 10), true)).toStrictEqual({ issued: 20, redeemed: 10 });
    expect(partnerReport(partner, rows(21, 11), true)).toStrictEqual({ issued: 21, redeemed: 11 });
    expect(partnerReport(partner, rows(19, 10), true)).toStrictEqual({ issued: 19, redeemed: null });
  });

  it("does not let repeat recipients or detached records establish a cohort of ten adults", () => {
    for (const recipient_id of ["adult-1", null]) {
      const codes = rows(20, 10);
      codes[0].recipient_id = recipient_id;
      expect(partnerReport(partner, codes, true)).toStrictEqual({ issued: 20, redeemed: null });
    }
  });
});
