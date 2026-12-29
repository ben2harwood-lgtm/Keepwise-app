import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVACY_VERIFICATION, PROVIDER_WORDS, RECHECK_DAYS, RUN_RECHECK_DAYS, runSentence, SCOPE_FIELDS, verificationComplete, verificationConsistent, type PrivacyVerification } from "../lib/privacy-verification";
import { privacyChecked } from "../lib/legal";
import { verifiedRecord } from "./helpers/privacy-record";
import { providerRecordStatus } from "../scripts/provider-record-status.mjs";

const full = verifiedRecord;

describe("privacy verification record", () => {
  it("never has a part-filled part", () => {
    expect(verificationConsistent()).toBe(true);
  });
  it("asks each notice only for the providers it names, and builds up from the free site", () => {
    const empty = { ...PRIVACY_VERIFICATION };
    const noAccounts = { accountsCheckedOn: null, accountsCheckedBy: null }, noPayments = { paymentsCheckedOn: null, paymentsCheckedBy: null };
    const site: PrivacyVerification = { ...full, ...noAccounts, ...noPayments, agreements: { ...full.agreements, databaseAndSignIn: null, emailSender: null, stripe: null }, transfers: { ...full.transfers, databaseAndSignIn: null, emailSender: null, stripe: null },
      emailSenderRetentionDays: null, databaseProject: null, signInEmailRoute: null, databaseBackupDays: null, databaseLogDays: null, accountRetention: null, accountRetentionRunOn: null, paymentRecordRetention: null, stripeWords: null };
    const accounts: PrivacyVerification = { ...full, ...noPayments, agreements: { ...full.agreements, stripe: null }, transfers: { ...full.transfers, stripe: null }, paymentRecordRetention: null, stripeWords: null };
    const state = (record: PrivacyVerification) => (["site", "accounts", "payments"] as const).map(scope => verificationComplete(record, scope));
    expect(state(empty)).toEqual([false, false, false]);
    expect(state(site)).toEqual([true, false, false]);
    expect(state(accounts)).toEqual([true, true, false]);
    expect(state(full)).toEqual([true, true, true]);
    for (const record of [empty, site, accounts, full]) expect(verificationConsistent(record)).toBe(true);
    // Without a scope every check counts, and sign-in checks can't stand without the free site's.
    expect(verificationComplete(accounts)).toBe(false);
    const noSite = { ...accounts, checkedOn: null, checkedBy: null, cloudflareLogsOff: null, cloudflareExtrasOff: null, cloudflareRetentionTerms: null,
      cloudflareRetentionDays: null, supportEmailRetention: null, supportInboxAddress: null, supportInboxWords: null, agreements: { ...accounts.agreements, cloudflare: null, supportInbox: null }, transfers: { ...accounts.transfers, cloudflare: null, supportInbox: null } };
    expect(verificationConsistent(noSite)).toBe(false);
    expect(verificationComplete(noSite, "accounts")).toBe(false);
  });
  it("keeps the notice in draft until every check is recorded, with a real date", () => {
    expect(verificationComplete(full)).toBe(true);
    for (const cloudflareRetentionDays of [null, -1, 0, 0.5, NaN]) {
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

describe("evidence that proves nothing (outside check A16, J01-3)", () => {
  it.each(["unknown", "no", "x", "TODO", "yes", "not verified", "Cloudflare", "Cloudflare: not verified on our own account yet",
    "Cloudflare logs are probably off on our account", "Our dashboard shows all of the logs are switched off"])("refuses %j", note => {
    expect(verificationComplete({ ...full, cloudflareLogsOff: note }, "site")).toBe(false);
  });
  it("refuses a sentence that denies the fact it stands for", () => {
    const site = (patch: object) => verificationComplete({ ...full, ...patch }, "site");
    expect(site({ agreements: { ...full.agreements, supportInbox: "Zoho has no signed data agreement with us today" } })).toBe(false);
    expect(site({ agreements: { ...full.agreements, supportInbox: "We could not find the Zoho agreement on our account" } })).toBe(false);
    expect(site({ supportEmailRetention: "The monthly Zoho clear-out was never run on our inbox" })).toBe(false);
    const accounts = (patch: object) => verificationComplete({ ...full, ...patch }, "accounts");
    expect(accounts({ accountRetention: "The daily deletion job is switched off on our account" })).toBe(false);
    for (const word of ["did not run", "has not run since launch", "is absent", "is on but erased no accounts", "answered dryRun true and one account erased", "is disabled", "has stopped", "ran as a dry run", "failed on its last run", "didn't run"]) {
      expect(accounts({ accountRetention: `On project abcdefghijklmnopqrst the daily deletion job ${word}` })).toBe(false);
    }
    for (const claim of ["Project abcdefghijklmnopqrst has no scheduled deletion job.", "No accounts were deleted on project abcdefghijklmnopqrst.", "Project abcdefghijklmnopqrst deletes accounts every day"]) {
      expect(accounts({ accountRetention: claim })).toBe(false); // Astra Q03 J01-9
    }
    // Another project's run, no run, an old one or one after the checks proves nothing (Astra R10 J01-9).
    expect(accounts({ accountRetention: "On our test project the scheduled run removed the made-up account" })).toBe(false);
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    for (const accountRetentionRunOn of [null, "yes", day(20), day(0)]) expect(accounts({ accountRetentionRunOn })).toBe(false);
    expect(accounts({ accountRetentionRunOn: day(3) })).toBe(true);
    // The checks and the run can agree with each other and both be old today (Astra Q15 J01-11).
    const old = RUN_RECHECK_DAYS + 3;
    expect(accounts({ checkedOn: day(old), accountsCheckedOn: day(old), accountRetentionRunOn: day(old + 1) })).toBe(false);
    expect(accounts({ checkedOn: day(60), accountsCheckedOn: day(60), accountRetentionRunOn: day(61) })).toBe(true);
    expect(accounts({ transfers: { ...full.transfers, databaseAndSignIn: "Supabase project region is Frankfurt, agreement saved" } })).toBe(false);
    // Logs that are switched off are exactly what this one has to prove.
    expect(site({ cloudflareLogsOff: "Cloudflare logs and exports are switched off on our account" })).toBe(true);
  });
  it("takes only the whole prescribed sentence, naming this project itself (Astra Q15 J01-11)", () => {
    const accounts = (accountRetention: string) => verificationComplete({ ...full, accountRetention }, "accounts");
    const right = runSentence("abcdefghijklmnopqrst"), other = runSentence("bcdefghijklmnopqrstu");
    // The code and the guide say the same words.
    expect(readFileSync("docs/launch/PROVIDER_RECORD.md", "utf8")).toContain(`"${runSentence("<reference>")}"`);
    for (const said of [right, `${right}.`]) expect(accounts(said), said).toBe(true);
    for (const said of [`${other}. Production project abcdefghijklmnopqrst.`, `${other} abcdefghijklmnopqrst`, `We expect that ${right}`,
      `${right} on a copy`,
      `We expect that\n${right}.`, `${right}\non a copy.`, `We hope for this. ${right}.`, `${right}. On a copy.`, "The scheduled run removed the made-up account on project abcdefghijklmnopqrst"]) expect(accounts(said), said).toBe(false);
  });
  it("refuses evidence about another company, an old check, a different sending period and a made-up project", () => {
    expect(verificationComplete(full)).toBe(true);
    expect(verificationComplete({ ...full, transfers: { ...full.transfers, supportInbox: full.transfers.cloudflare } }, "site")).toBe(false);
    const old = new Date(Date.now() - (RECHECK_DAYS + 2) * 86_400_000).toISOString().slice(0, 10);
    expect(verificationComplete({ ...full, checkedOn: old }, "site")).toBe(false);
    // Overdue only: a notice in force keeps its words, and a new release still needs the check again (roll-67 Q01 J01-2).
    expect(verificationComplete({ ...full, checkedOn: old }, "site", true)).toBe(true);
    for (const value of [null, "", "soon", "2999-01-01"]) expect(verificationComplete({ ...full, checkedOn: value }, "site", true), String(value)).toBe(false);
    expect(verificationComplete({ ...full, supportInboxWords: null }, "site", true)).toBe(false);
    expect(verificationComplete({ ...full, emailSenderRetentionDays: 7 }, "accounts")).toBe(false);
    expect(verificationComplete({ ...full, databaseProject: "keepwise" }, "accounts")).toBe(false);
    expect(verificationComplete({ ...full, supportInboxAddress: "the inbox" }, "site")).toBe(false);
  });
  it("names each company in its own words", () => {
    expect(PROVIDER_WORDS.cloudflare).toContain("Cloudflare"); expect(PROVIDER_WORDS.databaseAndSignIn).toContain("Supabase");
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

  it("shows a filled field as present even when it isn't good enough, and whitespace as blank", () => {
    const report = providerRecordStatus({ ...full, cloudflareRetentionDays: 0, checkedBy: " " });
    expect(report).toContain("present cloudflareRetentionDays");
    expect(report).toContain("blank checkedBy");
  });
});
