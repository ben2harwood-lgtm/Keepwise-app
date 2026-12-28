# Privacy provider record

Run `node scripts/provider-record-status.mjs` from the repository root to see which fields are blank.
The command reads [the record](../../lib/privacy-verification.ts) and this guide. It prints no recorded values
and makes no changes. It exits with code 1 for an inconsistent record and 0 for an empty or complete one.

The record has three parts, and each is **whole or empty**. The free site needs only its own part. Sign-in needs that
part and its own. Payments need all three. A part-filled part, or a later part without the ones before it, fails the
consistency check and keeps the notice in draft. Each date must be a real day no later than today, as `YYYY-MM-DD`, and counts for one year. Each line of evidence is a sentence that names the
company and says what was looked at on our own account, and when. A word such as "yes", or a note such as "unknown", "TODO", "not signed
yet" or "[TO CONFIRM]", counts as missing. Each number of days is a whole number above zero. The site also compares the record with its own
settings: the support address, the database project, the email sender and automatic deletion must all match, or the notice stays in draft.
Check again, with a new date, after any change of company, plan, region or setting. A complete part alone does not approve the notice or a launch.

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
| `supportInboxWords` | Public words: where Zoho keeps our inbox and what protects it | Written from the same evidence |
| `supportInboxAddress` | The support address whose inbox was checked | The inbox itself. The notice must show the same address |
| `supportEmailRetention` | How support messages, sent copies and Trash are deleted within 12 months of the last message | The monthly task in [our procedures](PRIVACY_PROCEDURES.md): who does it, the first date it ran, and any hold or retention setting on the account. Also Zoho's own terms for the 30-day recovery copies, three-month backups and six-month delivery logs the notice names |

## Sign-in

| Field | What it means | Where to check |
| --- | --- | --- |
| `accountsCheckedOn` | Date the sign-in checks were made (YYYY-MM-DD) | Dated review notes |
| `accountsCheckedBy` | Who carried out the sign-in checks | Reviewer sign-off in those notes |
| `agreements.databaseAndSignIn` | Evidence that the database company's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `agreements.emailSender` | Evidence that the email sender's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `transfers.databaseAndSignIn` | Where account and sign-in data goes and what safeguards apply | Database and sign-in service regions and processing agreements. It must say the project is in London |
| `databaseProject` | The 20-character reference of the project that was checked | The project's settings. The site must use the same one |
| `databaseBackupDays` | Longest a deleted account stays in the provider's backups | The plan's backup period, and a restore never brings back an erased account |
| `databaseLogDays` | Longest a deleted account stays in the provider's logs | The plan's log period, with sign-in audit logs not also written to the database |
| `signInEmailRoute` | Evidence that sign-in codes go out through Resend too | The database project's email sending settings, and one received code |
| `transfers.emailSender` | Where email data goes and what safeguards apply | Sending service settings, processing terms and subprocessors |
| `emailSenderRetentionDays` | Longest the sender keeps an email and its delivery record | The plan's retention period, and Resend's own terms for the seven-day backups the notice names |
| `accountRetention` | How automatic account deletion follows the notice's retention rule | Live daily job, erase settings and a successful run, including unused sign-in records after 30 days. Name the project reference. While the job is off, the notice stays in draft |
| `accountRetentionRunOn` | The day a scheduled run last deleted a made-up account (YYYY-MM-DD), no more than seven days before `accountsCheckedOn`. It counts for 90 days. After that the notice goes back to Draft until a new made-up account has been removed and a reviewed PR records it | A made-up account that was due is there before the scheduled run and gone after it, with `RETENTION_ERASE=1`. A green run in Cron Events isn't proof on its own. Write exactly these words and nothing else in `accountRetention`. Notes and saved pages go in the private record: "On project <reference> the scheduled run removed the made-up account". Day to day, the notice goes back to Draft by itself when the timer has not finished a run without problems for 13 and a half hours (two missed runs), and the timer watch on GitHub fails, because a timer that has stopped can't email support itself ([If the timer itself stops](../notices/NOTICES.md#if-the-timer-itself-stops)). Check that `TIMER_WATCH_URL` is set. Only a run with the timer's own key, `RETENTION_TIMER_SECRET`, counts. One started by hand does not |

## Payments

| Field | What it means | Where to check |
| --- | --- | --- |
| `paymentsCheckedOn` | Date the payment checks were made (YYYY-MM-DD) | Dated review notes |
| `paymentsCheckedBy` | Who carried out the payment checks | Reviewer sign-off in those notes |
| `agreements.stripe` | Evidence that Stripe's data agreement is accepted on our account | The account's agreements page, with its version and date |
| `transfers.stripe` | Where payment data goes and what safeguards apply | Stripe processing terms, subprocessors and account settings |
| `paymentRecordRetention` | How payment records would be removed after six years | Documented payment record deletion plan |
| `stripeWords` | Public words: where Stripe handles payment information and what protects it | Written from the same evidence |

The public words for Cloudflare, Supabase and Resend are in `PROVIDER_WORDS`. If the evidence doesn't support them, change the words first.
Write `supportInboxWords` and `stripeWords` as whole public sentences, giving destinations outside the UK and the applicable safeguards.
If the information can also go to countries you don't name, say what protects it there too.
Say UK only where the evidence supports it. Keep private evidence out of the public repository.
After Ben checks the live settings, submit each whole part in one reviewed PR.
See the [launch checklist](SUBSCRIPTIONS.md) for the related checks.
