import { describe, expect, it } from "vitest";
import { PRIVACY_VERIFICATION, verificationComplete, verificationConsistent, type PrivacyVerification } from "../lib/privacy-verification";
import { privacyChecked } from "../lib/legal";

const full: PrivacyVerification = {
  checkedOn: "2027-01-10", checkedBy: "Ben", cloudflareLogsOff: "dashboard screenshot", cloudflareRetentionTerms: "DPA link", cloudflareRetentionDays: 14,
  transfers: { cloudflare: "DPF UK Extension", stripe: "DPF UK Extension", databaseAndSignIn: "UK Addendum", emailSender: "UK Addendum" },
  accountRetention: "monthly job", paymentRecordRetention: "yearly purge",
};

describe("privacy verification record", () => {
  it("is either empty or complete, never part-filled", () => {
    expect(verificationConsistent()).toBe(true);
  });
  it("keeps the notice in draft until every check is recorded, with a real date", () => {
    expect(verificationComplete(full)).toBe(true);
    for (const cloudflareRetentionDays of [null, -1, 0.5, NaN]) {
      expect(verificationComplete({ ...full, cloudflareRetentionDays })).toBe(false);
    }
    expect(verificationComplete({ ...full, checkedOn: "soon" })).toBe(false);
    expect(verificationComplete({ ...full, transfers: { ...full.transfers, stripe: " " } })).toBe(false);
    expect(verificationConsistent({ ...full, accountRetention: null })).toBe(false);
    for (const key of ["cloudflare", "stripe", "databaseAndSignIn", "emailSender"] as const) {
      const transfers: Record<string, string | null> = { ...full.transfers }; delete transfers[key];
      const missing = { ...full, transfers } as unknown as PrivacyVerification;
      expect(verificationComplete(missing)).toBe(false); expect(verificationConsistent(missing)).toBe(false);
    }
    expect(privacyChecked()).toBe(verificationComplete(PRIVACY_VERIFICATION));
  });
});
