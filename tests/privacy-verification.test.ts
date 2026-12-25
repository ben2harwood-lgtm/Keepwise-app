import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVACY_VERIFICATION, SCOPE_FIELDS, verificationComplete, verificationConsistent, type PrivacyVerification } from "../lib/privacy-verification";
import { privacyChecked } from "../lib/legal";
import { providerRecordStatus } from "../scripts/provider-record-status.mjs";

const full: PrivacyVerification = {
  checkedOn: "2026-12-10", checkedBy: "Ben", accountsCheckedOn: "2026-12-11", accountsCheckedBy: "Ben", paymentsCheckedOn: "2026-12-12", paymentsCheckedBy: "Ben",
  agreements: { cloudflare: "accepted v6.4", supportInbox: "signed", stripe: "accepted with the account", databaseAndSignIn: "accepted", emailSender: "accepted" },
  cloudflareLogsOff: "dashboard screenshot", cloudflareExtrasOff: "page checked", cloudflareRetentionTerms: "DPA link", cloudflareRetentionDays: 14,
  supportEmailRetention: "monthly clear-out", emailSenderRetentionDays: 30, databaseRetentionDays: 7,
  transfers: { cloudflare: "DPF UK Extension", supportInbox: "UK Addendum", stripe: "DPF UK Extension", databaseAndSignIn: "UK Addendum", emailSender: "UK Addendum" },
  accountRetention: "monthly job", paymentRecordRetention: "yearly purge",
};

describe("privacy verification record", () => {
  it("never has a part-filled part", () => {
    expect(verificationConsistent()).toBe(true);
  });
  it("asks each notice only for the providers it names, and builds up from the free site", () => {
    const empty = { ...PRIVACY_VERIFICATION };
    const noAccounts = { accountsCheckedOn: null, accountsCheckedBy: null }, noPayments = { paymentsCheckedOn: null, paymentsCheckedBy: null };
    const site: PrivacyVerification = { ...full, ...noAccounts, ...noPayments, agreements: { ...full.agreements, databaseAndSignIn: null, emailSender: null, stripe: null }, transfers: { ...full.transfers, databaseAndSignIn: null, emailSender: null, stripe: null },
      emailSenderRetentionDays: null, databaseRetentionDays: null, accountRetention: null, paymentRecordRetention: null };
    const accounts: PrivacyVerification = { ...full, ...noPayments, agreements: { ...full.agreements, stripe: null }, transfers: { ...full.transfers, stripe: null }, paymentRecordRetention: null };
    const state = (record: PrivacyVerification) => (["site", "accounts", "payments"] as const).map(scope => verificationComplete(record, scope));
    expect(state(empty)).toEqual([false, false, false]);
    expect(state(site)).toEqual([true, false, false]);
    expect(state(accounts)).toEqual([true, true, false]);
    expect(state(full)).toEqual([true, true, true]);
    for (const record of [empty, site, accounts, full]) expect(verificationConsistent(record)).toBe(true);
    // Without a scope every check counts, and sign-in checks can't stand without the free site's.
    expect(verificationComplete(accounts)).toBe(false);
    const noSite = { ...accounts, checkedOn: null, checkedBy: null, cloudflareLogsOff: null, cloudflareExtrasOff: null, cloudflareRetentionTerms: null,
      cloudflareRetentionDays: null, supportEmailRetention: null, agreements: { ...accounts.agreements, cloudflare: null, supportInbox: null }, transfers: { ...accounts.transfers, cloudflare: null, supportInbox: null } };
    expect(verificationConsistent(noSite)).toBe(false);
    expect(verificationComplete(noSite, "accounts")).toBe(false);
  });
  it("keeps the notice in draft until every check is recorded, with a real date", () => {
    expect(verificationComplete(full)).toBe(true);
    for (const cloudflareRetentionDays of [null, -1, 0.5, NaN]) {
      expect(verificationComplete({ ...full, cloudflareRetentionDays })).toBe(false);
    }
    for (const day of ["checkedOn", "accountsCheckedOn", "paymentsCheckedOn"]) for (const value of ["soon", "2026-99-99", "2026-02-30", "2999-01-01"]) expect(verificationComplete({ ...full, [day]: value })).toBe(false);
    for (const note of ["Not signed yet", "[TO CONFIRM: which data centre]", "to be confirmed", "Pending", "TBC", "awaiting signature", "isn't signed"]) {
      expect(verificationComplete({ ...full, agreements: { ...full.agreements, supportInbox: note } })).toBe(false);
      expect(verificationConsistent({ ...full, transfers: { ...full.transfers, supportInbox: note } })).toBe(false);
    }
    expect(verificationComplete({ ...full, transfers: { ...full.transfers, stripe: " " } })).toBe(false);
    expect(verificationConsistent({ ...full, accountRetention: null })).toBe(false);
    for (const key of ["cloudflare", "supportInbox", "stripe", "databaseAndSignIn", "emailSender"] as const) {
      const transfers: Record<string, string | null> = { ...full.transfers }; delete transfers[key];
      const missing = { ...full, transfers } as unknown as PrivacyVerification;
      expect(verificationComplete(missing)).toBe(false); expect(verificationConsistent(missing)).toBe(false);
    }
    expect(privacyChecked()).toBe(verificationComplete(PRIVACY_VERIFICATION));
  });
});

describe("provider record checklist", () => {
  const { agreements, transfers, ...other } = PRIVACY_VERIFICATION;
  const fields: Record<string, string | number | null> = {
    ...other,
    ...Object.fromEntries(Object.entries(agreements).map(([key, value]) => [`agreements.${key}`, value])),
    ...Object.fromEntries(Object.entries(transfers).map(([key, value]) => [`transfers.${key}`, value])),
  };
  const keys = Object.keys(fields).sort();

  it("documents every required field once with its meaning and evidence source", () => {
    const guide = readFileSync("docs/launch/PROVIDER_RECORD.md", "utf8");
    const rows = guide.split("\n").filter(line => line.startsWith("| `"));
    expect(rows.map(row => row.split("`")[1]).sort()).toEqual(keys);
    expect(Object.values(SCOPE_FIELDS).flat().sort()).toEqual(keys);
    for (const row of rows) expect(row).toMatch(/^\| `[^`]+` \| [^|]+ \| [^|]+ \|$/);
    expect(guide).toContain("whole or empty");
  });

  it("reports the current blanks by name without printing recorded values", () => {
    const output = execFileSync(process.execPath, ["scripts/provider-record-status.mjs"], { encoding: "utf8" });
    const statuses = output.split("\n").filter(line => /^(blank|present) /.test(line));
    expect(statuses.map(line => line.split(" — ")[0]).sort()).toEqual(
      keys.map(key => `${fields[key] === null ? "blank" : "present"} ${key}`).sort(),
    );
    expect(output).toContain("Free site:");
    expect(output).toContain(verificationComplete() ? "Record complete" : "Record incomplete");
  });

  it.each(keys)("fails closed with only %s blank", key => {
    const record = structuredClone(full);
    const [field, provider] = key.split(".");
    if (provider) Object.assign(field === "agreements" ? record.agreements : record.transfers, { [provider]: null });
    else Object.assign(record, { [field]: null });
    expect(verificationComplete(record)).toBe(false);
    expect(verificationConsistent(record)).toBe(false);
    const report = providerRecordStatus(record);
    expect(report).toContain("Record incomplete");
    expect(report.match(/^blank \S+/gm)).toEqual([`blank ${key}`]);
    expect(report).not.toContain(full.cloudflareLogsOff);
    expect(report).not.toContain(full.transfers.stripe);
  });

  it("treats zero days as present and whitespace as blank", () => {
    const report = providerRecordStatus({ ...full, cloudflareRetentionDays: 0, checkedBy: " " });
    expect(report).toContain("present cloudflareRetentionDays");
    expect(report).toContain("blank checkedBy");
  });
});
