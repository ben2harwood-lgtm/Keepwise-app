# ULT-M1 ledger — reconcile parked complete changes and account erasure (KW006)

Builder: Claude (build thread), 5 December 2026. Base: `ultimate` at `d41afb4`. **Tier 2** (money, sign-in, account deletion): green CI plus a Codex review before merge; the card also asks for two independent technical checks on money and sign-in work.

## Reconciliation, commit by commit

| Parked commit | Disposition |
|---|---|
| `d331859` erase own account (incl. in `831bfe3`'s base) | **Preserved** as its own commit, with these reconciliations: callback recovery moved from the old inline callback into the shared `lib/auth/complete.ts`, so both `/auth/callback` and `/auth/code` resume a pending erasure (verified email and nonce checks unchanged; clears session, flow and email cookies; issues only the scoped erasure receipt). `lib/launch.ts` change **held** (card: prohibited; release owner lane S2 adds `/account/delete`). `app/library/page.tsx` and `components/LibraryLocked.tsx` delete links **held** (FIN-00 dashboard and a 404 link while dark); the account page link goes with the release. `docs/launch/HOSTED_SETUP_NOTES.md` change **held** (S2 file). Migration registered after `kwa8e_account_data_api_grants.sql` in `scripts/local-stack/config.mjs`. |
| `831bfe3` erasure after proven terminal unpaid checkouts | **Preserved** (`nativeTerminalUnpaid` already on `ultimate`). |
| `de246ad` fake-only purchase and refund confirmations | **Preserved** complete pair: `lib/billing/confirmation.ts`, `tests/billing-confirmation.test.ts`, `tests/helpers/fake-confirmation-sender.ts`, database coverage. No production sender. |
| `bb94bb6` member-home refund link | **Already preserved** by FIN-00; not re-applied. |
| `613c438` synthetic expiry and renewal rehearsal | **Preserved**: `scripts/local-stack/renewal-rehearsal.mjs`, tests, LOCAL_RUN notes. |

## Fixes needed against current code

- `kwe_account_erasure.sql`: after `kwa8e` (fresh hosted projects grant no table privileges), the erasure function running as `service_role` lacked DELETE on `users`, `subscriptions` and `events`. Granted exactly those. Without this, 7 erasure database tests failed with 42501.
- `/account/delete` page: Next 16 async `cookies()` and `searchParams`.
- `/auth/delete-account`: also clears the email cookie on success.
- Tests: the parked launch-list assertion now asserts the page stays switched off until its release; database test uses the current two-cookie sign-in.

## Checks run (local, 5 Dec)

- `tsc --noEmit` pass; content lint pass
- `vitest run` (unit): 123 files, 1965 tests pass
- `vitest run --config vitest.db.config.ts` (embedded PostgreSQL, synthetic stand-in): **41 of 41 pass**, including erasure, rollback, late refund/paid notices, pending-erasure sign-in recovery, confirmations and the renewal rehearsal

## Holds and transfers

- Release of `/account/delete` and links to it: lane S2 (launch list) with M4 (account page).
- Serial transfers after merge, per card: `lib/billing/confirmation.ts`, its test/helper and `lib/billing/fulfilment.ts` pass to M2; `lib/auth/complete.ts` and callback pass to M3 after M2.
- Real provider deletion, real email and hosted rehearsal remain G-PROVIDER / M0-HOST gates.

## Codex review fix (5 Dec)

- Pending-erasure recovery now rebinds the job to the receipt it issues (`update kwe_erasure_jobs set receipt_hash` for the verified subject), so a lost cookie or a rotated `SUPABASE_SERVICE_ROLE_KEY` cannot strand the deletion. The database test now creates the job with an unrelated hash and finishes erasure with the receipt from the recovery sign-in. The local stand-in answers that one update shape. Database suite: 41 of 41 pass.
