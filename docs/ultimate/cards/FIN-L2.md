# FIN-L2 — Simulation catalogue, graph engine and player journeys

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-l2`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW023, KW046, KW055, KW057, KW058, KW060.

Fixed consolidation of L2a/L2b engine and player. Reuse graph, prepareSimulation and SimulationPlayer; connect admitted curriculum with complete feedback/exit. Track authors alone write records; held media is excluded.

Dependencies (merged, pinned and relevant interface frozen): FIN-CONTENT. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/simulation-player/`
- `features/academy/sim/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-l2/`
- `docs/ultimate/ledger/FIN-L2.md`
- `docs/ultimate/later/FIN-L2.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/simulation-player/manifest.ts`
- `features/simulation-player/ui/index.tsx`
- `features/academy/sim/logic/README.md`
- `features/academy/sim/logic/graph.mjs`
- `features/academy/sim/logic/player.ts`
- `features/academy/sim/ui/fixture.ts`
- `features/academy/sim/ui/player.tsx`
- `features/academy/sim/ui/records.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW023 **Family impersonation rehearsal** | Practise verifying a fictional urgent request and agreeing an independent checking routine. | Build; W27; R3 | No real relative’s voice is cloned and no secret phrase is stored. |

| KW046 **Group-chat and relationship activities** | Use reviewed scenarios and discussion cards for peer pressure, contact and boundaries. | Build; W27; R3 | Content is age-appropriate and does not request private conversations. |

| KW055 **Scam inbox simulator** | Practise choosing actions across fictional messages, including legitimate and ambiguous cases. | Build; W27; R3 | No live links, real credentials or covert messages to relatives. |

| KW057 **Gaming and relationship branches** | Explore reviewed choices involving giveaways, secrecy, manipulation and requests. | Build; W27; R3 | Every branch has suitable feedback and a safe exit. |

| KW058 **Family cooperative sessions** | Let adults and children discuss choices together with a facilitator mode. | Build; W27; R3 | Family participation does not expose private adult learning or child disclosures. |

| KW060 **Recovery rehearsal** | Walk through a fictional lost-phone, locked-account or impersonation incident. | Build; W27; R3 | Exercise cannot reset accounts, lock devices or contact a bank. |

## Reuse and implementation/import evidence

- `features/simulation-player/ui/index.tsx`: imports `react`, `../../academy/sim/ui/player`, `../../academy/sim/ui/fixture`.
- `features/academy/sim/logic/graph.mjs`: exports `hasOnlyDataFields`, `checkSimulationGraph`; imports .
- `features/academy/sim/logic/player.ts`: exports `SimulationState`, `SimulationAction`, `createSimulationPlayer`; imports `./graph.mjs`.
- `features/academy/sim/ui/fixture.ts`: exports `simulationExamples`; imports `../../../../contracts/simulation`.
- `features/academy/sim/ui/player.tsx`: exports `SimulationOption`, `SimulationPlayer`; imports `react`, `../../../../contracts/simulation`, `../../../../lib/member/ui`, `../logic/player`, `./records`.
- `features/academy/sim/ui/records.ts`: exports `prepareSimulation`; imports `../../../../contracts/simulation`, `../logic/player`.

## Existing read-only check evidence

- `tests/ult/l2a/simulation.test.ts`: done; unclear; help. Not rerun by FIN-00.
- `tests/ult/l2b/simulation-player.test.tsx`: renders the adult and family choices on the same text-only screen; uses the engine; rejects ineligible records and graph content outside the text-only preview. Not rerun by FIN-00.
