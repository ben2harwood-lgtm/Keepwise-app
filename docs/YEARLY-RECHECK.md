# KW-RECHECK: yearly re-check bundle (dark, Tier 2)

Built per pricing/family-plus-round3 (16 Dec 2026). **Dark:** behind `KEEPWISE_YEARLY_RECHECK`, default off, and off in
production whatever is set (`lib/recheck/flag.ts`, the Circle phase 1 rule). Not buyable, no price, no buy link, no
mention of Family Plus. Not on the launch list, sitemap, robots or navigation. It adds no page or route: the card sits on
`/library/household`, which keeps its own access check. All wording is in `lib/recheck/copy.ts` and registered as
claims CLM-1700 to CLM-1715, all `pending-ben`.

## What it does

Once a year after the household plan was made, and when a child moves age band or gets a new phone or device type, the
household page shows one card with four things to look at again:

1. the guided phone check (`/library/first-phone`);
2. the household plan's dates: the next family check-in and any age bands to confirm (reuses `checkInState` and
   `bandsToConfirm` in `lib/household/plan.ts`);
3. guides whose official source changed since the plan was made (the source watcher's open rechecks,
   `content/watch/rechecks.json`, published guides only);
4. the family agreement (`/library/family-agreement`).

The adult can press **Done for this year**, or **Stop these reminders** (one press: stops the card on this device and,
if it was on, the yearly email). The existing free re-check reminders (the calendar file on guides, the quarterly
check-in and its email, the yearly age-band check) are unchanged.

## Schedule (`lib/recheck/schedule.ts`)

- Yearly: on each anniversary of the plan's `madeOn` (29 February falls on 28 February in other years). Missed years
  give one bundle, not several.
- Age band: a child's `bandOn` after the last bundle, with a band different from the one recorded then (or none recorded).
  A yearly "still right?" confirmation with the same band does not trigger it.
- Device: a child's `swapped` (phone replaced) after the last bundle, or a device type not recorded at the last bundle.
  Adults' devices and apps do not trigger it.
- Never two bundles within 30 days (`RECHECK_WINDOW_DAYS`): a change inside the window waits until it ends.
- Days are `YYYY-MM-DD` strings on the adult's own calendar, added in UTC, so a clock change never moves a date.
- Worked out from the map every time, so edits, a deleted child or a reused person id cannot break it.

## Optional email

Default off. The adult ticks it on the card (server action `lib/recheck/actions.ts`, same-origin, signed-in member only,
needs a working sender). It uses the existing notices pipeline (`lib/notices/job.ts`): same sender and reply-to, the
same `notice_sends` ledger and `notice_deliveries` count against the 90-a-day cap, sent last after every other email,
opt-in retry rules (5 tries, the 23-hour window), and the same signed RFC 8058 one-click unsubscribe and
`/emails/unsubscribe` page. The job does not even query for it while the flag is off. The email says nothing about the
household.

Email schedule (`kwn_due_recheck`): on each UK-calendar anniversary of the opt-in, while the membership is open, once
per anniversary, never within 30 days of the last one sent. Unsubscribing clears the opt-in time; opting in again
starts a new series a year later.

## Data

| What | Where | Who reads it | Kept | Deleted by |
| --- | --- | --- | --- | --- |
| Day of the last finished bundle, stopped flag, each child's age band and device types copied from the household map at that time, by person id | This browser only, `localStorage` key `keepwise:yearly-recheck:v1` | Only this browser | Until changed | Removed the next time the household page loads (flag on) with no household in this browser; site-data settings |
| Opt-in time for the yearly email (`notice_choices.recheck_since`) | Database | The notices job (service role only) | While opted in | Unsubscribe link, unticking on the card, or account erasure (cascade) |
| Ledger rows for sent yearly emails (`notice_sends`, kind `recheck`; key is user id, opt-in day and year) | Database | The notices job and support | As other notice ledger rows | Account erasure (cascade) |

No names, free text, birthdays, schools or email addresses are stored by this feature. The job reads `users.email` at
send time, as for every notice.

## Database

`supabase/migrations/kwn_yearly_recheck.sql` (after `kwn_ack.sql`): adds `recheck_since`, the `recheck` notice kind,
`kwn_set_recheck`, `kwn_due_recheck`, and replaces `kwn_unsubscribe` and `kwn_claim` so `recheck` counts as an opt-in
email (check-in and radar behaviour unchanged). It is **not** in the hosted install list; the local stack applies it only
with `KEEPWISE_YEARLY_RECHECK=1`, as Circle does with `kw_circle.sql`. Tests: `tests-db/yearly-recheck.test.ts`.

## Before it goes to real families (Ben)

Approve or change the claims; decide which plan it belongs to and how it is described; add the SQL to the hosted list;
update the privacy notice (a new opt-in email and the device record); change the flag rule in `lib/recheck/flag.ts` to
allow production. Support: hello@keepwise.uk.
