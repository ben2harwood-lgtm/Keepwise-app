# FIN-H2 — Coordination, agreements, roles, review and local worksheets

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h2`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW061, KW062, KW063, KW064, KW065, KW066, KW071.

KW064/065 are local worksheets/print only; authenticated grants, concurrent cross-account edits, expiry and revocation remain held. Preserve revision checks, correction/export/delete and adult commitments.

Dependencies (merged, pinned and relevant interface frozen): FIN-SHELL. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/household-coordination/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h2/`
- `docs/ultimate/ledger/FIN-H2.md`
- `docs/ultimate/later/FIN-H2.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/household-coordination/manifest.ts`
- `features/household-coordination/state.ts`
- `features/household-coordination/ui/coordination.module.css`
- `features/household-coordination/ui/coordination.tsx`
- `features/household-coordination/ui/index.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW061 **Living household agreement** | Create and revise shared rules, including adult commitments. | Build; W21; R3–R4 | Changes are understandable, versioned and explicitly accepted. |

| KW062 **Responsibility board** | Assign practical tasks and show who will complete or revisit them. | Build; W21; R3–R4 | Permissions and concurrent edits preserve the correct owner and state. |

| KW063 **Short family review** | Combine a useful update, discussion prompt, setup task and optional rehearsal. | Build; W21; R3–R4 | The session can be skipped or resumed without punitive streaks. |

| KW064 **Two-home coordination** | Share selected rules between consenting households while keeping private state separate. | Build; W22; R3 local planning → R5 sharing | Ending sharing stops new access without deleting each home’s own records. |

| KW065 **Temporary carer brief** | Give an authenticated invited adult a minimal, expiring, revocable summary. | Build; W22; R3 local pack → R5 sharing | Link forwarding does not grant access to a different account. |

| KW066 **Decision history** | Record agreed rule changes and broad structured reasons. | Build; W21; R3–R4 | No unnecessary incident narratives; correction, export and deletion work. |

| KW071 **Family verification card** | Create a printable reminder of agreed checking habits and trusted contact preparation. | Build; W21; R3–R4 | No account secrets or actual verification phrase are stored in the service. |

## Reuse and implementation/import evidence

- `features/household-coordination/state.ts`: exports `coordinationSlug`, `ruleIds`, `reasons`, `taskIds`, `taskStates`, `RuleId`, `BoardTask`, `Coordination`; imports `../../contracts/primitives`, `../../contracts/task`, `../../lib/member/state`.
- `features/household-coordination/ui/coordination.tsx`: imports `react`, `../../../components/FirstPhonePack`, `../../../contracts/task`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../state`.
- `features/household-coordination/ui/index.tsx`: imports `../../../lib/member/content`, `../../../lib/member/state`, `./coordination`.

## Existing read-only check evidence

- `tests/ult/h2/household-coordination.test.ts`: requires an adult commitment and keeps accepted, corrected and reverted versions; preserves responsibilities and completion dates when unrelated tasks change; persists a paused review, keeps its step when rescheduling, and finishes with a date. Not rerun by FIN-00.
