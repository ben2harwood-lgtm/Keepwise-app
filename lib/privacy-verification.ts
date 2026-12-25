/**
 * The privacy notice's provider checks, recorded in the repository so that a reviewed PR is the only way to
 * take the notice out of draft. Fill the evidence, period and public transfer wording for a part in one PR, after Ben has
 * checked the live settings. tests/privacy-verification.test.ts refuses a part-filled part.
 */
type ProviderText = Record<"cloudflare" | "supportInbox" | "stripe" | "databaseAndSignIn" | "emailSender", string | null>;
export type PrivacyVerification = {
  /** ISO date each part's checks were done, and who did them. A later part never borrows the free site's date. */
  checkedOn: string | null;
  checkedBy: string | null;
  accountsCheckedOn: string | null;
  accountsCheckedBy: string | null;
  paymentsCheckedOn: string | null;
  paymentsCheckedBy: string | null;
  /** Evidence that each company's data agreement is accepted or signed on our own account, because the notice says they act on our instructions. */
  agreements: ProviderText;
  /** Live Cloudflare dashboard: Workers Logs, Logpush and other log exports are off for the site. */
  cloudflareLogsOff: string | null;
  /** Live Cloudflare dashboard and a real page: no analytics script is added, and no bot or security cookie is set. */
  cloudflareExtrasOff: string | null;
  /** Cloudflare's terms on how long it keeps request data, matching the notice's two retention lines. */
  cloudflareRetentionTerms: string | null;
  /** How far back our own Cloudflare account can show request records with internet addresses, in days. */
  cloudflareRetentionDays: number | null;
  /** How support messages are deleted from the inbox 24 months after the last one: who does it and how often. */
  supportEmailRetention: string | null;
  /** Longest the email sender keeps a sent email and its delivery record, in days. */
  emailSenderRetentionDays: number | null;
  /** Longest a deleted account can stay in the database provider's backups and logs, in days, on the plan we use. */
  databaseRetentionDays: number | null;
  /** Public wording for each provider, as whole sentences: destinations and safeguards, or UK only. No private evidence here. */
  transfers: ProviderText;
  /** How accounts are removed 24 months after a membership ends: the live job or, while it is off, that the notice says so. Payment records after six years. */
  accountRetention: string | null;
  paymentRecordRetention: string | null;
};

export const PRIVACY_VERIFICATION: PrivacyVerification = {
  checkedOn: null,
  checkedBy: null,
  accountsCheckedOn: null,
  accountsCheckedBy: null,
  paymentsCheckedOn: null,
  paymentsCheckedBy: null,
  agreements: { cloudflare: null, supportInbox: null, stripe: null, databaseAndSignIn: null, emailSender: null },
  cloudflareLogsOff: null,
  cloudflareExtrasOff: null,
  cloudflareRetentionTerms: null,
  cloudflareRetentionDays: null,
  supportEmailRetention: null,
  emailSenderRetentionDays: null,
  databaseRetentionDays: null,
  transfers: { cloudflare: null, supportInbox: null, stripe: null, databaseAndSignIn: null, emailSender: null },
  accountRetention: null,
  paymentRecordRetention: null,
};

/**
 * What a release's notice describes, so the checks it needs. The free site has no accounts or payments, and sign-in can
 * open before anything is sold, so neither waits for a check on a provider its notice never names. Each part is filled
 * whole or left empty, and a later part needs the ones before it. Asking without a scope asks for everything.
 */
export type NoticeScope = "site" | "accounts" | "payments";
const SCOPES: readonly NoticeScope[] = ["site", "accounts", "payments"];
export const SCOPE_FIELDS = {
  site: ["checkedOn", "checkedBy", "cloudflareLogsOff", "cloudflareExtrasOff", "cloudflareRetentionTerms", "cloudflareRetentionDays",
    "supportEmailRetention", "agreements.cloudflare", "agreements.supportInbox", "transfers.cloudflare", "transfers.supportInbox"],
  accounts: ["accountsCheckedOn", "accountsCheckedBy", "agreements.databaseAndSignIn", "agreements.emailSender",
    "transfers.databaseAndSignIn", "transfers.emailSender", "emailSenderRetentionDays", "databaseRetentionDays", "accountRetention"],
  payments: ["paymentsCheckedOn", "paymentsCheckedBy", "agreements.stripe", "transfers.stripe", "paymentRecordRetention"],
} as const satisfies Record<NoticeScope, readonly string[]>;

// These checks only cover Cloudflare. A new host needs its own reviewed evidence.
export const VERIFIED_HOST = "Cloudflare";
// The sign-in checks only cover these two, so a notice naming any other company stays in draft.
export const VERIFIED_DATABASE = "Supabase";
export const VERIFIED_EMAIL_SENDER = "Resend";

function read(record: PrivacyVerification, field: string): unknown {
  const [name, provider] = field.split(".");
  const value = (record as unknown as Record<string, unknown>)[name];
  return provider ? (value as Record<string, unknown> | undefined)?.[provider] : value;
}
/** A note that something is still to do is not evidence, and "[TO CONFIRM]" must never reach the public page. */
const UNFINISHED = /\[|\bto confirm\b|\bto be confirmed\b|\bnot (?:yet )?(?:signed|accepted|checked|known)\b|n['’]t (?:yet )?(?:signed|accepted)\b|\b(?:tbc|awaiting|unsigned|pending)\b/i;
/** A real day, no later than today. */
const pastDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).getTime() <= Date.now()
  && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const blank = (value: unknown) => value == null || (typeof value === "string" && !value.trim());
function valid(record: PrivacyVerification, field: string): boolean {
  const value = read(record, field);
  if (field.endsWith("Days")) return Number.isSafeInteger(value) && (value as number) >= 0;
  if (/checkedOn$/i.test(field)) return typeof value === "string" && pastDay(value);
  return typeof value === "string" && !blank(value) && !UNFINISHED.test(value);
}
const partComplete = (record: PrivacyVerification, part: NoticeScope) => SCOPE_FIELDS[part].every(field => valid(record, field));
const partEmpty = (record: PrivacyVerification, part: NoticeScope) => SCOPE_FIELDS[part].every(field => blank(read(record, field)));

/** Every check this notice needs is recorded. */
export function verificationComplete(record: PrivacyVerification = PRIVACY_VERIFICATION, scope: NoticeScope = "payments"): boolean {
  return SCOPES.slice(0, SCOPES.indexOf(scope) + 1).every(part => partComplete(record, part));
}
/** Each part is empty or whole, and none is filled before the part it builds on: anything else is a mistake. */
export function verificationConsistent(record: PrivacyVerification = PRIVACY_VERIFICATION): boolean {
  const done = SCOPES.map(part => partComplete(record, part));
  return SCOPES.every((part, i) => (done[i] || partEmpty(record, part)) && (i === 0 || !done[i] || done[i - 1]));
}
