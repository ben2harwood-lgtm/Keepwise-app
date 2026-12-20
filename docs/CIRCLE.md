# Circle • internal rehearsal, exceptions and working DPIA note

**Owner for all exceptions, disputes, data requests and safeguarding reports is Ben, hello@keepwise.uk.**
Use fictional adult accounts only. Keep invitation URLs, email addresses and screenshots out of tickets, analytics and logs.
Circle is not a monitoring product. No child data is held. Each adult opts in themselves.

## Switches

| Switch | Default | Effect |
| --- | --- | --- |
| `CIRCLE_TEST_ADULTS` | unset | Named fictional logins for the internal test. Unset closes /circle (404) and every Circle action. Development and tests only; never production, the free site (R0) or a preview. |
| `CIRCLE_PHASE2` | `0` (off) | Exactly `1` replaces the phase 1 page with phase 2, on top of every phase 1 gate. Listed in `.env.example`. Read in `lib/circle/entitlement.ts` (`circle2Enabled`). |

Neither switch makes anything buyable. `PLUS_ON_SALE` stays unset, no price or buy link appears on /circle, and no plan
grants Circle. /circle stays off the launch list, sitemap, robots allow-list and navigation, and is noindex.

## Phase 2: what it does (KW-CIRCLE2)

- **Circle.** One payer (their own current paid membership, not shared, and never a gift alone) starts a Circle. An adult
  who pays for their own current membership may start one even while a gift also covers them: refusing a paying customer
  is a complaints risk, so this follows the coordinator's request (mirroring PR 316's Family Plus rule). The database decides who
  may start one (`kw_circle2_can_start`: an open window on the adult's own subscription, not already in a Circle or a phase 1
  pair); the page offers "Start a Circle" only when the database reports `canStart`, so a one-off purchaser is not offered
  it, and a refused start says why (claim CLM-1314, pending Ben). Up to 4 households and
  8 adults including the payer. Each adult is one account, numbered by seat (Adult 1 to 8) and placed in a household
  (A to D) by the payer. No names, emails or relationships are shown to anyone.
- **Joining.** The payer creates a personal link per seat. It lasts 24 hours and the first other signed-in tester who
  ticks consent takes the seat. Only the token's digest reaches the database. Pending links count towards the caps.
- **Shared plan.** The payer picks shared actions (fixed list) everyone sees, and each adult's own tasks (fixed list).
- **Practices (drills).** The payer schedules a fixed practice for an adult on a date inside the paid period (at most
  12 upcoming each). It appears on that adult's own Circle page. An email reminder is sent the day before and on the day
  only if that adult switched reminders on for themselves (off by default). The email names no practice, plan, adult or
  household. `lib/circle/reminders.ts` uses the existing `EmailSender` and runs inside Team 12's daily notices run
  (`POST /api/ops/notices`, mode `send` only, not the confirmations or cancellations runs). It goes after every
  notice and only uses what is left of the daily cap (`DEFAULT_DAILY_CAP`); anything over the cap is released for a later run
  that UK day. It never runs while `CIRCLE_PHASE2` is off and never in production (`circle2Enabled()`). Each email carries the
  same signed one-click unsubscribe as the opt-in notices (`List-Unsubscribe` header and a "Stop Circle reminders" link,
  kind `circle` in `lib/notices/tokens.ts`); it switches only that adult's Circle reminders off. Without
  `NOTICES_TOKEN_SECRET` no reminder is sent, the same rule as the opt-in notices. Each send is claimed in the notices'
  send ledger (`notice_sends`, kind `circle_drill`, via `kw_circle2_reminder_claim`) and finished with `kwn_finish`, as the
  notices' own sends are: an accepted send is written to `notice_deliveries`, which the daily cap counts, so later runs
  that day (confirmation retries, the payment webhook's quick runs) see Circle sends. A provider refusal is recorded as
  failed and an unanswered send as unknown, then released for a retry under the same ledger row that UK day.
  Each scheduled date has its own random reminder ID. The ledger and provider reuse it for retries. A batch claim
  expires after 15 minutes. A later run can reclaim it with a new lease token, and a recorded success blocks resending.
  On the due date only the due-day reminder is eligible, even if the previous day's run was interrupted.
- **"I checked this".** Any adult records a fixed check name with today's UK date. Only they see their check-ins.
- **Leaving.** Any adult leaves at once. Nothing records who left or why; others see only the counts change. The payer
  can remove an adult or end the Circle for everyone. Ending asks first ("End this Circle?", then "Yes, end it" or
  "Keep it"); the server action and database still decide.

### Data stored (all in `supabase/migrations/kw_circle.sql`, service role only, row level security on, no direct grants)

| Table | Holds |
| --- | --- |
| `kw_circle2_groups` | payer account reference, paid window start and end, shared action keys |
| `kw_circle2_members` | account reference, circle, seat 1–8, household 1–4, own task keys, reminders on/off, joined time |
| `kw_circle2_invites` | SHA-256 digest of the link token, circle, seat, household, expiry |
| `kw_circle2_drills` | adult reference, practice key, date, latest reminder date, ID, state (none, claimed, sent), lease token and claim time |
| `kw_circle2_checkins` | adult reference, check key, UK date |

No free text, names, emails, child details, messages, photos, locations or device data. Check constraints refuse any key
not on the fixed lists in `lib/circle/phase2.ts`. The reminder run reads the adult's existing `users.email` at send time
only; it is not copied into Circle tables.

Outside the Circle tables, each reminder sent leaves one row in Team 12's send ledger (`notice_sends`, kind
`circle_drill`, key `circle-drill:<reminder id>`, the adult's account reference, attempts and times) and, once accepted,
a `notice_deliveries` row (provider id and times). This is what lets the daily cap count Circle sends. It holds no email,
practice name, plan or household, stays after the practice or the Circle is deleted (deleting it would undercount that
day's sends), and cascades on account erasure like every notice. It does show the service that the account received a
Circle reminder; see the DPIA note.

### Who can read what (`kw_circle2_view`)

- **Every adult:** the shared plan, their own tasks, their own practices, their own check-ins, their seat and household,
  and the number of adults and households.
- **The payer, in addition:** each seat's household and state (joined or link pending), the tasks they set and the
  practices they scheduled. Never other adults' check-ins, reminder settings, emails or account references.
- **Nobody:** why anyone left, a history of members, or any other adult's check-ins.
- **Service:** the server action calls one RPC (`kw_circle2`) after the flag, same-origin, sign-in and tester checks.

### Retention

- Links: 24 hours, then deleted.
- Practices: deleted 30 days after their date. Check-ins: deleted after one year.
- Payer's paid period ends naturally: 14 days of read-only grace (leaving still works), then the whole Circle is deleted.
- Refund, early end or a new purchase replacing the window: the Circle is deleted at once.
- Renewal of the same subscription extends the Circle.

### Deletion paths

| Path | What is deleted |
| --- | --- |
| Adult leaves | their member row, tasks, practices and check-ins, at once |
| Payer removes an adult | the same, for that adult |
| Payer ends the Circle | the whole Circle for everyone; every account stays |
| Payer's period ends | everything after 14 days of grace; at once on refund or early end |
| Account erasure (`kwe_erase_account`) | cascades from `users`: a payer's whole Circle, or an adult's own rows |
| New link for a seat | the old account's member rows and any pending link for that seat |

## Phase 2 exceptions

| Situation | What happens and what Ben handles |
| --- | --- |
| Payer removes an adult | Seat freed at once with that adult's rows. The adult sees "No Circle" on refresh. No reason recorded. |
| Adult leaves | Immediate. Others see only the counts change. Never infer or ask why. |
| Payer's subscription ends | Read-only grace for 14 days, then dark. Refund or early end: dark at once. A new purchase does not revive it. |
| Account erasure | Cascades as above. Verify on a fresh read without revealing the other adults' details. |
| Lost phone, same login | Sign in on the new device; nothing else changes. |
| New login or lost account | The payer uses "New link for this seat": the old account leaves, the seat and household are kept, a fresh link is made. |
| Divorce, separation or safeguarding exit | Any adult can leave at once without notifying others beyond the member count changing. No read-back of who left or why. Handle requests privately, never confirm another person's membership, pause new invitations for the affected Circle on request, refer safeguarding reports straight to Ben. |
| Suspected child access or coercion | Stop the rehearsal for the affected Circle, keep the report private and refer it to Ben. |
| Phase 1 pair exists | A phase 1 participant cannot start or join a phase 2 Circle. |

## Phase 2 test checklist

- [ ] `CIRCLE_PHASE2` unset or not exactly `1`: phase 1 page, every phase 2 call refused (tests/circle2.test.ts).
- [ ] Production, R0, preview or no testers: /circle 404 (tests/circle2.test.ts, tests/circle.test.ts).
- [ ] Caps: 4 households, 8 adults, counting pending links; database trigger backstop (tests-db/circle2.test.ts).
- [ ] Concurrent acceptance of one link: one joins (tests-db/circle2.test.ts).
- [ ] Visibility: adults see shared plan and own data only; payer sees seats, never check-ins (tests-db, view tests).
- [ ] Fixed keys only, dates inside the paid period, no free text (tests-db/circle2.test.ts, tests/circle2.test.ts).
- [ ] Exceptions: remove, leave, payer ends, grace then dark, refund, erasure (payer and adult), re-invite at cap.
- [ ] Reminders: only opted-in adults, once per practice on each of the two UK dates, none in grace, nothing about the plan in the email, sent only from the
      daily send run with the switch on, inside the cap, with a working one-click unsubscribe (tests/circle2.test.ts).
- [ ] Reminder sends recorded in `notice_sends`/`notice_deliveries` and counted by the daily cap on later runs that day,
      failures recorded as failed or unknown and retried under the same row, abandoned claims recoverable after
      15 minutes (tests-db/circle2.test.ts).
- [ ] Start offered only to an adult the database would accept; a one-off buyer is refused with a clear message
      (tests-db/circle2.test.ts, tests/circle2.test.ts, tests/circle2-view.test.tsx).
- [ ] Ending the Circle needs a second, labelled "Yes, end it" (tests/circle2-view.test.tsx).
- [ ] Migration applies twice without change.
- [x] Manual: 375 and 1280 pixels, keyboard only (18 Dec 2026, local stack, fictional logins; screenshots outside the
      repo in kw-astra/reviews/walk). Start, plan, invite to Household B, join, reminders on, check-in, schedule,
      leave and end all worked; no horizontal scroll, every field labelled, visible focus in order, no console errors;
      the production build returns 404 for /circle even with the switch and testers set. Fixed: a background refresh
      (window focus, timer) no longer disables the controls, which swallowed the first click after returning to the
      page; each "I checked this" and "Undo" button now names its check for screen readers. Still manual: a real
      screen reader pass. Fixed after the walk: "Start a Circle" is offered only when the database would accept it (a
      one-off purchaser is not offered it, and a refused start says why); ending the Circle asks for confirmation;
      reminder sends are counted in the delivery ledger (tests-db/circle2.test.ts, tests/circle2*.test.ts*).

## Tester script (local only, fictional data)

1. Start an isolated local stack with `CIRCLE_TEST_ADULTS` listing three to five fictional `@example.test` logins and
   `CIRCLE_PHASE2=1` in both the stack and development server environments. Keep charging off and `PLUS_ON_SALE` unset.
2. Give one login a synthetic, confirmed, open subscription. Sign in as that payer in one browser profile and start a Circle.
3. Choose shared actions and your own tasks. Invite one adult into Household B. Copy the link.
4. In a second profile, sign in as another tester, open the link, tick consent and join. Check you see the shared plan,
   your own tasks and only the counts of others.
5. As the payer, set that adult's tasks and schedule a practice for tomorrow. As the adult, switch reminders on, record
   a check-in, then undo it. Confirm the payer cannot see the check-in.
6. With `NOTICES_TOKEN_SECRET`, `NOTICES_JOB_SECRET` and the local outbox sender set, call `POST /api/ops/notices` with
   `{"mode":"send"}`; confirm the outbox email names nothing from the plan, then open its "Stop Circle reminders" link,
   press the button and confirm reminders show as off on the Circle page.
7. Use "New link for this seat", join from a third login, and confirm the second login now sees "No Circle".
8. Leave as an adult; confirm the payer sees only the counts change. End the Circle as the payer.
9. End the synthetic subscription and confirm grace; move its end 15 days back and confirm the Circle is gone.
10. Erase each account in separate runs and confirm the others survive. Record results only. Unset both switches after.

`npm run test:db -- tests-db/circle2.test.ts` runs the database rules on a machine with PostgreSQL loopback support.

## Phase 2 DPIA working note (update)

The purpose stays coordinating adults across households without exposing any household's own map, roster or child
details. Phase 2 adds server-held relationship metadata for up to 8 adults: seats, households, fixed task and practice
keys, practice dates and check-in dates. Unlike phase 1, the plan is not end-to-end encrypted: practices and reminders
are scheduled by the server, so it must read dates and keys. Content is limited to fixed keys, so no free text can be
stored. Residual risks: membership itself reveals a family association; the payer sees seats and households; an
adult under pressure may be asked to show their screen; reminder emails reveal Circle membership to anyone reading the
inbox; a shared device; stale open pages (refreshed on focus and every minute); the send ledger row each reminder leaves
shows the service that the account received a Circle reminder, kept like other notice rows until account erasure. Mitigations: unilateral immediate
leave with no record, counts-only view for non-payers, check-ins private to each adult, reminders off by default and
contentless, grace then deletion, erasure cascade.

Before any release Ben must: complete the DPIA and child-access check, approve the claims CLM-1300 to CLM-1314,
decide whether the plan should be end-to-end encrypted, approve reminder wording and the stop routes (switch off on the
Circle page, or the one-click link in each email), confirm with Team 12 that Circle reminders may share the daily cap
and the send ledger (they go last, and each send is now recorded in `notice_sends`/`notice_deliveries` under kind
`circle_drill`, which widens that table's kind check from the Circle migration), decide grace length and the new-purchase rule, and require separate second-model Tier 2 review.
No customer entitlement follows.

## Phase 1: what the test does

One payer offers fixed actions to one other adult. Each account represents one household. Do not link
either adult’s existing household map or roster. There is no grant of library or Plus access. The guest
uses ordinary adult sign-in and keeps that account when sharing ends. Signing in does not accept a link.
Both participants must opt in. Only the payer shares the link. No relative address is collected for an invitation.
No Circle email, marketing, shared completion record, message, photo or location is supported.

An invitation lasts up to 24 hours. The first other eligible adult who consents with the link takes the slot.
Possession does not establish who sent it. Confirm the intended recipient separately before sharing.
The fragment contains a one-use token and an independent encryption key. Only the token goes to the
server action. The database gets its digest and a padded encrypted assignment. Acceptance drops the digest.
The guest needs the original link **and** their own signed-in account to reopen assignments.
The payer sees pending or joined and their own fixed actions. Choices of what to display and completion
ticks stay on the current page. A reload clears them.

Both adults can end sharing at /circle without the key. The pair, invitation and encrypted assignment
are deleted together. Account erasure cascades for either party. The test ends no later than the original
paid period, even on renewal. Each operation rechecks the payer’s own subscription window, including
refunds and early endings. Expired rows are purged on the next Circle operation. An open page refreshes
on focus, manual refresh and once a minute while visible. Previously viewed material, the sender’s
copy of a link and clipboard or downloaded copies cannot be recalled.

## Phase 1 exceptions

| Situation | What Ben handles |
| --- | --- |
| Lost phone, leaked link or wrong recipient | Verify the reporting adult through the existing account process. Cancel a pending link or end the pair. Address lost account access separately. Never ask for the key. Use a fresh invitation only after both agree. |
| Separated parents or disputed authority | Handle each adult’s request privately. Do not confirm another person’s identity, membership or activity. Support unilateral removal. Pause any new connection pending resolution. |
| Removed adult or ended membership | Check the pair is absent on a fresh read and the free login still works. Never restore from an old link or infer why the other adult left. |
| Access, correction or erasure request | Verify the requester. Help them inspect their role and reference, view their own actions with their link, remove the plan or use the account process. Check deletion without revealing the other adult’s details. The account download alone does not include the encrypted plan. |
| Suspected child access, coercion or safeguarding report | Stop the rehearsal for the affected pair, keep the report private and refer it directly to Ben. Do not request child messages or contact the other adult. Ben decides the safeguarding response and whether testing can resume. |

## Phase 1 rehearsal checklist

- Keep charging off, Plus unset and all wider preview switches off. Use an isolated local stack with
  CIRCLE_TEST_ADULTS set to the two comma-separated fictional login addresses in both stack and development
  server environments. The migration is deliberately absent from the hosted install list.
  Use a synthetic, confirmed and already open subscription for one login and no purchase for the second.
- Run `npm run test:db -- tests-db/circle.test.ts` on a machine with PostgreSQL loopback support.
  Run `node scripts/circle-walk.mjs` for the offline component walk with simulated responses.
- On an authorised local /circle build, repeat at 375 and 1280 pixels in separate browser profiles.
  Check signed-out and unlisted users, personal delivery, free login via the local outbox, explicit
  consent, replay, wrong account and concurrent acceptance. Inspect the network for absence of the
  key, visible actions, ticks and analytics. Check each role sees only its own list. Leave, remove,
  try reopening the old link, erase each account in separate runs and end the paid window.
  Verify the other login survives. Record only results.
- Unset CIRCLE_TEST_ADULTS and verify the page and server action are closed. Do not use real data or deploy.

## Phase 1 DPIA working note and launch holds

The purpose is to coordinate two adults without exposing their households. Relationship metadata can
itself reveal a family association. The service can see both user references, the plan reference,
membership window, pending digest and expiry, plus ciphertext and IV. No child record is required.
Residual risks include forwarding, a shared device, coercion, stale open pages, retained links and
delayed expiry cleanup. Adult self-declaration and a tester list do not establish age or authority.

Before launch Ben must complete the DPIA and child-access check, assess link and shared-device risks,
agree retention and deletion when idle or disabled, and approve the privacy notice, access/export
handling, consent wording and any claims. Rehearse disputed access, removal and account erasure.
Require separate Codex then Astra Tier 2 review. No customer entitlement follows from this test.

Before Circle 2, run a separate concept test showing Circle and counting £199 choices. No measurement
is included here.
