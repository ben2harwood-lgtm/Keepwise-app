# FIN-T3 — Local recovery graph and permission-expiry model

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-t3`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW107, KW122.

KW122 local modelling only: deleting an edge is not revocation. Real grants remain held.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/recovery-map/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-t3/`
- `docs/ultimate/ledger/FIN-T3.md`
- `docs/ultimate/later/FIN-T3.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/recovery-map/logic/example.ts`
- `features/recovery-map/logic/simulate.ts`
- `features/recovery-map/manifest.ts`
- `features/recovery-map/state.ts`
- `features/recovery-map/ui/editors.tsx`
- `features/recovery-map/ui/index.tsx`
- `features/recovery-map/ui/results.tsx`
- `features/recovery-map/ui/screen.module.css`
- `features/recovery-map/ui/screen.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

**KW107 — Recovery dependency map and loss simulator.** Upgrade KW034/KW060 with a real graph engine. Adults locally map account categories, devices and recovery methods, then simulate losing the primary phone, email or usual helper. Detect circular dependencies and single points of failure. Show the actual chain and proposed review tasks. Never collect credentials or initiate recovery. Acceptance: seeded circular routes are exposed; independent fallbacks remain usable; incomplete maps show unknowns; users understand that a model of their arrangements is not proof a provider will restore an account. **W55, R4.**

**KW122 — Permission expiry and access map.** Extend the household graph to selected invitations, camera/location sharing, photos, calendars, recovery roles and app permissions. Record why access exists, who owns it and when to review it. Preview consequences before the adult changes anything through an official route. Acceptance: unknown connections remain unknown; deleting a map edge does not claim to revoke real access; sensitive transitions route appropriately. **W55/W68, R4 for local modelling; R5 for actual shared operations.**

## Reuse and implementation/import evidence

- `features/recovery-map/logic/example.ts`: exports `example`; imports `../state`.
- `features/recovery-map/logic/simulate.ts`: exports `requirements`, `availability`, `mappedItems`, `simulateLoss`, `singlePoints`, `findCycles`, `previewRemoval`; imports `../state`.
- `features/recovery-map/state.ts`: exports `items`, `resources`, `recipients`, `owners`, `purposes`, `startingPoints`, `certainty`, `itemIds`; imports `../../contracts/primitives`.
- `features/recovery-map/ui/editors.tsx`: exports `RecoveryRoutes`, `AccessMap`; imports `react`, `../logic/simulate`, `../state`, `./results`, `./screen`, `./screen.module.css`.
- `features/recovery-map/ui/index.tsx`: imports `react`, `../../../lib/first-phone/facts`, `../../../lib/member/content`, `./screen`.
- `features/recovery-map/ui/results.tsx`: exports `RouteDescription`, `LossResults`, `AccessResult`; imports `react`, `../logic/simulate`, `../state`, `./screen`, `./screen.module.css`.
- `features/recovery-map/ui/screen.tsx`: exports `LocationSource`, `ChangeMap`, `RecoveryMapScreen`; imports `react`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../logic/example`, `../state`, `./editors`, `./results`.

## Existing read-only check evidence

- `tests/ult/t3/recovery-map.test.ts`: registers the adult preview dark and keeps fictional defaults outside saved state; exposes the role-labelled cycle while retaining the independent, two-requirement fallback; leaves a cycle with no independent starting point unavailable and keeps other routes uncertain. Not rerun by FIN-00.
