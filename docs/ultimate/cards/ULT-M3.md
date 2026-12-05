# ULT-M3 — Adult identity boundaries and private state clearing

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/m3`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW004.

Serial lane. Explicit required integration file lib/member/browser.ts is owned only by FIN-SHELL: request its identity-clearing change, freeze, then verify every consumer. Test signed-out, account-switch, back/reload/restart and shared-profile limits. No cosmetic PIN. Preserve the M1-reconciled pending-deletion recovery in lib/auth/complete.ts and its callback/code consumers. M1 first owns complete.ts and app/auth/callback/route.ts for parked reconciliation; M3 receives them serially only after M1 then M2 merge and the coordinator records the transfer. Other auth paths remain lane-exclusive here; no concurrent M1/auth writer.

Inherited privacy hold: adult A signs out and adult B can see or export A's previous choices/progress from browser-wide storage. Server authorization alone does not fix this. FIN-SHELL is the sole browser/member-state writer; ULT-M3 supplies identity requirements and tests without writing those files. Before lifting the hold, require two synthetic adults in the same browser profile: A saves choices/progress, signs out, B signs in, then switch/back/reload/restart/export/restore and inspect retained storage, caches and downloaded/exported data. B must not see or export A's private state. Explain retained downloaded copies and shared-profile limits; no persistent-private claim until the protection boundary is designed and tested. A failing or absent check keeps the privacy/release hold. Consumer regressions and delta checks follow each provider correction.

Dependencies (merged, pinned and relevant interface frozen): ULT-M2, FIN-SHELL. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `lib/access.ts`
- `lib/auth/` (complete.ts excluded until M1→M3 serial transfer)
- `app/auth/callback/route.ts` (after M1→M3 transfer only)

Additional leaf-only evidence/test roots:

- `tests/ult/fin-ult-m3/`
- `docs/ultimate/ledger/ULT-M3.md`
- `docs/ultimate/later/ULT-M3.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `lib/access.ts`
- `lib/auth/complete.ts`
- `lib/auth/policy.ts`
- `lib/auth/session.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW004 **Private and shared spaces** | Separate each adult’s concerns from household tasks and explicitly shared information. | Build; W07; R3 | A family payer cannot inspect another adult’s private workspace. |

## Reuse and implementation/import evidence

- `lib/access.ts`: exports `AccessUser`, `hasLibraryAccess`, `hasCurrentEntitlement`, `getCurrentUser`; imports `./auth/session`, `./membership`.
- `lib/auth/complete.ts`: exports `SignInFailure`, `completeSignIn`; imports `next/server`, `@supabase/supabase-js`, `./session`, `./policy`.
- `lib/auth/policy.ts`: exports `SESSION_COOKIE`, `FLOW_COOKIE`, `EMAIL_COOKIE`, `FLOW_MAX_AGE`, `SESSION_MAX_AGE`, `AUTH_HEADERS`, `appOrigin`, `safeReturnPath`; imports `node:crypto`.
- `lib/auth/session.ts`: exports `VerifiedIdentity`, `PurchaseAccessRow`, `RenewalAccessRow`, `SubscriptionAccessRow`, `AdultSession`, `SessionIo`, `IdentityStore`, `authConfigured`; imports `@supabase/supabase-js`, `next/headers`, `next/cache`, `../db`, `../access`, `../household/contracts`, `./policy`, `../membership`.

## Existing read-only check evidence

- `tests/auth-session.test.ts`: aborts a hung Supabase logout and clears this browser; distinguishes absent, expired and malformed sessions without a provider call; never trusts forged future-expiry or admin claims in a cookie. Not rerun by FIN-00.
- `tests/auth-routes.test.ts`: requires adult self-attestation and a bounded email form; binds the return link to a short-lived HttpOnly nonce and never puts email in a redirect; does not report a sent request when configuration/provider is unavailable. Not rerun by FIN-00.
- `tests/account-view.test.ts`: does not describe a live self-service refund window or access period on a refunded account; labels a renewal receipt with its original purchase type and amount. Not rerun by FIN-00.
