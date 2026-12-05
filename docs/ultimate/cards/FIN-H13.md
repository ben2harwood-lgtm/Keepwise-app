# FIN-H13 — Dependency-aware phone/email move

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h13`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW109.



Dependencies (merged, pinned and relevant interface frozen): FIN-T3. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/contact-move/`
- `content/sources/contact-move/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h13/`
- `docs/ultimate/ledger/FIN-H13.md`
- `docs/ultimate/later/FIN-H13.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/contact-move/dependencies.ts`
- `features/contact-move/manifest.ts`
- `features/contact-move/plan.ts`
- `features/contact-move/state.ts`
- `features/contact-move/ui/index.tsx`
- `features/contact-move/ui/planner.tsx`
- `content/sources/contact-move/h13-google-recovery-phone.json`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

**KW109 — Phone-number and email migration planner.** Use the dependency map to order changes to sign-in, recovery, authentication, notifications and invitations. Track a new method as pending until the adult confirms it through the provider. Acceptance: interrupted migrations resume, unknown provider delays remain visible, and the only working factor is never treated as expendable. No inbox scanning, code collection or automatic removal of factors. **W57, R4.**

## Reuse and implementation/import evidence

- `features/contact-move/dependencies.ts`: exports `moveDependencies`; imports `../recovery-map/logic/example`, `../recovery-map/logic/simulate`, `../recovery-map/state`, `./state`.
- `features/contact-move/plan.ts`: exports `CHANNEL_LABELS`, `FALLBACK_LABELS`, `STEP_DETAILS`, `STATUS_LABELS`, `isProviderStep`, `nextStep`, `changeTrack`, `moveGap`; imports `./dependencies`, `../../contracts/primitives`, `./state`.
- `features/contact-move/state.ts`: exports `CHANNELS`, `Channel`, `STEPS`, `Step`, `FALLBACKS`, `Fallback`, `Track`, `MoveState`; imports `../../contracts/primitives`.
- `features/contact-move/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./planner`.
- `features/contact-move/ui/planner.tsx`: exports `ContactMove`; imports `next/link`, `react`, `../../_shell/generated-state`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../../lib/member/ui`, `../plan`.

## Existing read-only check evidence

- `tests/ult/h13/continuity.test.ts`: prioritises a saved map; does not advance a circular or unknown backup, skip a prerequisite, or abandon the current method; resumes a dated pending replacement from the shared backup and keeps the two moves separate. Not rerun by FIN-00.
