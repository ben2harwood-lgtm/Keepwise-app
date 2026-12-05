# FIN-SC2 — Pure request analyser and text-span provider

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-sc2`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW007.

Preserve text-span exports consumed by T6. Unicode, quotation, negation, no-match and bounded failure cases; no sender authenticity or runtime model.

Dependencies (merged, pinned and relevant interface frozen): FIN-SC1. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Stage prerequisite before final tuning: FIN-SC5 Stage A pre-tuning freeze/hash and independent template-separation attestation. This is not a dependency on Stage B evaluation; do not read the pack. Record the freeze before any final rule/analyser/UI tuning; evaluator later reads the completed pinned target once.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/request-check/logic/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-sc2/`
- `docs/ultimate/ledger/FIN-SC2.md`
- `docs/ultimate/later/FIN-SC2.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/request-check/logic/analyse.ts`
- `features/request-check/logic/bundle.ts`
- `features/request-check/logic/matching.ts`
- `features/request-check/logic/text-span.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW007 **Message scam assistant** | An adult selects or pastes redacted text to inspect requests, pressure, suspicious claims and verification options. | Build + integrate; W19; R2 → R4 | Known limitations, missed cases and false alarms are evaluated before release. First prototype performs no message transmission, URL fetching or runtime-model analysis. |

## Reuse and implementation/import evidence

- `features/request-check/logic/analyse.ts`: exports `MAX_INPUT_CHARACTERS`, `RequestAnalysisOptions`, `createRequestAnalyser`; imports `../../../contracts/primitives`, `../../../contracts/scam-analysis`, `./bundle`, `./matching`.
- `features/request-check/logic/bundle.ts`: exports `RuleRecord`, `RulePack`, `AdvicePack`, `CompiledRule`, `compileRules`, `hasCurrentAdvice`; imports `../../../contracts/primitives`.
- `features/request-check/logic/matching.ts`: exports `prepareMatchText`, `findHits`; imports `./bundle`, `./text-span`.
- `features/request-check/logic/text-span.ts`: exports `TextSpan`, `sliceTextSpan`; imports .

## Existing read-only check evidence

- `tests/ult/sc2/analyse.test.ts`: does not accept draft data in its default publication mode; requires current reviewer metadata for a matching published explanation; ignores teaching quotes after a heading and keeps an unrelated direct request. Not rerun by FIN-00.
