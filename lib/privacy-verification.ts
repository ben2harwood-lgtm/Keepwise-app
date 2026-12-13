/**
 * The privacy notice's provider checks, recorded in the repository so that a reviewed PR is the only way to
 * take the notice out of draft. Fill the evidence, period and public transfer wording in one PR, after Ben has
 * checked the live settings. tests/privacy-verification.test.ts refuses a part-filled record.
 */
export type PrivacyVerification = {
  /** ISO date the checks were done, and who did them. */
  checkedOn: string | null;
  checkedBy: string | null;
  /** Live Cloudflare dashboard: Workers Logs, Logpush and other log exports are off for the site. */
  cloudflareLogsOff: string | null;
  /** Cloudflare's terms on how long it keeps request data, matching the notice's retention line. */
  cloudflareRetentionTerms: string | null;
  /** Maximum request-data retention in days, checked against the terms above. */
  cloudflareRetentionDays: number | null;
  /** Public wording for each provider: destinations and safeguards, or UK only. No private evidence here. */
  transfers: { cloudflare: string | null; stripe: string | null; databaseAndSignIn: string | null; emailSender: string | null };
  /** How accounts are removed 24 months after a membership ends (the scheduled job), and payment records after six years. */
  accountRetention: string | null;
  paymentRecordRetention: string | null;
};

export const PRIVACY_VERIFICATION: PrivacyVerification = {
  checkedOn: null,
  checkedBy: null,
  cloudflareLogsOff: null,
  cloudflareRetentionTerms: null,
  cloudflareRetentionDays: null,
  transfers: { cloudflare: null, stripe: null, databaseAndSignIn: null, emailSender: null },
  accountRetention: null,
  paymentRecordRetention: null,
};

const filled = (value: unknown) => typeof value === "string" && value.trim().length > 0;
/** Every provider the notice names. Listed here, not read from the record, so a missing key fails. */
export const TRANSFER_PROVIDERS = ["cloudflare", "stripe", "databaseAndSignIn", "emailSender"] as const;
const fields = (record: PrivacyVerification): unknown[] => [record.checkedOn, record.checkedBy, record.cloudflareLogsOff,
  record.cloudflareRetentionTerms, ...TRANSFER_PROVIDERS.map(key => (record.transfers as Record<string, unknown> | undefined)?.[key]),
  record.accountRetention, record.paymentRecordRetention];

// These checks only cover Cloudflare. A new host needs its own reviewed evidence.
export const VERIFIED_HOST = "Cloudflare";

/** Every check recorded. */
export function verificationComplete(record: PrivacyVerification = PRIVACY_VERIFICATION): boolean {
  return Number.isSafeInteger(record.cloudflareRetentionDays) && (record.cloudflareRetentionDays ?? -1) >= 0
    && fields(record).every(filled) && /^\d{4}-\d{2}-\d{2}$/.test(record.checkedOn ?? "");
}
/** Nothing recorded yet, or everything: a part-filled record is a mistake. */
export function verificationConsistent(record: PrivacyVerification = PRIVACY_VERIFICATION): boolean {
  return (record.cloudflareRetentionDays === null && fields(record).every(value => !filled(value))) || verificationComplete(record);
}
