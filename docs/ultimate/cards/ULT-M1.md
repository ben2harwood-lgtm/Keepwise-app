# ULT-M1 — Reconcile parked complete changes and account erasure

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/m1`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: reconcile then residual only. Delivery IDs: KW006.

Reconcile full parked commits 831bfe3ed6caddb67c474f0e65b1801dad90e88d (including d33185953198ab296b9ece67039435f2656e1313), de246add07e0c9e1e4301d7ab8f5954d03e773bd, bb94bb67c91914963949b522b8837051cfa4fbb8 and 613c438032ecfec64da2533933888e27746fb2ae against current code plus the dashboard; never cherry-pick blindly or rebuild. Coordinator pins the complete reconciliation diff and each preserved/superseded/held disposition before construction.

M1 owns the complete parked confirmation pair in the same merge: `lib/billing/confirmation.ts`, `tests/billing-confirmation.test.ts`, `tests/helpers/fake-confirmation-sender.ts` and its `tests-db/local-stack.test.ts` coverage. The absent implementation and importing test cannot be split across M1/M2. Reuse fake-only sender injection and committed-event checks; no production sender or renewal-confirmation claim. M1 must typecheck and run the actual confirmation tests and fresh-database cases at its own checkpoint before M2 starts; M1 must be independently testable without any M2 implementation.

Explicit erasure migration registration: `scripts/local-stack/config.mjs` owns the SQL_FILES list. Register `supabase/migrations/kwe_account_erasure.sql` in order after its prerequisites, retaining the current grants migration, so a fresh synthetic database has the erasure RPC. Reconcile the full erasure routes/migration/stand-in/rehearsal and tests, not only the parked tip.

Trace d331859's callback recovery into the present shared `lib/auth/complete.ts`: both `app/auth/callback/route.ts` and `app/auth/code/route.ts` call completeSignIn. Preserve verified email/nonce/session semantics and pending-deletion recovery on both paths. A fresh verified sign-in for a pending erasure must reach retry without recreating the adult or membership; clear normal session/flow/email cookies as appropriate, issue only the scoped erasure receipt, and never claim completion on provider failure. Keep receipt and still-verified unlinked-session retries. M1 temporarily owns only `lib/auth/complete.ts` and `app/auth/callback/route.ts` for this reconciliation; the code route and other auth files are read-only consumers unless separately amended. Any conflicting required interface returns to its lane-exclusive owner before freeze.

Serial transfers, effective only after M1 merges and the coordinator records its exact pin and closed writer: confirmation implementation/unit test/helper and `lib/billing/fulfilment.ts` pass from M1 to M2; shared completion and callback pass from M1 to M3 after M2 merges. M2/M3 grants exclude these paths until then. M1 retains the shared database test, migration, erasure and local-stack files. Later consumers request changes to those retained files serially from M1; no two simultaneous writers. M1's temporary fulfilment write is only the parked late-event/erased-binding reconciliation, with `tests/billing-webhook.test.ts` reserved solely to M1.

Parked member-home refund lines from KW-CONVERGE are already preserved by FIN-00 and read-only. Parked `lib/launch.ts` remains prohibited; no switch-on. The parked LibraryLocked link and HOSTED_SETUP_NOTES change are read-only disposition inputs, not extra grants; any still-required gap outside these roots stops for a named coordinator amendment. FIN-00 maps this work only and implements none of this lane.

Dependencies (merged, pinned and relevant interface frozen): FIN-00. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `app/api/account/`
- `app/auth/delete-account/`
- `app/account/delete/`
- `lib/account-erasure.ts`
- `lib/billing/confirmation.ts` (M1 until merge; then M2)
- `lib/billing/fulfilment.ts` (M1 parked reconciliation until merge; then M2)
- `lib/auth/complete.ts` (M1 until merge; then M3 after M2)
- `app/auth/callback/route.ts` (M1 until merge; then M3 after M2)
- `tests/billing-webhook.test.ts`
- `supabase/migrations/`
- `scripts/local-stack/config.mjs`
- `scripts/local-stack/stand-in.mjs`
- `scripts/local-stack/renewal-rehearsal.mjs`
- `docs/launch/LOCAL_RUN.md`
- `tests-db/local-stack.test.ts`
- `tests/account-erasure.test.tsx`
- `tests/billing-confirmation.test.ts`
- `tests/renewal-rehearsal.test.ts`
- `tests/helpers/fake-confirmation-sender.ts`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-ult-m1/`
- `docs/ultimate/ledger/ULT-M1.md`
- `docs/ultimate/later/ULT-M1.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `app/api/account/export/route.ts`
- `app/api/account/refund/route.ts`
- `supabase/migrations/kw002_core_contracts.sql`
- `supabase/migrations/kw005_billing_events.sql`
- `supabase/migrations/kwa8_intent_amount.sql`
- `supabase/migrations/kwa8b_billing_mode.sql`
- `supabase/migrations/kwa8d_membership_renewal.sql`
- `supabase/migrations/kwa8e_account_data_api_grants.sql`
- `scripts/local-stack/stand-in.mjs`
- `docs/launch/LOCAL_RUN.md`
- `tests-db/local-stack.test.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW006 **Data and account controls** | Provide export, account recovery, deletion, sharing controls and usable cancellation. | Build; W09; R3 | A customer can manage access and their data without founder intervention. |

## Reuse and implementation/import evidence

- `app/api/account/export/route.ts`: exports `dynamic`, `GET`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/db`, `../../../../lib/billing/account`.
- `app/api/account/refund/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/billing/account`, `../../../../lib/billing/local`, `../../../../lib/db`.
- `scripts/local-stack/stand-in.mjs`: exports `createStandIn`; imports `./config.mjs`, `node:crypto`, `node:fs/promises`, `./made-up-event.mjs`, `node:path`.
- `tests-db/local-stack.test.ts`: imports `vitest`, `node:crypto`, `node:child_process`, `node:net`, `node:path`, `node:util`, `next/server`, `@supabase/supabase-js`.

## Existing read-only check evidence

- `tests/account-routes.test.ts`: denies cross-origin and unauthenticated refund and export calls before purchase lookup; a browser purchase ID never selects someone else; rejects extra and repeated fields, reports an expired window, and confirms only explicit confirmation. Not rerun by FIN-00.
- `tests/account.test.ts`: includes day 14, denies future captures, refunds and the next millisecond; requires development, explicit off mode, the stand-in key and exact loopback URL; allows exact account APIs and partner roots without opening held route families. Not rerun by FIN-00.
- `tests/local-stack-events.test.ts`: the command line reads the membership price from the one setting; the SQL files exist, in order, and the last word on amounts is a bound, not a price; the app passes its own price when it creates an intent. Not rerun by FIN-00.
