# Circle phase 1 • internal rehearsal and exceptions

**Owner for all exceptions, disputes, data requests and safeguarding reports is Ben, hello@keepwise.uk.**
Use fictional adult accounts only. Keep invitation URLs, keys, email addresses and screenshots out of tickets, analytics and logs.

## What the test does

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

## Exceptions

| Situation | What Ben handles |
| --- | --- |
| Lost phone, leaked link or wrong recipient | Verify the reporting adult through the existing account process. Cancel a pending link or end the pair. Address lost account access separately. Never ask for the key. Use a fresh invitation only after both agree. |
| Separated parents or disputed authority | Handle each adult’s request privately. Do not confirm another person’s identity, membership or activity. Support unilateral removal. Pause any new connection pending resolution. |
| Removed adult or ended membership | Check the pair is absent on a fresh read and the free login still works. Never restore from an old link or infer why the other adult left. |
| Access, correction or erasure request | Verify the requester. Help them inspect their role and reference, view their own actions with their link, remove the plan or use the account process. Check deletion without revealing the other adult’s details. The account download alone does not include the encrypted plan. |
| Suspected child access, coercion or safeguarding report | Stop the rehearsal for the affected pair, keep the report private and refer it directly to Ben. Do not request child messages or contact the other adult. Ben decides the safeguarding response and whether testing can resume. |

## Rehearsal checklist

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

## DPIA working note and launch holds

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
