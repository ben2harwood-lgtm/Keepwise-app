# ULT-M2 — Versioned offers, purchases and entitlements

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/m2`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: shared/gate scope.

Serial lane. Purchased terms cannot change retrospectively. Existing auth/account/erasure changes requested from their exclusive provider. No price changes, live key/provider calls or activation. M1 must merge the complete parked confirmation implementation/test/helper pair and erasure late-event fulfilment changes before this checkpoint. Only after that exact pin and closed M1 writer, receive serial ownership of lib/billing/confirmation.ts, tests/billing-confirmation.test.ts, tests/helpers/fake-confirmation-sender.ts and lib/billing/fulfilment.ts. Do not defer the missing confirmation implementation to M2. Preserve M1 tests and pending-erasure/late-event behaviour; request shared database/migration/test changes from M1 serially.

Dependencies (merged, pinned and relevant interface frozen): ULT-M1. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `lib/billing/` (confirmation.ts and fulfilment.ts excluded until the recorded M1→M2 transfer)
- `tests/billing-confirmation.test.ts` (after M1→M2 transfer only)
- `tests/helpers/fake-confirmation-sender.ts` (after M1→M2 transfer only)
- `lib/membership.ts`
- `app/api/billing/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-ult-m2/`
- `docs/ultimate/ledger/ULT-M2.md`
- `docs/ultimate/later/ULT-M2.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `lib/billing/account.ts`
- `lib/billing/fulfilment.ts`
- `lib/billing/local.ts`
- `lib/billing/refund.ts`
- `lib/billing/standing.ts`
- `lib/billing/stripe-api-version.mjs`
- `lib/membership.ts`
- `app/api/billing/checkout/route.ts`
- `app/api/billing/local/route.ts`
- `app/api/billing/webhook/route.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

Apply the complete Part B shared contracts, data/security and release-acceptance requirements relevant to the precise mechanism above.

## Reuse and implementation/import evidence

- `lib/billing/account.ts`: exports `AccountPurchase`, `accountPurchases`, `refundEligible`; imports `@supabase/supabase-js`, `../access`.
- `lib/billing/fulfilment.ts`: exports `BILLING_KINDS`, `BillingEvent`, `parseBillingEvent`, `eventHash`, `verifyBillingSignature`, `readBillingBody`, `persistBillingEvent`, `StripeConfig`; imports `node:crypto`, `@supabase/supabase-js`, `../checkout`, `../membership`, `./stripe-api-version.mjs`.
- `lib/billing/local.ts`: exports `localBillingUrl`, `localBillingRequest`; imports .
- `lib/billing/refund.ts`: exports `REFUND_DAYS`, `RefundablePurchase`, `refundablePurchase`, `refundMailto`; imports `@supabase/supabase-js`, `../access`, `../db`.
- `lib/billing/standing.ts`: exports `Standing`, `purchaseStanding`, `STANDING_WORDS`; imports `@supabase/supabase-js`, `../access`, `../db`, `./fulfilment`, `../membership`.
- `lib/billing/stripe-api-version.mjs`: exports `STRIPE_API_VERSION`; imports .
- `lib/membership.ts`: exports `RENEWAL_WINDOW_DAYS`, `membershipAccessDays`, `membershipEndsAt`, `accessOpen`, `renewalOpen`, `endDateWords`; imports .
- `app/api/billing/checkout/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/policy`, `../../../../lib/auth/session`, `../../../../lib/checkout`, `../../../../lib/db`, `../../../../lib/legal`, `../../../../lib/billing/fulfilment`.
- `app/api/billing/local/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/db`, `../../../../lib/legal`, `../../../../lib/billing/local`, `../../../../lib/checkout`, `../../../../lib/billing/account`.
- `app/api/billing/webhook/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/db`, `../../../../lib/billing/fulfilment`.

## Existing read-only check evidence

- `tests/billing-fulfilment.test.ts`: verifies raw bytes and delivery timestamp; rejects forgery and stale signature; accepts any matching native v1 signature, rejects duplicate timestamps and future delivery; accepts abandoned checkout without a payment but rejects null paid authority. Not rerun by FIN-00.
- `tests/billing-webhook.test.ts`: unconfigured/mixed key/off return 503 without network or persistence; verifies actual provider state and projects minimal private records to transactional RPC; rejects forgery, stale/future replay signatures, malformed/oversized body and custom header authority before I/O. Not rerun by FIN-00.
- `tests/membership-offer.test.tsx`: the price is one setting: 7900 pence, the same on renewal, shown as the setting says; pricing shows exactly one offer and one buy button, to /checkout/system; home and pricing carry the headline, the price from the setting, the boundary line and both links. Not rerun by FIN-00.
- `tests/membership-expiry.test.tsx`: reads only a whole number of days; anything else means unset; setting off: access never ends, however old the purchase, and nothing changes on the user; setting on: access ends that many days after payment. Not rerun by FIN-00.
