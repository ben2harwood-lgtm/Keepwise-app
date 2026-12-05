# FIN-H6 — Supported platform catalogue and walkthrough decisions

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-h6`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW024, KW025, KW030, KW043, KW044, KW045.

Reuse PlatformExplorer, getPlatformCatalogue, first-phone facts and existing guides read-only; any needed edits to unallocated legacy files require an exact coordinator card amendment. Actual device/version tests remain G-MAC or relevant device gate.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/platform-guides/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-h6/`
- `docs/ultimate/ledger/FIN-H6.md`
- `docs/ultimate/later/FIN-H6.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/platform-guides/guidance.ts`
- `features/platform-guides/manifest.ts`
- `features/platform-guides/ui/choices.tsx`
- `features/platform-guides/ui/index.tsx`
- `features/platform-guides/ui/layout.module.css`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW024 **Supported-device walkthroughs** | Guide setup across a declared set of phones, computers, consoles, browsers and home equipment. | Build; W32; R3–R4 | Instructions are tested on the declared version and account type. |

| KW025 **Settings troubleshooting** | Offer alternatives for missing menus, different versions and unsupported account configurations. | Build; W32; R3–R4 | A mismatch returns a supported route or an honest gap. |

| KW030 **New-device and travel checklist** | Prepare updates, locks, backup, recovery and appropriate connection settings for a change in circumstances. | Build; W32; R3–R4 | Each item has a useful action and a truthful completion method. |

| KW043 **Platform safety catalogue** | Maintain source-backed profiles for games, social apps, messaging and AI services. | Build; W32; R3–R4 | Age requirements, contact exposure, controls and check dates remain distinct. |

| KW044 **Before-you-allow-it comparison** | Compare supported services and preview relevant actions and household-rule changes. | Build; W32; R3–R4 | Unknown data is visible; no universally-safe rating. |

| KW045 **Gaming and spending setup** | Guide supported chat, friend, purchase, gifting and account-protection controls. | Build; W32; R3–R4 | Coverage is tested for each declared platform. |

## Reuse and implementation/import evidence

- `features/platform-guides/guidance.ts`: exports `sources`, `Fact`, `factLabels`, `guideProfile`, `householdRules`, `gaming`, `preparation`, `mismatchRoutes`; imports `../../lib/first-phone/facts`.
- `features/platform-guides/ui/choices.tsx`: exports `GuideComparison`, `DeviceHelp`, `GameSetup`, `DevicePreparation`; imports `react`, `../../../lib/first-phone/facts`, `../guidance`, `./layout.module.css`.
- `features/platform-guides/ui/index.tsx`: imports `react`, `../../../components/PlatformExplorer`, `../../../lib/catalogue`, `../../../lib/first-phone/facts`, `./choices`, `./layout.module.css`.

## Existing read-only check evidence

- `tests/ultimate-platform-guides.test.tsx`: registers one draft preview with declared provider sources; reuses all 19 existing and 31 prepared guide records and the interactive explorer; separates provider eligibility, experience rating, contact and controls with their evidence. Not rerun by FIN-00.
- `tests/catalogue.test.ts`: maps all 19 existing guides back to their unchanged source files and route loader; merges exactly 31 prepared guides with the 19 unchanged MDX projections; retains declared dates without turning them into reviews or device tests. Not rerun by FIN-00.
- `tests/platform-explorer.test.tsx`: starts with exactly 50 guides and does not mutate their metadata; keeps the hub to one catalogue link and reserves interactive search for the index; searches prepared and existing guides together without inventing age coverage. Not rerun by FIN-00.
