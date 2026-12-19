import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVACY_VERIFICATION, verificationComplete, verificationConsistent, type PrivacyVerification } from "../lib/privacy-verification";
import { privacyChecked } from "../lib/legal";
import { providerRecordStatus } from "../scripts/provider-record-status.mjs";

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

describe("provider record checklist", () => {
  const { transfers, ...other } = PRIVACY_VERIFICATION;
  const fields: Record<string, string | number | null> = {
    ...other,
    ...Object.fromEntries(Object.entries(transfers).map(([key, value]) => [`transfers.${key}`, value])),
  };
  const keys = Object.keys(fields).sort();

  it("documents every required field once with its meaning and evidence source", () => {
    const guide = readFileSync("docs/launch/PROVIDER_RECORD.md", "utf8");
    const rows = guide.split("\n").filter(line => line.startsWith("| `"));
    expect(rows.map(row => row.split("`")[1]).sort()).toEqual(keys);
    for (const row of rows) expect(row).toMatch(/^\| `[^`]+` \| [^|]+ \| [^|]+ \|$/);
    expect(guide).toContain("all-or-nothing");
  });

  it("reports the current blanks by name without printing recorded values", () => {
    const output = execFileSync(process.execPath, ["scripts/provider-record-status.mjs"], { encoding: "utf8" });
    const statuses = output.split("\n").filter(line => /^(blank|present) /.test(line));
    expect(statuses.map(line => line.split(" — ")[0]).sort()).toEqual(
      keys.map(key => `${fields[key] === null ? "blank" : "present"} ${key}`).sort(),
    );
    expect(output).toContain("all-or-nothing");
    expect(output).toContain(verificationComplete() ? "Record complete" : "Record incomplete");
  });

  it.each(keys)("fails closed with only %s blank", key => {
    const record = structuredClone(full);
    const [field, provider] = key.split(".");
    if (provider) Object.assign(record.transfers, { [provider]: null });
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
