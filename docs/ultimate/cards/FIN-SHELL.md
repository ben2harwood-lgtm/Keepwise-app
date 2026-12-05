# FIN-SHELL — Member state, route access and accountless help integration

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-shell`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW004, KW006, KW072.

Sole writer of lib/member/browser.ts, including M3-requested identity clearing. M3 specifies/tests that behaviour but cannot edit this file. Must provide free accountless official-help navigation with H5 without touching /emergency, lib/signpost.ts, middleware.ts or lib/launch.ts. Route guard currently precedes feature loading. Shared lib/member/ui.tsx and dashboard patch files can transfer from FIN-00 only after its integration; they are not concurrently allocated here.

Inherited privacy hold: adult A signs out and adult B can see or export A's previous choices/progress from browser-wide storage. Server authorization alone does not fix this. FIN-SHELL is the sole browser/member-state writer; ULT-M3 supplies identity requirements and tests without writing those files. Before lifting the hold, require two synthetic adults in the same browser profile: A saves choices/progress, signs out, B signs in, then switch/back/reload/restart/export/restore and inspect retained storage, caches and downloaded/exported data. B must not see or export A's private state. Explain retained downloaded copies and shared-profile limits; no persistent-private claim until the protection boundary is designed and tested. A failing or absent check keeps the privacy/release hold. Consumer regressions and delta checks follow each provider correction.

Dependencies (merged, pinned and relevant interface frozen): FIN-CONTRACT. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/_shell/`
- `features/household-data/`
- `lib/member/state.ts`
- `lib/member/types.ts`
- `lib/member/browser.ts`
- `app/library/x/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-shell/`
- `docs/ultimate/ledger/FIN-SHELL.md`
- `docs/ultimate/later/FIN-SHELL.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/_shell/.gitignore`
- `features/_shell/README.md`
- `features/_shell/catalogue.ts`
- `features/_shell/generate-index.mjs`
- `features/_shell/generated-index.d.ts`
- `features/_shell/generated-state.d.ts`
- `features/_shell/index.ts`
- `features/household-data/manifest.ts`
- `features/household-data/ui/household-with-slices.tsx`
- `features/household-data/ui/index.tsx`
- `lib/member/state.ts`
- `lib/member/types.ts`
- `lib/member/browser.ts`
- `app/library/x/[feature]/page.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW004 **Private and shared spaces** | Separate each adult’s concerns from household tasks and explicitly shared information. | Build; W07; R3 | A family payer cannot inspect another adult’s private workspace. |

| KW006 **Data and account controls** | Provide export, account recovery, deletion, sharing controls and usable cancellation. | Build; W09; R3 | A customer can manage access and their data without founder intervention. |

| KW072 **Situation-based help** | Route account, device, scam, relationship or child-safety concerns to reviewed next steps. | Build; W34; R3 | Urgent signposting works without payment, account or unnecessary personal details. |

## Reuse and implementation/import evidence

- `features/_shell/catalogue.ts`: exports `CapabilityRegistration`, `Capability`, `createCatalogue`, `capabilityVisible`, `listCapabilities`; imports `react`, `../../contracts/capability`.
- `features/_shell/generate-index.mjs`: exports `generateCapabilityIndex`, `registrations`, `sliceReaders`; imports `node:fs/promises`, `node:url`, `typescript`, `./catalogue`, `../../lib/member/types`, `../${directory}/manifest`, `../${directory}/ui`, `../${directory}/state`.
- `features/_shell/generated-index.d.ts`: exports `registrations`; imports `./catalogue`.
- `features/_shell/generated-state.d.ts`: exports `sliceReaders`; imports `../../lib/member/types`.
- `features/_shell/index.ts`: exports `getCapability`, `getCapabilities`; imports `./catalogue`, `./generated-index`.
- `features/household-data/ui/household-with-slices.tsx`: exports `HouseholdWithSlices`; imports `react`, `../../../components/MemberHousehold`, `../../_shell/generated-state`.
- `features/household-data/ui/index.tsx`: imports `react`, `../../../lib/first-phone/facts`, `../../../lib/member/content`, `./household-with-slices`.
- `lib/member/state.ts`: exports `MEMBER_KEY`, `MEMBER_SLICES_KEY`, `MAX_MEMBER_FILE_CHARS`, `MAX_SLICES_CHARS`, `MemberState`, `MemberBackup`, `emptyMember`, `validDay`; imports `../../contracts/primitives`, `../first-phone/choices`, `../first-phone/progress`, `./types`.
- `lib/member/types.ts`: exports `Course`, `ToolField`, `Tool`, `Conversation`, `Guide`, `MemberSliceValue`, `MemberSliceReader`, `MemberSchema`; imports .
- `lib/member/browser.ts`: exports `readMember`, `readBackup`, `restoreBackup`, `updateMember`, `downloadBackup`, `useMember`; imports `react`, `../first-phone/choices`, `../first-phone/progress`, `./types`, `./state`.
- `app/library/x/[feature]/page.tsx`: exports `metadata`; imports `react`, `next/navigation`, `../../../../features/_shell`, `../../../../lib/guard`, `../../../../lib/member/ui`.

## Existing read-only check evidence

- `tests/ult/s2/catalogue.test.ts`: accepts every checked-in feature registration without duplicate IDs; /; only exposes enabled published entries to ordinary callers, and excludes held and withdrawn entries even in preview. Not rerun by FIN-00.
- `tests/ult/s2-state/july-compat.test.ts`: reuses the real-device aliases without inventing completion dates; saves the new slice and exports normalized progress without changing July bytes until explicit restore; keeps unknown keys, uncontrolled values and dated retired keys out of strict backups. Not rerun by FIN-00.
- `tests/ult/s2-state/member-slices.test.ts`: previews a v1 backup with all existing values and an empty v2 slice map; round trips a registered slice and rejects version mismatches and unknown slices; uses only own, data-valued registrations and slice names. Not rerun by FIN-00.
- `tests/member-state.test.ts`: round trips every approved field, dated/shared ticks and all fixed choices; rejects held or unknown lesson ids, branches and tool values; rejects missing fields, unsupported versions, false dates, and invalid shared choices. Not rerun by FIN-00.
- `tests/library-access.test.ts`: denies a logged-out visitor; denies an authenticated user without a paid purchase; grants a user with a paid purchase. Not rerun by FIN-00.
