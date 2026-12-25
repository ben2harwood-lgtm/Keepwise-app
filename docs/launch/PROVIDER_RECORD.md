# Privacy provider record

Run `node scripts/provider-record-status.mjs` from the repository root to see which fields are blank.
The command reads [the record](../../lib/privacy-verification.ts) and this guide. It prints no recorded values
and makes no changes. It exits with code 1 for an inconsistent record and 0 for an empty or complete one.

The record has three parts, and each is **whole or empty**. The free site needs only its own part. Sign-in needs that
part and its own. Payments need all three. A part-filled part, or a later part without the ones before it, fails the
consistency check and keeps the notice in draft. Each date must be a real day no later than today, as `YYYY-MM-DD`. A note such as "not signed yet" or "[TO CONFIRM]" counts as missing, and each number of days must be a
non-negative safe integer. A complete part alone does not approve the notice or a launch.

## Free site

| Field | What it means | Where to check |
| --- | --- | --- |
| `checkedOn` | Date the free site's live checks were made (YYYY-MM-DD) | Dated review notes |
| `checkedBy` | Who carried out the free site's checks | Reviewer sign-off in those notes |
| `cloudflareLogsOff` | Evidence that request logging and all log exports are off | Live site settings for Workers Logs, Logpush and other exports |
| `cloudflareExtrasOff` | Evidence that Cloudflare adds no analytics script and sets no cookie of its own | Web Analytics and bot settings, then a real page's scripts and cookies |
| `cloudflareRetentionTerms` | Which terms cover how long Cloudflare keeps request data | Applicable Cloudflare contract and request data retention terms |
| `cloudflareRetentionDays` | How many days back our account can show request records with internet addresses | Security Events and Security Analytics for the site |
| `agreements.cloudflare` | Evidence that Cloudflare's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `agreements.supportInbox` | Evidence that the inbox company's data agreement is signed | The signed copy. Zoho's isn't automatic: an administrator asks for it, then signs |
| `transfers.cloudflare` | Where site request data goes and what safeguards apply | Cloudflare processing terms, subprocessors and site settings |
| `transfers.supportInbox` | Where support emails are kept and what safeguards apply | The inbox account's data centre and signed processing agreement |
| `supportEmailRetention` | How support messages are deleted 24 months after the last one | A dated reminder or inbox rule, and who does it |

## Sign-in

| Field | What it means | Where to check |
| --- | --- | --- |
| `accountsCheckedOn` | Date the sign-in checks were made (YYYY-MM-DD) | Dated review notes |
| `accountsCheckedBy` | Who carried out the sign-in checks | Reviewer sign-off in those notes |
| `agreements.databaseAndSignIn` | Evidence that the database company's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `agreements.emailSender` | Evidence that the email sender's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `transfers.databaseAndSignIn` | Where account and sign-in data goes and what safeguards apply | Database and sign-in service regions and processing agreements |
| `databaseRetentionDays` | Longest a deleted account stays in the provider's backups and logs | The plan's backup and log periods, and sign-in audit logs are not also written to the database |
| `transfers.emailSender` | Where email data goes and what safeguards apply | Sending service settings, processing terms and subprocessors |
| `emailSenderRetentionDays` | Longest the sender keeps an email and its delivery record | The plan's retention period |
| `accountRetention` | How automatic account deletion follows the notice's retention rule | Live job schedule, erase settings and run history. While the job is off, record that, and check the notice says it is not running yet |

## Payments

| Field | What it means | Where to check |
| --- | --- | --- |
| `paymentsCheckedOn` | Date the payment checks were made (YYYY-MM-DD) | Dated review notes |
| `paymentsCheckedBy` | Who carried out the payment checks | Reviewer sign-off in those notes |
| `agreements.stripe` | Evidence that Stripe's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `transfers.stripe` | Where payment data goes and what safeguards apply | Stripe processing terms, subprocessors and account settings |
| `paymentRecordRetention` | How payment records would be removed after six years | Documented payment record deletion plan |

Write each transfer as whole public sentences, giving destinations outside the UK and the applicable safeguards.
If the information can also go to countries you don't name, say what protects it there too.
Say UK only where the evidence supports it. Keep private evidence out of the public repository.
After Ben checks the live settings, submit each whole part in one reviewed PR.
See the [launch checklist](SUBSCRIPTIONS.md) for the related checks.
