# FIN-H4 — Account guidance and recovery readiness

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h4`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW032, KW033, KW034, KW035.



Dependencies (merged, pinned and relevant interface frozen): FIN-SHELL. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/account-guidance/`
- `content/workflows/account-guidance/`
- `content/sources/account-guidance/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h4/`
- `docs/ultimate/ledger/FIN-H4.md`
- `docs/ultimate/later/FIN-H4.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/account-guidance/manifest.ts`
- `features/account-guidance/preview.ts`
- `features/account-guidance/state.ts`
- `features/account-guidance/ui/account-guidance-with-slices.tsx`
- `features/account-guidance/ui/account-guidance.tsx`
- `features/account-guidance/ui/index.tsx`
- `content/workflows/account-guidance/authentication-setup.json`
- `content/workflows/account-guidance/breach-to-repair.json`
- `content/workflows/account-guidance/permission-review.json`
- `content/workflows/account-guidance/recovery-readiness.json`
- `content/sources/account-guidance/google-connections.json`
- `content/sources/account-guidance/google-passkeys.json`
- `content/sources/account-guidance/google-password-manager.json`
- `content/sources/account-guidance/google-recovery-options.json`
- `content/sources/account-guidance/google-sessions.json`
- `content/sources/account-guidance/google-two-step.json`
- `content/sources/account-guidance/ncsc-breach.json`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW032 **Breach-to-repair workflow** | Translate a supported exposure signal into source-backed account recovery and security tasks. | Build; W33; R3–R4 | Actions are matched to the evidence without claiming the account is compromised. |

| KW033 **Authentication setup** | Guide password-manager, passkey and multifactor setup for selected services. | Build; W33; R3–R4 | No password, recovery code or authentication secret is uploaded to KeepWise. |

| KW034 **Recovery readiness planner** | Help adults record which recovery preparations are complete and where secure instructions are held. | Build; W33; R3–R4 | The record contains readiness metadata, not access secrets. |

| KW035 **Account-permission review** | Guide review of connected apps, logged-in sessions and recovery methods on supported services. | Build + integrate; W33; R3–R4 | Only supported observations are automated; revoking access remains explicit. |

## Reuse and implementation/import evidence

- `features/account-guidance/preview.ts`: exports `SourceLink`, `sources`, `PracticeChoice`, `breachChoices`, `setupChoices`, `accessChoices`; imports .
- `features/account-guidance/state.ts`: exports `storageOptions`, `readinessChecks`, `Readiness`, `emptyReadiness`, `readSlice`; imports `../../contracts/primitives`.
- `features/account-guidance/ui/account-guidance-with-slices.tsx`: exports `AccountGuidanceWithSlices`; imports `react`, `../../../lib/member/types`, `../../_shell/generated-state`, `./account-guidance`.
- `features/account-guidance/ui/account-guidance.tsx`: exports `AccountGuidance`; imports `react`, `../../../lib/member/types`, `../../../lib/member/browser`, `../preview`, `../state`.
- `features/account-guidance/ui/index.tsx`: imports `../../../lib/member/content`, `./account-guidance-with-slices`.

## Existing read-only check evidence

- `tests/ult/h4/account-guidance.test.tsx`: keeps the registration preview-only and covers four capabilities in its editorial records; keeps an unclear or contact-only notice separate from password exposure; keeps preview links and dates aligned with the versioned official sources. Not rerun by FIN-00.
- `tests/ult/h4/route-boundary.test.tsx`: passes only serializable member choices across the route boundary. Not rerun by FIN-00.
