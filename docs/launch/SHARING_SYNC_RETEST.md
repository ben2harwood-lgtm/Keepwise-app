# Sharing and sync retest (Tier 2)

Run `npx vitest run --maxWorkers=1 --minWorkers=1 tests/sync/sharing-retest.test.ts`.

| Case | What the test checks |
| --- | --- |
| Failed upload | A 503 leaves the local check and previous sync base intact. The retry sends the check in the encrypted record and clears the outstanding send once accepted. |
| Legacy identities | A local check and a remote phone edit for the same untagged child survive together. The upgraded upload, local plan and sync base agree on distinct person tags. |
| Replacement child | A child of the same age band reusing `p2` inherits no checks, history or programme progress. The unrelated router check survives locally and in the upload. |
| Cleared data | Clearing after a lost reply removes the plan, progress and saved sync copies. Opening Sharing and retrying sync make no requests, even after a fresh plan is saved. |
| Second device | Two isolated stores exchange a join code and matching check digits. Pending approval and a wrong confirmation leave the private plan intact. The first confirmed download replaces it without uploading private data, then allows viewer selection. |

The tests use the sync client, Web Crypto and request validator with in-memory browser storage and stubbed API responses. PostgreSQL and a walk on two real browsers remain separate checks. Sharing stays closed.
