# FIN-T12 — Compatibility, costs and exact-model support life

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-t12`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW111, KW112.

Facts stay draft until FIN-X3 opens supporting sources and verifies actual applicability; no invented support date.

Dependencies (merged, pinned and relevant interface frozen): FIN-H6. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/compatibility-planner/`
- `content/sources/compatibility-planner/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-t12/`
- `docs/ultimate/ledger/FIN-T12.md`
- `docs/ultimate/later/FIN-T12.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/compatibility-planner/logic.ts`
- `features/compatibility-planner/manifest.ts`
- `features/compatibility-planner/models.ts`
- `features/compatibility-planner/preview-sources.ts`
- `features/compatibility-planner/state.ts`
- `features/compatibility-planner/ui/index.tsx`
- `features/compatibility-planner/ui/planner.module.css`
- `features/compatibility-planner/ui/planner.tsx`
- `content/sources/compatibility-planner/t12-chromeos-extended-updates.json`
- `content/sources/compatibility-planner/t12-chromeos-update-policy.json`
- `content/sources/compatibility-planner/t12-chromeos-update-schedule.json`
- `content/sources/compatibility-planner/t12-cloudflare-resolver.json`
- `content/sources/compatibility-planner/t12-cloudflare-router.json`
- `content/sources/compatibility-planner/t12-google-family-link.json`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

**KW111 — Protection compatibility and cost planner.** Model selected devices, existing subscriptions, household goals and known constraints. Explain overlaps, unsupported combinations, network-versus-device coverage and available built-in options. Offer a small set of workable configurations with dated assumptions and user-entered costs. Acceptance: a cheaper or built-in route is not suppressed; unknown compatibility is explicit; results trace to current vendor facts. Do not rank by affiliate commission or guarantee coverage. **W59, R4.**

**KW112 — Device support-life tracker.** Maintain a locally selected device list with manufacturer-confirmed update/support dates where available, plus unknown states. Link a forthcoming support change to backup, replacement planning or supported restricted-use options. Acceptance: model/version distinctions are preserved; unsupported dates are not invented; users can correct the device selection. No automatic declaration that an older device is compromised. **W59, R4.**

## Reuse and implementation/import evidence

- `features/compatibility-planner/logic.ts`: exports `withinDraftWindow`, `updateSchedule`, `accountFit`, `routerFit`, `parsePounds`, `comparePlans`; imports `../../contracts/primitives`, `./models`, `./preview-sources`, `./state`.
- `features/compatibility-planner/models.ts`: exports `models`, `ModelId`, `chromeVersions`, `profiles`, `goals`, `networks`, `routerChoices`, `subscriptions`; imports .
- `features/compatibility-planner/preview-sources.ts`: exports `previewSources`; imports .
- `features/compatibility-planner/state.ts`: exports `slots`, `Slot`, `Device`, `Costs`, `Planner`, `emptyPlanner`, `newDevice`, `maxPence`; imports `../../contracts/primitives`, `./models`.
- `features/compatibility-planner/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./planner`.
- `features/compatibility-planner/ui/planner.tsx`: exports `CompatibilityPlanner`; imports `react`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../logic`, `../models`, `../preview-sources`.

## Existing read-only check evidence

- `tests/ult/t12/compatibility-planner.test.ts`: keeps similarly named Chromebook support dates attached to exact codes; requires both supported ChromeOS and a supervised profile for a documented fit; distinguishes home-only, outside-scope and unknown network paths. Not rerun by FIN-00.
