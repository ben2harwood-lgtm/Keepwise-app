/**
 * The privacy notice's provider checks, recorded in the repository so that a reviewed PR is the only way to
 * take the notice out of draft. Fill a part in one PR, after the live settings have been checked. A line of evidence says
 * what was looked at, on which of our accounts, and names the company, so "yes" or "unknown" is never enough. tests/privacy-verification.test.ts refuses a part-filled part.
 */
type Provider = keyof typeof COMPANY;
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
  /** How support messages are deleted from the inbox within 12 months of the last one: who does it, how often, and the first date it was done. */
  supportEmailRetention: string | null;
  /** The support address whose inbox was checked. The notice must show the same one. */
  supportInboxAddress: string | null;
  /** Public words, whole sentences: where Zoho keeps our inbox and what protects it. */
  supportInboxWords: string | null;
  /** The reference of the database project that was checked. It must be the one the site uses. */
  databaseProject: string | null;
  /** Sign-in codes go out through the named email sender too, not only our own emails. */
  signInEmailRoute: string | null;
  /** Longest the email sender keeps a sent email and its delivery record, in days. */
  emailSenderRetentionDays: number | null;
  /** Longest a deleted account can stay in the database provider's backups, and in its logs, in days, on the plan we use. */
  databaseBackupDays: number | null;
  databaseLogDays: number | null;
  /** Evidence for what the notice says about each company's destinations and safeguards (PROVIDER_WORDS, or the words above). */
  transfers: ProviderText;
  /** How accounts are removed 24 months after a membership ends: the live daily job, and unused sign-in records after 30 days. Payment records after six years. */
  accountRetention: string | null;
  /** The day a scheduled run last deleted a made-up account on that project, with erasing on (Astra R10 J01-9). */
  accountRetentionRunOn: string | null;
  paymentRecordRetention: string | null;
  /** Public words, whole sentences: where Stripe handles payment information and what protects it. */
  stripeWords: string | null;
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
  supportInboxAddress: null,
  supportInboxWords: null,
  databaseProject: null,
  signInEmailRoute: null,
  emailSenderRetentionDays: null,
  databaseBackupDays: null,
  databaseLogDays: null,
  transfers: { cloudflare: null, supportInbox: null, stripe: null, databaseAndSignIn: null, emailSender: null },
  accountRetention: null,
  accountRetentionRunOn: null,
  paymentRecordRetention: null,
  stripeWords: null,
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
    "supportEmailRetention", "supportInboxAddress", "supportInboxWords", "agreements.cloudflare", "agreements.supportInbox", "transfers.cloudflare", "transfers.supportInbox"],
  accounts: ["accountsCheckedOn", "accountsCheckedBy", "agreements.databaseAndSignIn", "agreements.emailSender",
    "transfers.databaseAndSignIn", "transfers.emailSender", "emailSenderRetentionDays", "databaseProject", "signInEmailRoute", "databaseBackupDays", "databaseLogDays", "accountRetention", "accountRetentionRunOn"],
  payments: ["paymentsCheckedOn", "paymentsCheckedBy", "agreements.stripe", "transfers.stripe", "paymentRecordRetention", "stripeWords"],
} as const satisfies Record<NoticeScope, readonly string[]>;

// These checks only cover Cloudflare. A new host needs its own reviewed evidence.
export const VERIFIED_HOST = "Cloudflare";
// The sign-in checks only cover these two, so a notice naming any other company stays in draft.
export const VERIFIED_DATABASE = "Supabase";
export const VERIFIED_EMAIL_SENDER = "Resend";
const COMPANY = { cloudflare: "Cloudflare", supportInbox: "Zoho", stripe: "Stripe", databaseAndSignIn: VERIFIED_DATABASE, emailSender: VERIFIED_EMAIL_SENDER } as const;

/** What the notice says about each company once its facts are proved (outside check A16, J01-8, J01-27 and J01-28). */
export const PROVIDER_WORDS = {
  cloudflare: "Cloudflare may handle information in the EU, the United States and other countries. The UK recognises the EU’s data protection arrangements. For covered transfers to Cloudflare in the US, we rely on the UK Extension to the EU-US Data Privacy Framework. Where that protection does not apply, we use approved contract terms with the UK Addendum and any further safeguards needed. You can ask us for a copy.",
  databaseAndSignIn: "Supabase stores our account database in London and handles sign-in. It keeps operational logs in the EU. Its support teams may access information from other countries, including the United States and Singapore. We use approved contract terms with the UK Addendum where required.",
  emailSender: "We use approved contract terms with the UK Addendum to protect these transfers.",
} as const;

/** What Cloudflare publishes about its standard agreement, for the notice before we have checked our own account. */
export const INTERIM_TRANSFER_WORDS = "Cloudflare may handle information in the EU, the United States and other countries. The UK recognises the EU’s data protection arrangements. Cloudflare’s standard agreement covers transfers from the UK. For US transfers it relies on the UK Extension to the EU-US Data Privacy Framework. Where UK adequacy rules don’t cover a transfer to Cloudflare, its agreement uses approved contract terms with the UK Addendum.";

/** A check older than this counts as not done: companies change their terms, plans and regions. */
export const RECHECK_DAYS = 365;
/** A deletion run proves the job works only if it is this recent when the sign-in checks are dated, */
export const RUN_DAYS = 7;
/** and only until it is this old today. Then a new made-up account is needed (Astra Q15 J01-11). */
export const RUN_RECHECK_DAYS = 90;
/** The one sentence that proves it, word for word as in docs/launch/PROVIDER_RECORD.md, for the project that was checked. */
export const runSentence = (project: string) => `On project ${project} the scheduled run removed the made-up account`;
/** Which company a line of evidence must name. */
const NAMES: Partial<Record<string, Provider>> = { cloudflareLogsOff: "cloudflare", cloudflareExtrasOff: "cloudflare", cloudflareRetentionTerms: "cloudflare",
  supportEmailRetention: "supportInbox", supportInboxWords: "supportInbox", signInEmailRoute: "emailSender", stripeWords: "stripe" };
/** What the notice says in fixed words. A different number needs new words first. */
const FIXED_DAYS: Partial<Record<string, number>> = { emailSenderRetentionDays: 30 };

function read(record: PrivacyVerification, field: string): unknown {
  const [name, provider] = field.split(".");
  const value = (record as unknown as Record<string, unknown>)[name];
  return provider ? (value as Record<string, unknown> | undefined)?.[provider] : value;
}
/** A note that something is still to do is not evidence, and "[TO CONFIRM]" must never reach the public page. */
const UNFINISHED = /\[|\bto (?:confirm|do|check)\b|\bto be (?:confirmed|checked)\b|\b(?:not|never) (?:yet |been |independently )*(?:signed|accepted|checked|known|verified|confirmed|proved|done|found|sure)\b|\bno\b[^.]*\bagreement\b|\bnot find\b|\bnever run\b|n['’]t (?:yet )?(?:signed|accepted|checked|known|verified|confirmed|find|know)\b|\b(?:tbc|tbd|todo|fixme|awaiting|unsigned|pending|unknown|unverified|unconfirmed|unclear|assumed?|presumably|probably)\b/i;
/** Evidence says something: more than a word or two. */
const saysSomething = (value: string) => value.trim().length >= 20 && value.trim().split(/\s+/).length >= 4;
/** A real day, no later than today and no older than RECHECK_DAYS. */
const pastDay = (value: string, lapsed = false) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).getTime() <= Date.now()
  && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value) && (lapsed || Date.now() - new Date(`${value}T00:00:00Z`).getTime() <= RECHECK_DAYS * 86_400_000);
const blank = (value: unknown) => value == null || (typeof value === "string" && !value.trim());
function valid(record: PrivacyVerification, field: string, lapsed = false): boolean {
  const written = read(record, field);
  // A line break is only a space, so it can't cut a sentence in two (Astra roll-44 Q05 J01-11).
  const value = typeof written === "string" ? written.replace(/\s+/g, " ") : written;
  if (field.endsWith("Days")) return Number.isSafeInteger(value) && (value as number) > 0 && (FIXED_DAYS[field] ?? value) === value;
  if (/checkedOn$/i.test(field)) return typeof value === "string" && pastDay(value, lapsed);
  if (typeof value !== "string" || blank(value) || UNFINISHED.test(value)) return false;
  // A real run, on or shortly before the day the sign-in checks were dated, and not long ago today.
  if (field === "accountRetentionRunOn") {
    const age = typeof value === "string" && pastDay(value, lapsed) && record.accountsCheckedOn ? Date.parse(record.accountsCheckedOn) - Date.parse(value) : NaN;
    return age >= 0 && age <= RUN_DAYS * 86_400_000 && (lapsed || Date.now() - Date.parse(value) <= RUN_RECHECK_DAYS * 86_400_000);
  }
  if (/checkedBy$/i.test(field)) return value.trim().length >= 3;
  if (field === "supportInboxAddress") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (field === "databaseProject") return /^[a-z0-9]{20}$/.test(value);
  const [name, provider] = field.split(".");
  const company = provider ? provider as Provider : NAMES[name];
  // The notice says "in London", so the evidence has to. Automatic deletion that is switched off removes nobody.
  if (field === "transfers.databaseAndSignIn" && !/\bLondon\b/i.test(value)) return false;
  if (field === "accountRetention" && /\b(?:off|disabled|inactive|stopped|paused|dry[- ]?run|fail(?:s|ed|ing)?|no|not|never|absent|missing|without|n['’]t|(?:erased|removed|deleted|found) (?:no|none|nothing|zero|0))\b|n['’]t\b/i.test(value)) return false;
  // It is the one sentence that proves it, naming the project that was checked, and nothing else: words before or after it,
  // on the same line or another, could turn it into a hope or a test on a copy (Astra roll-44 Q05 J01-11).
  if (field === "accountRetention" && !(record.databaseProject && value.trim().replace(/\.$/, "") === runSentence(record.databaseProject))) return false;
  return saysSomething(value) && (!company || value.toLowerCase().includes(COMPANY[company].toLowerCase()));
}
const partComplete = (record: PrivacyVerification, part: NoticeScope, lapsed = false) => SCOPE_FIELDS[part].every(field => valid(record, field, lapsed));
const partEmpty = (record: PrivacyVerification, part: NoticeScope) => SCOPE_FIELDS[part].every(field => blank(read(record, field)));

/**
 * Every check this notice needs is recorded, and none is overdue. With `lapsed`, checks that were whole when they were done
 * still count: a published notice must go on naming the companies that handle people's information while a re-check is
 * late (UK GDPR Article 13; Astra roll-67 Q01 J01-2). A new release always needs them in date (tests/gate/launch-ready.ts).
 */
export function verificationComplete(record: PrivacyVerification = PRIVACY_VERIFICATION, scope: NoticeScope = "payments", lapsed = false): boolean {
  return SCOPES.slice(0, SCOPES.indexOf(scope) + 1).every(part => partComplete(record, part, lapsed));
}
/** Each part is empty or whole, and none is filled before the part it builds on: anything else is a mistake. */
export function verificationConsistent(record: PrivacyVerification = PRIVACY_VERIFICATION): boolean {
  const done = SCOPES.map(part => partComplete(record, part));
  return SCOPES.every((part, i) => (done[i] || partEmpty(record, part)) && (i === 0 || !done[i] || done[i - 1]));
}
