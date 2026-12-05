# FIN-H1 — Household programme, next action, evidence and life events

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h1`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW001, KW002, KW003, KW005.

Reuse buildProgramme, first-phone assembly and source consultations; distinguish dated adult confirmation from observation.

Dependencies (merged, pinned and relevant interface frozen): FIN-SHELL. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/household-home/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h1/`
- `docs/ultimate/ledger/FIN-H1.md`
- `docs/ultimate/later/FIN-H1.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/household-home/journeys.ts`
- `features/household-home/manifest.ts`
- `features/household-home/programme.ts`
- `features/household-home/state.ts`
- `features/household-home/ui/home-view.tsx`
- `features/household-home/ui/home.tsx`
- `features/household-home/ui/index.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW001 **Personal family programme** | Choose broad household needs and receive an editable sequence of protection, learning and practice tasks. | Build; W20; R3 | Relevant inputs produce different explainable programmes; unsupported needs stay visible. |

| KW002 **Next-action home** | Present the next useful action, relevant change and optional practice activity in one calm view. | Build; W20; R3 | Every card opens the correct current action and preserves progress. |

| KW003 **Protection record** | Record what was configured, when, by whom and whether it was confirmed or technically checked. | Build; W20; R3 | Manual confirmation never appears as automatic verification. |

| KW005 **Life-event programmes** | Reuse the core system for new devices, first phone, secondary school, university, travel and supporting relatives. | Build; W20; R3 | Each programme assembles maintained components rather than duplicated guidance. |

## Reuse and implementation/import evidence

- `features/household-home/journeys.ts`: exports `EVENTS`, `LifeEvent`, `FOCUSES`, `Focus`, `ACTIONS`, `ActionId`, `JOURNEYS`, `FOCUS_ACTION`; imports .
- `features/household-home/programme.ts`: exports `PhoneContext`, `buildProgramme`; imports `../../components/FirstPhoneWalkthrough`, `../../contracts/task`, `../../lib/first-phone/assemble`, `../../lib/first-phone/choices`, `../../lib/first-phone/progress`, `../../lib/member/matching`, `./journeys`, `./state`.
- `features/household-home/state.ts`: exports `HouseholdHomeState`, `emptyHome`, `readSlice`, `toggleConfirmation`; imports `../../contracts/primitives`, `./journeys`.
- `features/household-home/ui/home-view.tsx`: exports `HouseholdHomeView`; imports `react`, `../../../lib/first-phone/assemble`, `../../../lib/member/ui`, `../journeys`, `../programme`, `../state`.
- `features/household-home/ui/home.tsx`: exports `HouseholdHome`; imports `react`, `../../_shell/generated-state`, `../../../lib/first-phone/choices`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../programme`, `../state`.
- `features/household-home/ui/index.tsx`: imports `react`, `../../../lib/first-phone/plan`, `../../../lib/member/changes`, `../../../lib/member/content`, `./home`.

## Existing read-only check evidence

- `tests/ult/h1/household-home.test.tsx`: registers one strict manifest and leaves an empty plan before a choice; assembles different life events out of existing courses, tools and practice; /. Not rerun by FIN-00.
