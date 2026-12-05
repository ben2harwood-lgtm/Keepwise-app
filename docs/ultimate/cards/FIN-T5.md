# FIN-T5 — Fictional costs and manually confirmed subscription exits

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-t5`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW120.

No bank access, purchases or automatic cancellation; cost arithmetic and request versus confirmation require two checks.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/real-cost-lab/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-t5/`
- `docs/ultimate/ledger/FIN-T5.md`
- `docs/ultimate/later/FIN-T5.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/real-cost-lab/logic/cost.ts`
- `features/real-cost-lab/manifest.ts`
- `features/real-cost-lab/sources.ts`
- `features/real-cost-lab/state.ts`
- `features/real-cost-lab/ui/commitment-form.tsx`
- `features/real-cost-lab/ui/exit-checklist.tsx`
- `features/real-cost-lab/ui/index.tsx`
- `features/real-cost-lab/ui/lab.module.css`
- `features/real-cost-lab/ui/pretend-shop.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

**KW120 — Real Cost Lab and subscription exit desk.** Use an inert shop to translate virtual currencies, bundles, renewals and trial periods into understandable assumptions and totals. Add a private manually entered commitment list and current official cancellation routes. States distinguish route found, request made, confirmation seen and uncertain. Acceptance: arithmetic is correct; unknown taxes/terms are explicit; clicking a link never means cancelled; reminders are chosen. No bank scraping, gambling rewards, automatic cancellation or reimbursement promises. **W64, R4.**

## Reuse and implementation/import evidence

- `features/real-cost-lab/logic/cost.ts`: exports `bundles`, `items`, `trials`, `paidPeriods`, `bundleCost`, `trialCost`, `maxRate`, `parsePounds`; imports .
- `features/real-cost-lab/sources.ts`: exports `cancellationRoutes`; imports .
- `features/real-cost-lab/state.ts`: exports `sliceKey`, `maxCommitments`, `categories`, `billers`, `intervals`, `exitStages`, `Commitment`, `readCommitment`; imports `../../contracts/primitives`, `./logic/cost`.
- `features/real-cost-lab/ui/commitment-form.tsx`: exports `categoryLabels`, `billerLabels`, `CommitmentForm`; imports `react`, `../../../lib/member/ui`, `../logic/cost`, `../state`, `./lab.module.css`.
- `features/real-cost-lab/ui/exit-checklist.tsx`: exports `ExitChecklist`; imports `react`, `../../../contracts/primitives`, `../../../lib/member/browser`, `../../../lib/member/state`, `../../../lib/member/types`, `../../../lib/member/ui`, `../../_shell/generated-state`, `../logic/cost`.
- `features/real-cost-lab/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./exit-checklist`, `./pretend-shop`.
- `features/real-cost-lab/ui/pretend-shop.tsx`: exports `PretendShop`; imports `react`, `../../../lib/member/ui`, `../logic/cost`, `./lab.module.css`.

## Existing read-only check evidence

- `tests/ult/t5/real-cost-lab.test.tsx`: covers the purchase with whole bundles and reports unused credits; keeps an unknown all-in total separate from the displayed bundle subtotal; models explicitly selected periods, including no renewal charges and missing terms. Not rerun by FIN-00.
