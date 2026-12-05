# FIN-H9-ROUTING — Change-routing and shared notice projection provider

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h9-routing`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW079, KW080, KW081, KW082.

Exclusive existing provider for currentNotices, householdBriefing and actionCoverage because they share changes.ts. Owns exact source/affected-version projection, corrections closing and replacement eligibility. Freeze these exports before the three H9 consumers. Consumer findings in these functions return here; never give another writer changes.ts. editorial.ts is currently empty and is not evidence of current notices.

Dependencies (merged, pinned and relevant interface frozen): FIN-CONTENT. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/household-changes/changes.ts`
- `features/household-changes/editorial.ts`
- `features/household-changes/manifest.ts`
- `features/household-changes/ui/index.tsx`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h9-routing/`
- `docs/ultimate/ledger/FIN-H9-ROUTING.md`
- `docs/ultimate/later/FIN-H9-ROUTING.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/household-changes/changes.ts`
- `features/household-changes/editorial.ts`
- `features/household-changes/manifest.ts`
- `features/household-changes/ui/index.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW079 **Changed-for-you engine** | Map reviewed content changes to the selected services and affected actions. | Build; W41; R3–R4 | Only affected households receive the relevant notice. |

| KW080 **Correction and withdrawal delivery** | Replace withdrawn advice in live plans and flag affected material. | Build; W41; R3–R4 | Old advice cannot silently retain current status; downloaded copies have stated limits. |

| KW081 **Useful briefings** | Bundle relevant reviewed updates into user-controlled digests. | Build; W41; R3–R4 | No duplicated alerts, exaggerated urgency or irrelevant default flood. |

| KW082 **Version and coverage notices** | Explain when a walkthrough, connector or lesson no longer covers the current setup. | Build; W41; R3–R4 | Unknown coverage cannot be hidden behind a green indicator. |

## Reuse and implementation/import evidence

- `features/household-changes/changes.ts`: exports `ChangeNotice`, `DatedNotice`, `currentNotices`, `householdBriefing`, `actionCoverage`; imports `../../content/_schema/catalogue`, `../../contracts/primitives`, `../../lib/first-phone/choices`, `../../lib/member/matching`.
- `features/household-changes/editorial.ts`: exports `notices`, `providerEvidence`; imports `./changes`, `./review`.
- `features/household-changes/ui/index.tsx`: imports `react`, `next/cache`, `../../../content/_schema/read-catalogue`, `../../../lib/guard`, `../../../lib/member/changes`, `../changes`, `../editorial`, `../review`.

## Existing read-only check evidence

- `tests/ult/h9/household-changes.test.ts`: requires a current claim source and traces the specific affected version; matches only household choices, respects opt-in, and omits duplicates and unknown software versions; closes old advice and exposes only an exact current replacement. Not rerun by FIN-00.
