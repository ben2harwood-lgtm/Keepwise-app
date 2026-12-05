# FIN-L3 — Mission and progress integration

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-l3`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW051, KW053, KW054, KW059.

Fixed ownership. Mission bridge, result distinction, refreshers/unseen selection and private completion outputs. M3 identity-clearing behaviour must be frozen before persistent private progress integration. No implied accreditation.

Dependencies (merged, pinned and relevant interface frozen): FIN-L1, FIN-L2, FIN-SHELL, ULT-M3 (private persistent progress boundary). Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/academy-missions/`
- `features/academy/mission/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-l3/`
- `docs/ultimate/ledger/FIN-L3.md`
- `docs/ultimate/later/FIN-L3.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/academy-missions/manifest.ts`
- `features/academy-missions/state.ts`
- `features/academy-missions/ui/index.tsx`
- `features/academy/mission/link.ts`
- `features/academy/mission/preview.ts`
- `features/academy/mission/revisit.ts`
- `features/academy/mission/view.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW051 **Practical learning missions** | Turn lessons into household actions such as checking a setting or agreeing a verification routine. | Build; W31; R3–R4 | The action links back to its current lesson and source. |

| KW053 **Refreshers and unseen checks** | Revisit useful skills later using different examples. | Build; W31; R3–R4 | Progress measures learning and appropriate uncertainty, not a safety percentage. |

| KW054 **Completion and sharing** | Offer private progress records and accurately worded course-completion certificates. | Build; W31; R3–R4 | Certificates do not imply accreditation, professional qualification or safety certification. |

| KW059 **Targeted practice selection** | Recommend the next reviewed activity from demonstrated skill gaps. | Build; W31; R3–R4 | Selection stays within a controlled curriculum and avoids sensitive profiling. |

## Reuse and implementation/import evidence

- `features/academy-missions/state.ts`: exports `previewMissionVersion`, `previewRevisitId`, `MissionProgress`, `blankProgress`, `readSlice`; imports `../../contracts/primitives`.
- `features/academy-missions/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `../../academy/mission/preview`, `../../academy/mission/view`.
- `features/academy/mission/link.ts`: exports `linkMission`, `LinkedMission`, `recordMission`; imports `../../../content/_schema/catalogue`, `../../../contracts/evidence-receipt`, `../../../contracts/learning-result`, `../../../contracts/lesson`, `../../../contracts/mission`, `../../../contracts/primitives`, `../../../contracts/task`.
- `features/academy/mission/preview.ts`: exports `previewRevisit`, `preparePreviewMission`; imports `../../../contracts/mission`, `../../academy-missions/state`, `../../household-home/journeys`, `../../../lib/member/types`, `../lesson/fixture`, `../sim/ui/fixture`, `./link`.
- `features/academy/mission/revisit.ts`: exports `nextRevisit`; imports `../../../content/_schema/catalogue`, `../../../contracts/mission`, `../sim/ui/records`.
- `features/academy/mission/view.tsx`: exports `MissionView`; imports `react`, `../../../contracts/simulation`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../../lib/member/ui`, `../../_shell/generated-state`, `../../academy-missions/state`.

## Existing read-only check evidence

- `tests/ult/l3/mission.test.ts`: connects the lesson’s real member tool to the intended household action and stays dark; checks the exact lesson revision, audience and declared action before linking; labels confirmation by the adult and leaves reflection separate from action completion. Not rerun by FIN-00.
