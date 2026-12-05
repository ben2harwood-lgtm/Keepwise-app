# FIN-H3 — Request decision workflows

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h3`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW011, KW012, KW013, KW014, KW015.

One existing workflow runner covers seller, payment, offer, callback and impersonation. Sensitive additions stay held. No sender/bank-owner verification or transactions.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/request-workflows/`
- `content/workflows/request-workflows/`
- `content/sources/request-workflows/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h3/`
- `docs/ultimate/ledger/FIN-H3.md`
- `docs/ultimate/later/FIN-H3.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/request-workflows/manifest.ts`
- `features/request-workflows/preview.ts`
- `features/request-workflows/runner.ts`
- `features/request-workflows/ui/index.tsx`
- `features/request-workflows/ui/workflows.module.css`
- `content/workflows/request-workflows/call.json`
- `content/workflows/request-workflows/impersonation.json`
- `content/workflows/request-workflows/offer.json`
- `content/workflows/request-workflows/payment-request.json`
- `content/workflows/request-workflows/seller.json`
- `content/sources/request-workflows/h3-companies-house.json`
- `content/sources/request-workflows/h3-fca-firm-checker.json`
- `content/sources/request-workflows/h3-ncsc-shopping.json`
- `content/sources/request-workflows/h3-report-fraud-recruitment.json`
- `content/sources/request-workflows/h3-report-fraud-rental.json`
- `content/sources/request-workflows/h3-report-fraud-romance.json`
- `content/sources/request-workflows/h3-take-five-impersonation.json`
- `content/sources/request-workflows/h3-take-five-invoice.json`
- `content/sources/request-workflows/h3-take-five-purchase.json`
- `content/sources/request-workflows/h3-trading-standards-price.json`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW011 **Website and seller due-diligence helper** | Combine available business details, domain signals and inconsistencies into questions to resolve. | Build + integrate; W37; R3–R4 | No score is presented as proof that a seller will deliver. |

| KW012 **Payment-request verification workflow** | Guide a user through independent confirmation of a new payee or changed payment instructions. | Build; W37; R3–R4 | The app neither verifies a bank account owner nor initiates transfers. |

| KW013 **Offer and advert checker** | Examine a selected shopping, job, rental or investment claim and show appropriate checking routes. | Build + integrate; W37; R3–R4 | A promotional claim is never converted into a guarantee or investment recommendation. |

| KW014 **Call-verification assistant** | Provide an accessible pause-and-check workflow and trusted callback preparation. | Build; W37; R3–R4 | Caller ID or a familiar voice is not treated as identity verification. |

| KW015 **Catfishing and manipulation check** | Offer structured adult self-checks for secrecy, pressure, inconsistencies and escalating requests. | Build; W37; R3–R4 | No allegation, diagnosis or covert investigation is generated. |

## Reuse and implementation/import evidence

- `features/request-workflows/preview.ts`: exports `requestWorkflowPreview`; imports `../../contracts/workflow`.
- `features/request-workflows/runner.ts`: exports `WorkflowView`, `viewWorkflow`; imports `../../contracts/workflow`.
- `features/request-workflows/ui/index.tsx`: exports `RequestWorkflowRunner`; imports `react`, `../../../contracts/workflow`, `../preview`, `../runner`, `./workflows.module.css`.

## Existing read-only check evidence

- `tests/ult/h3/workflows.test.tsx`: covers KW011–015 with traceable sources and holds the sensitive record; preserves the payment action and requires a separately obtained contact; keeps seller confirmation uncertain and calls for a separate callback. Not rerun by FIN-00.
