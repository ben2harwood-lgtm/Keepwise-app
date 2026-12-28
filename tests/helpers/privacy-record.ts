import type { PrivacyVerification } from "../../lib/privacy-verification";

const today = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const agreed = (company: string) => `private evidence: ${company} agreement accepted on our account, page saved`;
/** A made-up record with every check done, for tests only. */
export const verifiedRecord: PrivacyVerification = {
  checkedOn: today, checkedBy: "Fixture", accountsCheckedOn: today, accountsCheckedBy: "Fixture", paymentsCheckedOn: today, paymentsCheckedBy: "Fixture",
  agreements: { cloudflare: agreed("Cloudflare"), supportInbox: agreed("Zoho"), stripe: agreed("Stripe"), databaseAndSignIn: agreed("Supabase"), emailSender: agreed("Resend") },
  cloudflareLogsOff: "private evidence: Cloudflare logs and exports are off on our account", cloudflareExtrasOff: "private evidence: Cloudflare adds no script to a real page",
  cloudflareRetentionTerms: "private evidence: Cloudflare agreement, annex on retention", cloudflareRetentionDays: 14,
  supportEmailRetention: "private evidence: monthly Zoho clear-out, first done today", supportInboxAddress: "support@fixture.example",
  supportInboxWords: "Zoho keeps our inbox in the EU, whose data protection arrangements the UK recognises.",
  emailSenderRetentionDays: 30, databaseProject: "abcdefghijklmnopqrst", signInEmailRoute: "private evidence: sign-in codes arrive through Resend", databaseBackupDays: 7, databaseLogDays: 9,
  transfers: { cloudflare: agreed("Cloudflare"), supportInbox: agreed("Zoho"), stripe: agreed("Stripe"), databaseAndSignIn: "private evidence: Supabase project region is London, agreement saved", emailSender: agreed("Resend") },
  accountRetention: "On project abcdefghijklmnopqrst the scheduled run removed the made-up account. Private evidence: page saved", accountRetentionRunOn: today, paymentRecordRetention: "private evidence: yearly purge is written down",
  stripeWords: "Stripe handles payment information in the UK, the EU and the United States.",
};
