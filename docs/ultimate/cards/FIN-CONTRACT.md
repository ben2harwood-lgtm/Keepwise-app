# FIN-CONTRACT — Additive shared contract provider

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-contract`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: shared/gate scope.

One additive contract leaf at a time. Freeze exported interfaces before consumer work. No parallel schema, task, receipt or grant shapes.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `contracts/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-contract/`
- `docs/ultimate/ledger/FIN-CONTRACT.md`
- `docs/ultimate/later/FIN-CONTRACT.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `contracts/access-grant.ts`
- `contracts/capability.ts`
- `contracts/check-request.ts`
- `contracts/evidence-receipt.ts`
- `contracts/household-state.ts`
- `contracts/learning-content.ts`
- `contracts/learning-result.ts`
- `contracts/lesson.ts`
- `contracts/mission.ts`
- `contracts/primitives.ts`
- `contracts/probe-result.ts`
- `contracts/release-evidence.ts`
- `contracts/scam-analysis.ts`
- `contracts/simulation.ts`
- `contracts/source.ts`
- `contracts/task.ts`
- `contracts/workflow.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

Apply the complete Part B shared contracts, data/security and release-acceptance requirements relevant to the precise mechanism above.

## Reuse and implementation/import evidence

- `contracts/access-grant.ts`: exports `EntitlementProjection`, `parseEntitlementProjection`, `AccessGrant`, `parseAccessGrant`; imports `../lib/access`, `./primitives`.
- `contracts/capability.ts`: exports `CAPABILITY_MODES`, `CONTENT_STATUSES`, `ContentStatus`, `AUDIENCES`, `capabilityId`, `Applicability`, `parseApplicability`, `ManifestAnnouncement`; imports `./primitives`.
- `contracts/check-request.ts`: exports `CheckRequest`, `parseCheckRequest`; imports `./primitives`, `./probe-result`.
- `contracts/evidence-receipt.ts`: exports `DNS_CHECK_OUTCOMES`, `DnsCheckOutcome`, `AdultConfirmedDevice`, `UNTESTED_DNS_PATHS`, `EvidenceReceipt`, `localLabel`, `parseEvidenceReceipt`; imports `./primitives`, `./probe-result`.
- `contracts/household-state.ts`: exports `HouseholdStateV2`, `parseHouseholdStateV2`; imports `../lib/first-phone/choices`, `./evidence-receipt`, `./learning-result`, `./primitives`, `./task`.
- `contracts/learning-content.ts`: exports `LEARNING_VARIANTS`, `LearningVariant`, `curriculumId`, `LearningContent`, `parseLearningContent`; imports `../lib/first-phone/choices`, `../lib/blocks/schema`, `./capability`, `./primitives`, `./source`.
- `contracts/learning-result.ts`: exports `LearningResult`, `parseLearningResult`; imports `./primitives`, `./learning-content`.
- `contracts/lesson.ts`: exports `Lesson`, `parseLesson`; imports `../lib/member/types`, `./learning-content`, `./primitives`.
- `contracts/mission.ts`: exports `MISSION_EVIDENCE`, `Mission`, `parseMission`; imports `./learning-content`, `./primitives`.
- `contracts/primitives.ts`: exports `readRecord`, `oneOf`, `nullable`, `list`, `uniqueTextList`, `text`, `id`, `slug`; imports .
- `contracts/probe-result.ts`: exports `PROBE_METHOD`, `PROBE_FAMILY`, `PROBE_TEST_ID`, `DNS_CONTROL_STATES`, `HTTPS_CONTROL_STATES`, `DNS_RESOLUTIONS`, `ProbeResult`, `parseProbeResult`; imports `./primitives`.
- `contracts/release-evidence.ts`: exports `RELEASE_STATES`, `ReleaseEvidence`, `parseReleaseEvidence`; imports `./capability`, `./primitives`, `./source`.
- `contracts/scam-analysis.ts`: exports `SCAM_ANALYSIS_STATES`, `SCAM_COVERAGE`, `ScamMatch`, `ScamAnalysisResult`, `ScamAnalysisReceipt`, `parseScamAnalysisResult`, `parseScamAnalysisReceipt`; imports `./primitives`.
- `contracts/simulation.ts`: exports `SimulationChoice`, `SIMULATION_OUTCOMES`, `SimulationNode`, `Simulation`, `parseSimulation`; imports `../lib/ai-safety-scenarios`, `./learning-content`, `./primitives`.
- `contracts/source.ts`: exports `REVIEW_ROLES`, `ReviewRecord`, `parseReviewRecord`, `SourceRecord`, `parseSourceRecord`; imports `../lib/blocks/schema`, `../lib/member/types`, `./capability`, `./primitives`.
- `contracts/task.ts`: exports `TASK_STATES`, `TASK_OWNER_ROLES`, `TaskOutputRef`, `TaskAction`, `parseTaskOutputRef`, `parseTaskAction`; imports `./primitives`.
- `contracts/workflow.ts`: exports `Workflow`, `parseWorkflow`; imports `./capability`, `./primitives`.

## Existing read-only check evidence

- `tests/ult/ult-s1/contracts.test.ts`: rejects enabled unpublished capabilities and out-of-range or self-referencing IDs; requires a dated supporting section and a genuine structural review record before publication; accepts only fixed, bounded read-only check requests. Not rerun by FIN-00.
