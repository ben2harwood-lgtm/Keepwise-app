# Privacy provider record

Run `node scripts/provider-record-status.mjs` from the repository root to see which fields are blank.
The command reads [the record](../../lib/privacy-verification.ts) and this guide. It prints no recorded values
and makes no changes. It exits with code 1 for an inconsistent record and 0 for an empty or complete one.

At the initial check, **all ten text fields and the separate retention number were blank**.
The record is **all-or-nothing**. An empty record keeps the notice in draft. A partial record fails the
consistency check. Even with every field present, the date must match `YYYY-MM-DD` and the number of days
must be a non-negative safe integer. A complete record alone does not approve the notice or a launch.

## Ten text fields

| Field | What it means | Where to check |
| --- | --- | --- |
| `checkedOn` | Date the live checks were made (YYYY-MM-DD) | Dated review notes |
| `checkedBy` | Who carried out the checks | Reviewer sign-off in those notes |
| `cloudflareLogsOff` | Evidence that request logging and all log exports are off | Live site settings for Workers Logs, Logpush and other exports |
| `cloudflareRetentionTerms` | Which terms cover how long Cloudflare keeps request data | Applicable Cloudflare contract and request data retention terms |
| `transfers.cloudflare` | Where site request data goes and what safeguards apply | Cloudflare processing terms, subprocessors and site settings |
| `transfers.stripe` | Where payment data goes and what safeguards apply | Stripe processing terms, subprocessors and account settings |
| `transfers.databaseAndSignIn` | Where account and sign-in data goes and what safeguards apply | Database and sign-in service regions and processing agreements |
| `transfers.emailSender` | Where email data goes and what safeguards apply | Sending service settings, processing terms and subprocessors |
| `accountRetention` | How automatic account deletion follows the notice's retention rule | Live job schedule, erase settings and run history checked against the notice |
| `paymentRecordRetention` | How payment records would be removed after six years | Documented payment record deletion plan |

## Required number

| Field | What it means | Where to check |
| --- | --- | --- |
| `cloudflareRetentionDays` | Maximum number of days Cloudflare keeps request data | The same retention terms, checked against the notice |

Use public wording for each transfer, giving destinations outside the UK and the applicable safeguards.
Say UK only where the evidence supports it. Keep private evidence out of the public repository.
After Ben checks the live settings, submit the whole record together in one reviewed PR.
See the [launch checklist](SUBSCRIPTIONS.md) for the related checks.
