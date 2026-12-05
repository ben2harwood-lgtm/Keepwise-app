# FIN-P5 — DNS application, KW016 explanation and KW029 guidance

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-p5`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW016, KW027, KW029.

Owns DNS use of ResultCard, not features/_kit/. content/repair/ is absent at baseline and reserved solely here for demonstrated missing repair content. Source/real-device review still required.

Dependencies (merged, pinned and relevant interface frozen): FIN-P2, FIN-H10. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/dns-check/manifest.ts`
- `features/dns-check/ui/`
- `content/repair/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-p5/`
- `docs/ultimate/ledger/FIN-P5.md`
- `docs/ultimate/later/FIN-P5.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/dns-check/manifest.ts`
- `features/dns-check/ui/check.module.css`
- `features/dns-check/ui/index.tsx`
- `features/dns-check/ui/result.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW016 **Explain the result** | Give a concise explanation, uncertainty, source or signal, and a useful next step for every check. | Build; W19; R2 → R4 | A user can distinguish evidence from inference and unknowns. |

| KW027 **Control-status checks** | Read only the settings exposed by supported interfaces and show current observed state. | Integrate; W11–W15 for R1; W49 for R5; R1 narrow Mac → R5 | No inference about unrelated controls or inaccessible apps. First release is only the declared Mac system-DNS method; other platforms require new evidence. |

| KW029 **Filtering-provider connection** | Configure or connect an evaluated browser, device or network filtering service. | Integrate; W11–W15 for R1; W49 for R5; R1 setup/test → R5 connector | Coverage, failure states, bypass limitations and third-party cost are clear. |

## Reuse and implementation/import evidence

- `features/dns-check/ui/index.tsx`: imports `react`, `@/contracts/probe-result`, `@/features/_kit/result`, `../adapter/cloudflare-families`, `../logic/classify`, `./result`, `./check.module.css`.
- `features/dns-check/ui/result.ts`: exports `outcomes`, `method`, `untested`, `reasonText`, `nextStepsFor`, `FileRead`, `readResultsFile`, `syntheticDecision`; imports `@/contracts/evidence-receipt`, `@/contracts/probe-result`, `../adapter/cloudflare-families`, `../fixtures/blocked.json`, `../fixtures/ordinary.json`, `../fixtures/retest.json`, `../logic/classify`.

## Existing read-only check evidence

- `tests/ult/p5/setup-check.test.tsx`: registers a dark adult capability and keeps the file chooser behind consent; rejects oversized files before reading and accepts the exact byte limit; reports unreadable files without passing browser error details to the result. Not rerun by FIN-00.
