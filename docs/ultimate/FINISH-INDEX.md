# FINISH-INDEX — revision 3 delivery scope map

Private FIN-00 source inspection, 29 November 2026. Source baseline `ultimate` at `e87959070a324483e28033f2d1ab64d050db5cd5`; candidate branch `ult/fin-00`. This map records implementation presence and residual audit ownership, not acceptance/publication/release. The exact dashboard patch is applied; runtime checks are held as recorded in FIN-00-RECEIPT.md.

Authorities: Finish Plan revision3 SHA256 `fd2194fc89679c56184a06f0f02a59fb5a135ece8efd6e4ac65ecbddf454136d`; amended 27Nov specification SHA256 `ac4db7cba847e2af6f9e61d023b96e31786f644143e84b03d18f8e8ee6710ffe`. Part B governs behaviour; Part A allocation and rev3 amendments govern ownership. Historical CAPABILITY-CROSSWALK.md and CURRICULUM-CROSSWALK.md are preserved as baseline sources, never updated to imply current delivery. Every downstream card is a scoped proposal requiring sole-coordinator admission and an actual pinned base.

Each capability below lists every identified local/shared/held delivery scope. Full exact files, imports/exports, tests and acceptance requirements are in its linked owning cards. Tests are source evidence only and have not been rerun for FIN-00. A manifest is registration, never proof of full scope. “Folded” means traced in implementation/imports or authored records, not missing merely for lacking a manifest. Any unproved acceptance sentence remains for the owning audit; no complete capability is accepted by this map.

## Fixed allocation and mandatory splits

- FIN-H12 alone: features/ultimate-demo/. FIN-L1: lesson-player/ and academy/lesson/. FIN-L2: simulation-player/ and academy/sim/ (L2a/L2b consolidated). FIN-L3: academy-missions/ and academy/mission/. FIN-L4: academy-roles/ and academy/roles/.
- FIN-H10 alone owns features/_kit/ and shared KW016 result presentation. FIN-P5 owns its DNS application/KW029 setup; FIN-SC3 its scam-result application.
- H9 split: ROUTING (shared provider changes.ts/editorial/server projection), CORRECTIONS (withdrawal entry journey), BRIEFING (digest/event and shared ChangePanel), COVERAGE (coverage/provider-state and review.ts). Shared functions stay in their existing file under its sole owner; consumer gaps return to that provider before frozen consumers proceed. No duplicated functions or simultaneous file writers.
- Learning split: FIN-CONTENT publication catalogue/compile boundary; FIN-L1 catalogue loading/lesson journey; FIN-L2 simulation engine/player; FIN-L3 mission/progress; FIN-L4 role/accessibility. Track authors alone own authored records/variants/sources.
- Additional independent mechanisms split into H10 formats/pack, H11 conversation/trial/export/paired guidance/handshake, H13 move/continuity, H16 memory/companion, H17 creator/earnings and T8 compiler/clues. Existing common workflow runners remain single jobs.
- Money lane serial M1→M2→M3→M4→M5; M6 follows all plus H12/H18/accepted SHELL integration. Browser identity clearing is exclusively FIN-SHELL, explicitly required by M3. Money providers own separate existing files; cross-file repairs return to that exclusive owner. M1 names the parked erasure routes/migration/local-stack/rehearsal scripts and tests; the full reconciliation diff still needs pinning before construction. M1 merges the complete parked lib/billing/confirmation.ts and importing test/helper pair, then transfers them serially to M2; FIN-00 already preserves the CONVERGE refund lines.

Every job additionally owns only its disjoint new tests/ult/fin-<leaf>/, docs/ultimate/ledger/<job>.md and later/<job>.md roots as enumerated on the card. Historical tests are read-only reuse evidence except the exact parked-integration test paths reserved solely to M1; no shared test file is allocated to multiple authors. No package.json/lockfile change: a named-library card with an exclusive writer is required. No launch/signpost/emergency edits. This map assigns delivery files, not blanket ownership of unrelated legacy code; unallocated legacy edits stop for coordinator reconstruction.

## Dependencies from actual consumers

T8/H17 after T1; H13 after T3; H15 after H1 and relevant H9 provider/consumer leaves; H18 after H1/T16; T13 after H1; L3/L4 after L1/L2; T11/T13/privacy sweep after M3 identity-clearing frozen with SHELL. H14 imports restore drill; H16/H17/T9/T10/T14 reuse simulation player. Shared additive contracts/publication changes freeze before affected consumers; unaffected leaves need not wait. FIN-X3 follows each author, records findings separately and rechecks serial owner corrections before acceptance. X1/X2/X4 inspect pinned merged targets and delta-check subsequent changes. FIN-INT follows selected accepted leaves and gates; FIN-REL is a proposal only.

## KW001–KW136 delivery scopes


### KW001

Requirement: | KW001 **Personal family programme** | Choose broad household needs and receive an editable sequence of protection, learning and practice tasks. | Build; W20; R3 | Relevant inputs produce different explainable programmes; unsupported needs stay visible. |

- **Local/shared audit scope** — [FIN-H1](cards/FIN-H1.md): Household programme, next action, evidence and life events. Exact files: `features/household-home/journeys.ts`, `features/household-home/manifest.ts`, `features/household-home/programme.ts`, `features/household-home/state.ts`, `features/household-home/ui/home-view.tsx`, `features/household-home/ui/home.tsx`, `features/household-home/ui/index.tsx`.


### KW002

Requirement: | KW002 **Next-action home** | Present the next useful action, relevant change and optional practice activity in one calm view. | Build; W20; R3 | Every card opens the correct current action and preserves progress. |

- **Local/shared audit scope** — [FIN-00](cards/FIN-00.md): Dashboard application and delivery map. Exact files: `app/library/page.tsx`, `app/library/dashboard.module.css`, `app/library/first-phone/page.tsx`, `app/library/first-phone/pack/page.tsx`, `lib/member/ui.tsx`.

- **Local/shared audit scope** — [FIN-H1](cards/FIN-H1.md): Household programme, next action, evidence and life events. Exact files: `features/household-home/journeys.ts`, `features/household-home/manifest.ts`, `features/household-home/programme.ts`, `features/household-home/state.ts`, `features/household-home/ui/home-view.tsx`, `features/household-home/ui/home.tsx`, `features/household-home/ui/index.tsx`.

- **Local/shared audit scope** — [FIN-H12](cards/FIN-H12.md): Fictional demo and honest availability catalogue. Exact files: `features/ultimate-demo/availability.ts`, `features/ultimate-demo/manifest.ts`, `features/ultimate-demo/sample.ts`, `features/ultimate-demo/ui/demo.tsx`, `features/ultimate-demo/ui/index.tsx`.


### KW003

Requirement: | KW003 **Protection record** | Record what was configured, when, by whom and whether it was confirmed or technically checked. | Build; W20; R3 | Manual confirmation never appears as automatic verification. |

- **Local/shared audit scope** — [FIN-H1](cards/FIN-H1.md): Household programme, next action, evidence and life events. Exact files: `features/household-home/journeys.ts`, `features/household-home/manifest.ts`, `features/household-home/programme.ts`, `features/household-home/state.ts`, `features/household-home/ui/home-view.tsx`, `features/household-home/ui/home.tsx`, `features/household-home/ui/index.tsx`.


### KW004

Requirement: | KW004 **Private and shared spaces** | Separate each adult’s concerns from household tasks and explicitly shared information. | Build; W07; R3 | A family payer cannot inspect another adult’s private workspace. |

- **Local/shared audit scope** — [FIN-SHELL](cards/FIN-SHELL.md): Member state, route access and accountless help integration. Exact files: `features/_shell/`, `features/household-data/`, `lib/member/state.ts`, `lib/member/types.ts`, `lib/member/browser.ts`, `app/library/x/` (complete exact inventory on card).

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Local/shared audit scope** — [ULT-M3](cards/ULT-M3.md): Adult identity boundaries and private state clearing. Exact files: `lib/access.ts`, `lib/auth/complete.ts`, `lib/auth/policy.ts`, `lib/auth/session.ts`.

- **Held additional scope**: Adult-to-adult shared spaces/grants. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW005

Requirement: | KW005 **Life-event programmes** | Reuse the core system for new devices, first phone, secondary school, university, travel and supporting relatives. | Build; W20; R3 | Each programme assembles maintained components rather than duplicated guidance. |

- **Local/shared audit scope** — [FIN-H1](cards/FIN-H1.md): Household programme, next action, evidence and life events. Exact files: `features/household-home/journeys.ts`, `features/household-home/manifest.ts`, `features/household-home/programme.ts`, `features/household-home/state.ts`, `features/household-home/ui/home-view.tsx`, `features/household-home/ui/home.tsx`, `features/household-home/ui/index.tsx`.


### KW006

Requirement: | KW006 **Data and account controls** | Provide export, account recovery, deletion, sharing controls and usable cancellation. | Build; W09; R3 | A customer can manage access and their data without founder intervention. |

- **Local/shared audit scope** — [FIN-SHELL](cards/FIN-SHELL.md): Member state, route access and accountless help integration. Exact files: `features/_shell/`, `features/household-data/`, `lib/member/state.ts`, `lib/member/types.ts`, `lib/member/browser.ts`, `app/library/x/` (complete exact inventory on card).

- **Local/shared audit scope** — [ULT-M1](cards/ULT-M1.md): Reconcile parked complete changes and account erasure. Exact files: `app/api/account/`, `app/auth/delete-account/`, `app/account/delete/`, `lib/account-erasure.ts`, `supabase/migrations/`, `scripts/local-stack/config.mjs`, `scripts/local-stack/stand-in.mjs`, `scripts/local-stack/renewal-rehearsal.mjs`, `docs/launch/LOCAL_RUN.md`, `tests-db/local-stack.test.ts`, `tests/account-erasure.test.tsx`, `tests/billing-confirmation.test.ts`, `tests/renewal-rehearsal.test.ts`, `tests/helpers/fake-confirmation-sender.ts` (complete exact inventory on card).

- **Local/shared audit scope** — [ULT-M4](cards/ULT-M4.md): Server export/deletion retention and account controls. Exact files: `app/account/page.tsx`, `app/account/BrowserPrivacy.tsx`, `app/account/receipt/page.tsx`.

- **Held additional scope**: Sharing controls requiring server grants. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW007

Requirement: | KW007 **Message scam assistant** | An adult selects or pastes redacted text to inspect requests, pressure, suspicious claims and verification options. | Build + integrate; W19; R2 → R4 | Known limitations, missed cases and false alarms are evaluated before release. First prototype performs no message transmission, URL fetching or runtime-model analysis. |

- **Local/shared audit scope** — [FIN-SC1](cards/FIN-SC1.md): Scam rules, reviewed-action drafts and development fixtures. Exact files: `content/rules/scam/pack.json`, `content/advice/scam/pack.json`, `evaluation/scam/dev/cases.json`.

- **Local/shared audit scope** — [FIN-SC2](cards/FIN-SC2.md): Pure request analyser and text-span provider. Exact files: `features/request-check/logic/analyse.ts`, `features/request-check/logic/bundle.ts`, `features/request-check/logic/matching.ts`, `features/request-check/logic/text-span.ts`.

- **Local/shared audit scope** — [FIN-SC3](cards/FIN-SC3.md): Request-check UI, result application and isolated route. Exact files: `features/request-check/manifest.ts`, `features/request-check/ui/`, `features/request-check/isolated/` (complete exact inventory on card).


### KW008

Requirement: | KW008 **Link reputation check** | Check selected URLs against licensed threat signals and explain the result and its age. | Integrate; W47; R5 | An unlisted URL is not labelled guaranteed safe. |

- **Held delivery** (W47): Licensed threat data and egress/SSRF/privacy/outage evidence. No runtime write roots or build permission. Future separately authorised card only.


### KW009

Requirement: | KW009 **QR decoder and destination preview** | Decode a QR code locally where practical and show its destination or action before opening anything. | Build; W38; R4 | Decoding never automatically opens a link, joins Wi-Fi or initiates payment. |

- **Local/shared audit scope** — [FIN-T2](cards/FIN-T2.md): Inert QR destination and domain comparison. Exact files: `features/link-and-qr/` (complete exact inventory on card).


### KW010

Requirement: | KW010 **Lookalike-domain explainer** | Highlight relevant differences between an expected domain and a supplied address. | Build; W38; R4 | Mixed scripts, subdomains and common deceptive patterns have tested handling. |

- **Local/shared audit scope** — [FIN-T2](cards/FIN-T2.md): Inert QR destination and domain comparison. Exact files: `features/link-and-qr/` (complete exact inventory on card).


### KW011

Requirement: | KW011 **Website and seller due-diligence helper** | Combine available business details, domain signals and inconsistencies into questions to resolve. | Build + integrate; W37; R3–R4 | No score is presented as proof that a seller will deliver. |

- **Local/shared audit scope** — [FIN-H3](cards/FIN-H3.md): Request decision workflows. Exact files: `features/request-workflows/`, `content/workflows/request-workflows/`, `content/sources/request-workflows/` (complete exact inventory on card).


### KW012

Requirement: | KW012 **Payment-request verification workflow** | Guide a user through independent confirmation of a new payee or changed payment instructions. | Build; W37; R3–R4 | The app neither verifies a bank account owner nor initiates transfers. |

- **Local/shared audit scope** — [FIN-H3](cards/FIN-H3.md): Request decision workflows. Exact files: `features/request-workflows/`, `content/workflows/request-workflows/`, `content/sources/request-workflows/` (complete exact inventory on card).


### KW013

Requirement: | KW013 **Offer and advert checker** | Examine a selected shopping, job, rental or investment claim and show appropriate checking routes. | Build + integrate; W37; R3–R4 | A promotional claim is never converted into a guarantee or investment recommendation. |

- **Local/shared audit scope** — [FIN-H3](cards/FIN-H3.md): Request decision workflows. Exact files: `features/request-workflows/`, `content/workflows/request-workflows/`, `content/sources/request-workflows/` (complete exact inventory on card).


### KW014

Requirement: | KW014 **Call-verification assistant** | Provide an accessible pause-and-check workflow and trusted callback preparation. | Build; W37; R3–R4 | Caller ID or a familiar voice is not treated as identity verification. |

- **Local/shared audit scope** — [FIN-H3](cards/FIN-H3.md): Request decision workflows. Exact files: `features/request-workflows/`, `content/workflows/request-workflows/`, `content/sources/request-workflows/` (complete exact inventory on card).


### KW015

Requirement: | KW015 **Catfishing and manipulation check** | Offer structured adult self-checks for secrecy, pressure, inconsistencies and escalating requests. | Build; W37; R3–R4 | No allegation, diagnosis or covert investigation is generated. |

- **Local/shared audit scope** — [FIN-H3](cards/FIN-H3.md): Request decision workflows. Exact files: `features/request-workflows/`, `content/workflows/request-workflows/`, `content/sources/request-workflows/` (complete exact inventory on card).


### KW016

Requirement: | KW016 **Explain the result** | Give a concise explanation, uncertainty, source or signal, and a useful next step for every check. | Build; W19; R2 → R4 | A user can distinguish evidence from inference and unknowns. |

- **Local/shared audit scope** — [FIN-H10](cards/FIN-H10.md): Shared result presentation and My Way task supports. Exact files: `features/_kit/`, `features/my-way/`, `features/simple-adult-view/`, `features/low-data-resume/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-P5](cards/FIN-P5.md): DNS application, KW016 explanation and KW029 guidance. Exact files: `features/dns-check/manifest.ts`, `features/dns-check/ui/check.module.css`, `features/dns-check/ui/index.tsx`, `features/dns-check/ui/result.ts`.

- **Local/shared audit scope** — [FIN-SC3](cards/FIN-SC3.md): Request-check UI, result application and isolated route. Exact files: `features/request-check/manifest.ts`, `features/request-check/ui/`, `features/request-check/isolated/` (complete exact inventory on card).


### KW017

Requirement: | KW017 **Content Credentials reader** | Inspect supported C2PA provenance and show recorded origin, edits, signer and validation state. | Build + integrate; W39; R4 | Missing credentials and processing errors remain distinct; provenance is not truth. |

- **Local/shared audit scope** — [FIN-T7](cards/FIN-T7.md): Content credentials, context and claim workspace. Exact files: `features/evidence-workspace/C2PA-LICENSE.txt`, `features/evidence-workspace/credentials.ts`, `features/evidence-workspace/manifest.ts`, `features/evidence-workspace/practice.ts`, `features/evidence-workspace/ui/credential-reader.tsx`, `features/evidence-workspace/ui/index.tsx`, `features/evidence-workspace/ui/workspace.module.css`, `content/sources/evidence-workspace/t7-c2pa-explainer.json`, `content/sources/evidence-workspace/t7-google-image-search.json`.


### KW018

Requirement: | KW018 **Source and context tracing** | Help an adult examine earlier appearances, original publication and missing context through supported search tools. | Integrate; W39; R4 | Search limitations and source dates are visible; no identity inference from a face. |

- **Local/shared audit scope** — [FIN-T7](cards/FIN-T7.md): Content credentials, context and claim workspace. Exact files: `features/evidence-workspace/C2PA-LICENSE.txt`, `features/evidence-workspace/credentials.ts`, `features/evidence-workspace/manifest.ts`, `features/evidence-workspace/practice.ts`, `features/evidence-workspace/ui/credential-reader.tsx`, `features/evidence-workspace/ui/index.tsx`, `features/evidence-workspace/ui/workspace.module.css`, `content/sources/evidence-workspace/t7-c2pa-explainer.json`, `content/sources/evidence-workspace/t7-google-image-search.json`.


### KW019

Requirement: | KW019 **Claim corroboration workspace** | Compare a selected factual claim with relevant primary sources and preserve unresolved disagreements. | Build + integrate; W39; R4 | Unsupported conclusions are withheld rather than filled with invented citations. |

- **Local/shared audit scope** — [FIN-T7](cards/FIN-T7.md): Content credentials, context and claim workspace. Exact files: `features/evidence-workspace/C2PA-LICENSE.txt`, `features/evidence-workspace/credentials.ts`, `features/evidence-workspace/manifest.ts`, `features/evidence-workspace/practice.ts`, `features/evidence-workspace/ui/credential-reader.tsx`, `features/evidence-workspace/ui/index.tsx`, `features/evidence-workspace/ui/workspace.module.css`, `content/sources/evidence-workspace/t7-c2pa-explainer.json`, `content/sources/evidence-workspace/t7-google-image-search.json`.


### KW020

Requirement: | KW020 **Deepfake analysis signal** | Evaluate a specialist detector on declared media types as one supporting signal. | Research; W53; RX | Measured false positives, misses and unknown media determine whether it ships. |

- **Held delivery** (W53): Research and representative evaluation; may never ship. No runtime write roots or build permission. Future separately authorised card only.


### KW021

Requirement: | KW021 **AI-answer verification trainer** | Teach users to check citations, calculations, dates and unsupported assertions in AI answers. | Build; W39; R4 | Unseen exercises test checking behaviour rather than confidence alone. |

- **Local/shared audit scope** — [FIN-T7](cards/FIN-T7.md): Content credentials, context and claim workspace. Exact files: `features/evidence-workspace/C2PA-LICENSE.txt`, `features/evidence-workspace/credentials.ts`, `features/evidence-workspace/manifest.ts`, `features/evidence-workspace/practice.ts`, `features/evidence-workspace/ui/credential-reader.tsx`, `features/evidence-workspace/ui/index.tsx`, `features/evidence-workspace/ui/workspace.module.css`, `content/sources/evidence-workspace/t7-c2pa-explainer.json`, `content/sources/evidence-workspace/t7-google-image-search.json`.


### KW022

Requirement: | KW022 **Prompt privacy check** | Locally flag possible secrets and identifying details in text the adult deliberately selects before sharing with AI. | Build; W40; R3–R4 | No background capture; failures are disclosed and flagged content can be edited. |

- **Local/shared audit scope** — [FIN-T6](cards/FIN-T6.md): Selected fictional prompt privacy hints. Exact files: `features/prompt-privacy/logic/check.ts`, `features/prompt-privacy/manifest.ts`, `features/prompt-privacy/ui/index.tsx`, `content/sources/household-skills-actions/household-prompt-privacy-ncsc.json`.


### KW023

Requirement: | KW023 **Family impersonation rehearsal** | Practise verifying a fictional urgent request and agreeing an independent checking routine. | Build; W27; R3 | No real relative’s voice is cloned and no secret phrase is stored. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW024

Requirement: | KW024 **Supported-device walkthroughs** | Guide setup across a declared set of phones, computers, consoles, browsers and home equipment. | Build; W32; R3–R4 | Instructions are tested on the declared version and account type. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW025

Requirement: | KW025 **Settings troubleshooting** | Offer alternatives for missing menus, different versions and unsupported account configurations. | Build; W32; R3–R4 | A mismatch returns a supported route or an honest gap. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW026

Requirement: | KW026 **Native parental-control connector** | Use approved native frameworks for specific consented controls on supported devices. | Integrate; W49; R5 | Permissions, platform approval, supported actions and revocation work. |

- **Held delivery** (W49): Actual platform permission and device matrix. No runtime write roots or build permission. Future separately authorised card only.


### KW027

Requirement: | KW027 **Control-status checks** | Read only the settings exposed by supported interfaces and show current observed state. | Integrate; W11–W15 for R1; W49 for R5; R1 narrow Mac → R5 | No inference about unrelated controls or inaccessible apps. First release is only the declared Mac system-DNS method; other platforms require new evidence. |

- **Local/shared audit scope** — [FIN-P1](cards/FIN-P1.md): Fixed DNS adapter, acceptance fixtures and support matrix. Exact files: `features/dns-check/adapter/`, `features/dns-check/fixtures/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-P2](cards/FIN-P2.md): Three-outcome DNS classifier. Exact files: `features/dns-check/logic/classify.ts`.

- **Local/shared audit scope** — [FIN-P3](cards/FIN-P3.md): Read-only native Mac probe. Exact files: `companion/mac-probe/.gitignore`, `companion/mac-probe/Package.swift`, `companion/mac-probe/README.md`, `companion/mac-probe/Sources/MacProbe/CLI.swift`, `companion/mac-probe/Sources/MacProbe/HTTPSControl.swift`, `companion/mac-probe/Sources/MacProbe/Probe.swift`, `companion/mac-probe/Sources/MacProbe/SystemDNS.swift`, `companion/mac-probe/Tests/MacProbeTests/EchoTests.swift`, `companion/mac-probe/Tests/MacProbeTests/ProbeTests.swift`.

- **Local/shared audit scope** — [FIN-P4](cards/FIN-P4.md): Fixed fresh-challenge echo endpoint. Exact files: `app/api/check/echo/route.ts`.

- **Local/shared audit scope** — [FIN-P5](cards/FIN-P5.md): DNS application, KW016 explanation and KW029 guidance. Exact files: `features/dns-check/manifest.ts`, `features/dns-check/ui/check.module.css`, `features/dns-check/ui/index.tsx`, `features/dns-check/ui/result.ts`.

- **Held additional scope**: Other native controls/platforms beyond narrow Mac system-resolver IPv4 test. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW028

Requirement: | KW028 **Protection-change notices** | Notify a consenting adult when an observed supported control changes or becomes unavailable. | Integrate; W49; R5 | A stale or disconnected integration is distinguished from a disabled protection. |

- **Held delivery** (W49): Actual observed native connector, consent and disconnected/stale handling. No runtime write roots or build permission. Future separately authorised card only.


### KW029

Requirement: | KW029 **Filtering-provider connection** | Configure or connect an evaluated browser, device or network filtering service. | Integrate; W11–W15 for R1; W49 for R5; R1 setup/test → R5 connector | Coverage, failure states, bypass limitations and third-party cost are clear. |

- **Local/shared audit scope** — [FIN-P1](cards/FIN-P1.md): Fixed DNS adapter, acceptance fixtures and support matrix. Exact files: `features/dns-check/adapter/`, `features/dns-check/fixtures/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-P5](cards/FIN-P5.md): DNS application, KW016 explanation and KW029 guidance. Exact files: `features/dns-check/manifest.ts`, `features/dns-check/ui/check.module.css`, `features/dns-check/ui/index.tsx`, `features/dns-check/ui/result.ts`.

- **Held additional scope**: Native provider connector beyond manual setup and narrow DNS test. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW030

Requirement: | KW030 **New-device and travel checklist** | Prepare updates, locks, backup, recovery and appropriate connection settings for a change in circumstances. | Build; W32; R3–R4 | Each item has a useful action and a truthful completion method. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW031

Requirement: | KW031 **Adult breach alerts** | Notify a consenting, verified adult about supported breach signals for their own accounts. | Integrate; W50; R5 | Ownership checks, notification privacy, licensing and unknown coverage are respected. |

- **Held delivery** (W50): Licensed feed, verified adult ownership and private notifications. No runtime write roots or build permission. Future separately authorised card only.


### KW032

Requirement: | KW032 **Breach-to-repair workflow** | Translate a supported exposure signal into source-backed account recovery and security tasks. | Build; W33; R3–R4 | Actions are matched to the evidence without claiming the account is compromised. |

- **Local/shared audit scope** — [FIN-H4](cards/FIN-H4.md): Account guidance and recovery readiness. Exact files: `features/account-guidance/`, `content/workflows/account-guidance/`, `content/sources/account-guidance/` (complete exact inventory on card).


### KW033

Requirement: | KW033 **Authentication setup** | Guide password-manager, passkey and multifactor setup for selected services. | Build; W33; R3–R4 | No password, recovery code or authentication secret is uploaded to KeepWise. |

- **Local/shared audit scope** — [FIN-H4](cards/FIN-H4.md): Account guidance and recovery readiness. Exact files: `features/account-guidance/`, `content/workflows/account-guidance/`, `content/sources/account-guidance/` (complete exact inventory on card).


### KW034

Requirement: | KW034 **Recovery readiness planner** | Help adults record which recovery preparations are complete and where secure instructions are held. | Build; W33; R3–R4 | The record contains readiness metadata, not access secrets. |

- **Local/shared audit scope** — [FIN-H4](cards/FIN-H4.md): Account guidance and recovery readiness. Exact files: `features/account-guidance/`, `content/workflows/account-guidance/`, `content/sources/account-guidance/` (complete exact inventory on card).


### KW035

Requirement: | KW035 **Account-permission review** | Guide review of connected apps, logged-in sessions and recovery methods on supported services. | Build + integrate; W33; R3–R4 | Only supported observations are automated; revoking access remains explicit. |

- **Local/shared audit scope** — [FIN-H4](cards/FIN-H4.md): Account guidance and recovery readiness. Exact files: `features/account-guidance/`, `content/workflows/account-guidance/`, `content/sources/account-guidance/` (complete exact inventory on card).

- **Held additional scope**: Automated provider permission observations/revocation. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW036

Requirement: | KW036 **Identity restoration route** | Help a user reach a contracted or official identity-restoration service when appropriate. | Partner; W52; R5 | Country, eligibility, provider responsibility and actual availability are established. |

- **Held delivery** (W52): Official/contracted route, country/eligibility and actual availability. No runtime write roots or build permission. Future separately authorised card only.


### KW037

Requirement: | KW037 **Photo metadata cleaner** | Inspect supported photo metadata locally and let the user export a copy with selected metadata removed. | Build; W35; R4 | Original stays intact; a check confirms selected metadata is absent from the export. |

- **Local/shared audit scope** — [FIN-T1](cards/FIN-T1.md): Local photo rewrite, redaction and sharing checklist. Exact files: `features/photo-cleaner/logic/image-file.ts`, `features/photo-cleaner/logic/raster.ts`, `features/photo-cleaner/manifest.ts`, `features/photo-cleaner/ui/index.tsx`, `features/photo-cleaner/ui/photo-editor.tsx`, `features/photo-cleaner/ui/photo.module.css`.


### KW038

Requirement: | KW038 **Local redaction tools** | Let users manually crop or obscure names, addresses, faces and other details before sharing a copy. | Build; W35; R4 | Export has destructive redaction, not a removable visual overlay; limitations are explained. |

- **Local/shared audit scope** — [FIN-T1](cards/FIN-T1.md): Local photo rewrite, redaction and sharing checklist. Exact files: `features/photo-cleaner/logic/image-file.ts`, `features/photo-cleaner/logic/raster.ts`, `features/photo-cleaner/manifest.ts`, `features/photo-cleaner/ui/index.tsx`, `features/photo-cleaner/ui/photo-editor.tsx`, `features/photo-cleaner/ui/photo.module.css`.


### KW039

Requirement: | KW039 **Sharing check** | Offer a short pre-publication check for location clues, uniforms, permissions and audience. | Build; W35; R4 | No claim that all identifying details were automatically detected. |

- **Local/shared audit scope** — [FIN-T1](cards/FIN-T1.md): Local photo rewrite, redaction and sharing checklist. Exact files: `features/photo-cleaner/logic/image-file.ts`, `features/photo-cleaner/logic/raster.ts`, `features/photo-cleaner/manifest.ts`, `features/photo-cleaner/ui/index.tsx`, `features/photo-cleaner/ui/photo-editor.tsx`, `features/photo-cleaner/ui/photo.module.css`.


### KW040

Requirement: | KW040 **Supported privacy-setting reviews** | Guide adults through visibility, contact, location and advertising preferences. | Build; W36; R4 | Version and account applicability are explicit. |

- **Local/shared audit scope** — [FIN-H8](cards/FIN-H8.md): Own-account privacy reviews. Exact files: `features/privacy-review/guidance.ts`, `features/privacy-review/manifest.ts`, `features/privacy-review/plan.ts`, `features/privacy-review/ui/index.tsx`, `features/privacy-review/ui/privacy.module.css`.


### KW041

Requirement: | KW041 **Digital footprint and removal planner** | Help adults inspect their own public exposure and pursue supported removal routes. | Build + integrate; W36; R4 | No searching for private information about unrelated people; removal is not guaranteed. |

- **Local/shared audit scope** — [FIN-H8](cards/FIN-H8.md): Own-account privacy reviews. Exact files: `features/privacy-review/guidance.ts`, `features/privacy-review/manifest.ts`, `features/privacy-review/plan.ts`, `features/privacy-review/ui/index.tsx`, `features/privacy-review/ui/privacy.module.css`.

- **Held additional scope**: Contracted/automated removal service. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW042

Requirement: | KW042 **Connected-home privacy guide** | Explain and guide supported camera, speaker, TV and smart-device privacy choices. | Build; W36; R4 | Advice distinguishes device capability, provider access and unknown settings. |

- **Local/shared audit scope** — [FIN-H8](cards/FIN-H8.md): Own-account privacy reviews. Exact files: `features/privacy-review/guidance.ts`, `features/privacy-review/manifest.ts`, `features/privacy-review/plan.ts`, `features/privacy-review/ui/index.tsx`, `features/privacy-review/ui/privacy.module.css`.


### KW043

Requirement: | KW043 **Platform safety catalogue** | Maintain source-backed profiles for games, social apps, messaging and AI services. | Build; W32; R3–R4 | Age requirements, contact exposure, controls and check dates remain distinct. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW044

Requirement: | KW044 **Before-you-allow-it comparison** | Compare supported services and preview relevant actions and household-rule changes. | Build; W32; R3–R4 | Unknown data is visible; no universally-safe rating. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW045

Requirement: | KW045 **Gaming and spending setup** | Guide supported chat, friend, purchase, gifting and account-protection controls. | Build; W32; R3–R4 | Coverage is tested for each declared platform. |

- **Local/shared audit scope** — [FIN-H6](cards/FIN-H6.md): Supported platform catalogue and walkthrough decisions. Exact files: `features/platform-guides/guidance.ts`, `features/platform-guides/manifest.ts`, `features/platform-guides/ui/choices.tsx`, `features/platform-guides/ui/index.tsx`, `features/platform-guides/ui/layout.module.css`.


### KW046

Requirement: | KW046 **Group-chat and relationship activities** | Use reviewed scenarios and discussion cards for peer pressure, contact and boundaries. | Build; W27; R3 | Content is age-appropriate and does not request private conversations. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW047

Requirement: | KW047 **Independence Ladder** | Pair a proposed freedom with preparation, practice, adult decisions and a review date. | Build; W21; R3–R4 | No automatic unlocking, maturity score or claim of proven readiness. |

- **Local/shared audit scope** — [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md): Independence ladder and reversible trial. Exact files: `features/independence-ladder/manifest.ts`, `features/independence-ladder/ui/index.tsx`, `features/practice-before-freedom/manifest.ts`, `features/practice-before-freedom/ui/index.tsx`, `features/practice-before-freedom/ui/trial-options.ts`, `features/practice-before-freedom/ui/trial.tsx`, `content/sources/household-independence/h11-nspcc-phones.json`, `content/sources/household-independence/h11-esafety-agreements.json`.


### KW048

Requirement: | KW048 **Supportive conversation builder** | Assemble reviewed opening phrases and discussion prompts for a selected concern. | Build; W21; R3–R4 | No generated diagnosis, counselling substitute or stored child disclosure. |

- **Local/shared audit scope** — [FIN-H11](cards/FIN-H11.md): Supportive conversation selection. Exact files: `features/supportive-conversation/manifest.ts`, `features/supportive-conversation/ui/conversation-builder.tsx`, `features/supportive-conversation/ui/index.tsx`, `content/sources/household-independence/h11-nspcc-conversations.json`.


### KW049

Requirement: | KW049 **Twelve-course curriculum** | Deliver the full proposed topic catalogue with suitable routes for children, teenagers and adults. Expanded target: 12 core tracks plus six applied labs, 90 lesson briefs total. | Build; W23; R3 → R4; expanded labs W71 | Published lessons have educational review, clear outcomes and practical activities. |

- **Local/shared audit scope** — [FIN-CONTENT](cards/FIN-CONTENT.md): Versioned publication catalogue and compilation boundary. Exact files: `content/_schema/`, `scripts/content/`, `scripts/validate-content.mjs`, `scripts/content-lint.mjs`, `scripts/validate-sims.mjs`, `.github/workflows/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-L1](cards/FIN-L1.md): Versioned catalogue loading and complete lesson journeys. Exact files: `features/lesson-player/manifest.ts`, `features/lesson-player/ui/index.tsx`, `features/academy/lesson/fixture.ts`, `features/academy/lesson/player.tsx`, `features/academy/lesson/records.ts`.

- **Local/shared audit scope** — [FIN-C01](cards/FIN-C01.md): Track 01 full authored records and sources. Exact files: `content/academy/lessons/CUR-01-L1.younger-together.json`, `content/academy/lessons/CUR-01-L4.json`, `content/academy/lessons/CUR-01-L2.teen.json`, `content/academy/lessons/CUR-01-L5.json`, `content/academy/lessons/CUR-01-L2.json`, `content/academy/lessons/CUR-01-L3.json`, `content/academy/lessons/CUR-01-L1.json`, `content/academy/lessons/CUR-01-L4.pre-teen.json`, `content/academy/lessons/CUR-01-L3.facilitator.json`, `content/academy/lessons/CUR-01-L6.json`, `content/academy/lessons/CUR-01-L5.easy-reading-adult.json`, `content/academy/lessons/CUR-01-L6.younger-together.json`, `content/academy/sims/SIM-01-B.json`, `content/academy/sims/SIM-01-C.json`, `content/academy/sims/SIM-01-B.teen.json`, `content/academy/sims/SIM-01-A.pre-teen.json`, `content/academy/sims/SIM-01-A.json`, `content/academy/missions/MIS-01-B.pre-teen.json`, `content/academy/missions/MIS-01-A.json`, `content/academy/missions/MIS-01-B.teen.json`, `content/academy/missions/MIS-01-B.json`, `content/sources/01/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C02](cards/FIN-C02.md): Track 02 full authored records and sources. Exact files: `content/academy/lessons/CUR-02-L2.json`, `content/academy/lessons/CUR-02-L3.json`, `content/academy/lessons/CUR-02-L4.json`, `content/academy/lessons/CUR-02-L5.json`, `content/academy/lessons/CUR-02-L6.json`, `content/academy/lessons/CUR-02-L1.json`, `content/academy/sims/SIM-02-A.json`, `content/academy/sims/SIM-02-C.json`, `content/academy/sims/SIM-02-B.json`, `content/academy/missions/MIS-02-B.json`, `content/academy/missions/MIS-02-A.json`, `content/sources/02/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C03](cards/FIN-C03.md): Track 03 full authored records and sources. Exact files: `content/academy/lessons/CUR-03-L3.json`, `content/academy/lessons/CUR-03-L2.json`, `content/academy/lessons/CUR-03-L5.json`, `content/academy/lessons/CUR-03-L4.json`, `content/academy/lessons/CUR-03-L6.json`, `content/academy/lessons/CUR-03-L1.json`, `content/academy/sims/SIM-03-C.json`, `content/academy/sims/SIM-03-B.json`, `content/academy/sims/SIM-03-A.json`, `content/academy/missions/MIS-03-A.json`, `content/academy/missions/MIS-03-B.json`, `content/sources/03/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C04](cards/FIN-C04.md): Track 04 full authored records and sources. Exact files: `content/academy/lessons/CUR-04-L6.json`, `content/academy/lessons/CUR-04-L1.json`, `content/academy/lessons/CUR-04-L3.json`, `content/academy/lessons/CUR-04-L2.json`, `content/academy/lessons/CUR-04-L5.json`, `content/academy/lessons/CUR-04-L4.json`, `content/academy/sims/SIM-04-A.json`, `content/academy/sims/SIM-04-C.json`, `content/academy/sims/SIM-04-B.json`, `content/academy/missions/MIS-04-B.json`, `content/academy/missions/MIS-04-A.json`, `content/sources/04/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C05](cards/FIN-C05.md): Track 05 full authored records and sources. Exact files: `content/academy/lessons/CUR-05-L6.json`, `content/academy/lessons/CUR-05-L1.json`, `content/academy/lessons/CUR-05-L2.json`, `content/academy/lessons/CUR-05-L3.json`, `content/academy/lessons/CUR-05-L4.json`, `content/academy/lessons/CUR-05-L5.json`, `content/academy/sims/SIM-05-C.json`, `content/academy/sims/SIM-05-B.json`, `content/academy/sims/SIM-05-A.json`, `content/academy/missions/MIS-05-A.json`, `content/academy/missions/MIS-05-B.json`, `content/academy/missions/teen/MIS-05-A.json`, `content/academy/missions/adult/MIS-05-A.json`, `content/academy/missions/adult/MIS-05-B.json`, `content/sources/05/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C06](cards/FIN-C06.md): Track 06 full authored records and sources. Exact files: `content/academy/lessons/CUR-06-L1.json`, `content/academy/lessons/CUR-06-L6.json`, `content/academy/lessons/CUR-06-L4.json`, `content/academy/lessons/CUR-06-L5.json`, `content/academy/lessons/CUR-06-L2.json`, `content/academy/lessons/CUR-06-L3.json`, `content/academy/sims/SIM-06-A.json`, `content/academy/sims/SIM-06-B.json`, `content/academy/sims/SIM-06-C.json`, `content/academy/missions/MIS-06-B.json`, `content/academy/missions/MIS-06-A.json`, `content/sources/06/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C07](cards/FIN-C07.md): Track 07 full authored records and sources. Exact files: `content/academy/lessons/CUR-07-L1.json`, `content/academy/lessons/CUR-07-L6.json`, `content/academy/lessons/CUR-07-L5.json`, `content/academy/lessons/CUR-07-L4.json`, `content/academy/lessons/CUR-07-L3.json`, `content/academy/lessons/CUR-07-L2.json`, `content/academy/sims/SIM-07-B.json`, `content/academy/sims/SIM-07-C.json`, `content/academy/sims/SIM-07-A.json`, `content/academy/missions/MIS-07-A.json`, `content/academy/missions/MIS-07-B.json`, `content/sources/07/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C08](cards/FIN-C08.md): Track 08 full authored records and sources. Exact files: `content/academy/lessons/CUR-08-L4.json`, `content/academy/lessons/CUR-08-L5.json`, `content/academy/lessons/CUR-08-L2.json`, `content/academy/lessons/CUR-08-L3.json`, `content/academy/lessons/CUR-08-L1.json`, `content/academy/lessons/CUR-08-L6.json`, `content/academy/sims/SIM-08-A.json`, `content/academy/sims/SIM-08-C.json`, `content/academy/sims/SIM-08-B.json`, `content/academy/missions/MIS-08-B.json`, `content/academy/missions/MIS-08-A.json`, `content/sources/08/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C09](cards/FIN-C09.md): Track 09 full authored records and sources. Exact files: `content/academy/lessons/CUR-09-L5.json`, `content/academy/lessons/CUR-09-L4.json`, `content/academy/lessons/CUR-09-L3.json`, `content/academy/lessons/CUR-09-L2.json`, `content/academy/lessons/CUR-09-L1.json`, `content/academy/lessons/CUR-09-L6.json`, `content/academy/sims/SIM-09-C.json`, `content/academy/sims/SIM-09-B.json`, `content/academy/sims/SIM-09-A.json`, `content/academy/missions/MIS-09-A.json`, `content/academy/missions/MIS-09-B.json`, `content/sources/09/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C10](cards/FIN-C10.md): Track 10 full authored records and sources. Exact files: `content/academy/lessons/CUR-10-L5.json`, `content/academy/lessons/CUR-10-L4.json`, `content/academy/lessons/CUR-10-L3.json`, `content/academy/lessons/CUR-10-L2.json`, `content/academy/lessons/CUR-10-L1.json`, `content/academy/lessons/CUR-10-L6.json`, `content/academy/sims/SIM-10-A.json`, `content/academy/sims/SIM-10-C.json`, `content/academy/sims/SIM-10-B.json`, `content/academy/missions/MIS-10-B.json`, `content/academy/missions/MIS-10-A.json`, `content/academy/missions/teen/MIS-10-B.json`, `content/sources/10/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C11](cards/FIN-C11.md): Track 11 full authored records and sources. Exact files: `content/academy/lessons/CUR-11-L4.json`, `content/academy/lessons/CUR-11-L5.json`, `content/academy/lessons/CUR-11-L2.json`, `content/academy/lessons/CUR-11-L3.json`, `content/academy/lessons/CUR-11-L1.json`, `content/academy/lessons/CUR-11-L6.json`, `content/academy/sims/SIM-11-C.json`, `content/academy/sims/SIM-11-B.json`, `content/academy/sims/SIM-11-A.json`, `content/academy/missions/MIS-11-A.json`, `content/academy/missions/MIS-11-B.json`, `content/sources/11/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C12](cards/FIN-C12.md): Track 12 full authored records and sources. Exact files: `content/academy/lessons/CUR-12-L2.json`, `content/academy/lessons/CUR-12-L3.json`, `content/academy/lessons/CUR-12-L4.json`, `content/academy/lessons/CUR-12-L5.json`, `content/academy/lessons/CUR-12-L6.json`, `content/academy/lessons/CUR-12-L1.json`, `content/academy/sims/SIM-12-A.json`, `content/academy/sims/SIM-12-B.json`, `content/academy/sims/SIM-12-C.json`, `content/academy/missions/MIS-12-B.json`, `content/academy/missions/MIS-12-A.json`, `content/sources/12/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C13](cards/FIN-C13.md): Track 13 full authored records and sources. Exact files: `content/academy/lessons/CUR-13-L3.json`, `content/academy/lessons/CUR-13-L2.json`, `content/academy/lessons/CUR-13-L1.json`, `content/academy/sims/SIM-13-B.json`, `content/academy/sims/SIM-13-A.json`, `content/academy/missions/MIS-13-A.json`, `content/academy/missions/MIS-13-B.json`, `content/sources/13/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C14](cards/FIN-C14.md): Track 14 full authored records and sources. Exact files: `content/academy/lessons/CUR-14-L1.json`, `content/academy/lessons/CUR-14-L3.json`, `content/academy/lessons/CUR-14-L2.json`, `content/academy/sims/SIM-14-A.json`, `content/academy/sims/SIM-14-B.json`, `content/academy/missions/MIS-14-B.json`, `content/academy/missions/MIS-14-A.json`, `content/sources/14/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C15](cards/FIN-C15.md): Track 15 full authored records and sources. Exact files: `content/academy/lessons/CUR-15-L1.json`, `content/academy/lessons/CUR-15-L2.json`, `content/academy/lessons/CUR-15-L3.json`, `content/academy/sims/SIM-15-B.json`, `content/academy/sims/SIM-15-A.json`, `content/academy/missions/MIS-15-A.json`, `content/academy/missions/MIS-15-B.json`, `content/sources/15/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C16](cards/FIN-C16.md): Track 16 full authored records and sources. Exact files: `content/academy/lessons/CUR-16-L1.json`, `content/academy/lessons/CUR-16-L2.json`, `content/academy/lessons/CUR-16-L3.json`, `content/academy/sims/SIM-16-A.json`, `content/academy/sims/SIM-16-B.json`, `content/academy/missions/MIS-16-B.json`, `content/academy/missions/MIS-16-A.json`, `content/sources/16/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C17](cards/FIN-C17.md): Track 17 full authored records and sources. Exact files: `content/academy/lessons/CUR-17-L1.json`, `content/academy/lessons/CUR-17-L3.json`, `content/academy/lessons/CUR-17-L2.json`, `content/academy/sims/SIM-17-B.json`, `content/academy/sims/SIM-17-A.json`, `content/academy/missions/MIS-17-A.json`, `content/academy/missions/MIS-17-B.json`, `content/sources/17/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C18](cards/FIN-C18.md): Track 18 full authored records and sources. Exact files: `content/academy/lessons/CUR-18-L2.json`, `content/academy/lessons/CUR-18-L3.json`, `content/academy/lessons/CUR-18-L1.json`, `content/academy/sims/SIM-18-A.json`, `content/academy/sims/SIM-18-B.json`, `content/academy/missions/MIS-18-B.json`, `content/academy/missions/MIS-18-A.json`, `content/sources/18/` (complete exact inventory on card).


### KW050

Requirement: | KW050 **Role-appropriate learning routes** | Select suitable depth and examples without requiring named child profiles. | Build; W23; R3 | Age and role choices select reviewed material; no open child chatbot. |

- **Local/shared audit scope** — [FIN-L4](cards/FIN-L4.md): Role and learning accessibility integration. Exact files: `features/academy-roles/manifest.ts`, `features/academy-roles/ui/index.tsx`, `features/academy/roles/session.ts`, `features/academy/roles/view.tsx`.


### KW051

Requirement: | KW051 **Practical learning missions** | Turn lessons into household actions such as checking a setting or agreeing a verification routine. | Build; W31; R3–R4 | The action links back to its current lesson and source. |

- **Local/shared audit scope** — [FIN-L3](cards/FIN-L3.md): Mission and progress integration. Exact files: `features/academy-missions/manifest.ts`, `features/academy-missions/state.ts`, `features/academy-missions/ui/index.tsx`, `features/academy/mission/link.ts`, `features/academy/mission/preview.ts`, `features/academy/mission/revisit.ts`, `features/academy/mission/view.tsx`.

- **Local/shared audit scope** — [FIN-C01](cards/FIN-C01.md): Track 01 full authored records and sources. Exact files: `content/academy/lessons/CUR-01-L1.younger-together.json`, `content/academy/lessons/CUR-01-L4.json`, `content/academy/lessons/CUR-01-L2.teen.json`, `content/academy/lessons/CUR-01-L5.json`, `content/academy/lessons/CUR-01-L2.json`, `content/academy/lessons/CUR-01-L3.json`, `content/academy/lessons/CUR-01-L1.json`, `content/academy/lessons/CUR-01-L4.pre-teen.json`, `content/academy/lessons/CUR-01-L3.facilitator.json`, `content/academy/lessons/CUR-01-L6.json`, `content/academy/lessons/CUR-01-L5.easy-reading-adult.json`, `content/academy/lessons/CUR-01-L6.younger-together.json`, `content/academy/sims/SIM-01-B.json`, `content/academy/sims/SIM-01-C.json`, `content/academy/sims/SIM-01-B.teen.json`, `content/academy/sims/SIM-01-A.pre-teen.json`, `content/academy/sims/SIM-01-A.json`, `content/academy/missions/MIS-01-B.pre-teen.json`, `content/academy/missions/MIS-01-A.json`, `content/academy/missions/MIS-01-B.teen.json`, `content/academy/missions/MIS-01-B.json`, `content/sources/01/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C02](cards/FIN-C02.md): Track 02 full authored records and sources. Exact files: `content/academy/lessons/CUR-02-L2.json`, `content/academy/lessons/CUR-02-L3.json`, `content/academy/lessons/CUR-02-L4.json`, `content/academy/lessons/CUR-02-L5.json`, `content/academy/lessons/CUR-02-L6.json`, `content/academy/lessons/CUR-02-L1.json`, `content/academy/sims/SIM-02-A.json`, `content/academy/sims/SIM-02-C.json`, `content/academy/sims/SIM-02-B.json`, `content/academy/missions/MIS-02-B.json`, `content/academy/missions/MIS-02-A.json`, `content/sources/02/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C03](cards/FIN-C03.md): Track 03 full authored records and sources. Exact files: `content/academy/lessons/CUR-03-L3.json`, `content/academy/lessons/CUR-03-L2.json`, `content/academy/lessons/CUR-03-L5.json`, `content/academy/lessons/CUR-03-L4.json`, `content/academy/lessons/CUR-03-L6.json`, `content/academy/lessons/CUR-03-L1.json`, `content/academy/sims/SIM-03-C.json`, `content/academy/sims/SIM-03-B.json`, `content/academy/sims/SIM-03-A.json`, `content/academy/missions/MIS-03-A.json`, `content/academy/missions/MIS-03-B.json`, `content/sources/03/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C04](cards/FIN-C04.md): Track 04 full authored records and sources. Exact files: `content/academy/lessons/CUR-04-L6.json`, `content/academy/lessons/CUR-04-L1.json`, `content/academy/lessons/CUR-04-L3.json`, `content/academy/lessons/CUR-04-L2.json`, `content/academy/lessons/CUR-04-L5.json`, `content/academy/lessons/CUR-04-L4.json`, `content/academy/sims/SIM-04-A.json`, `content/academy/sims/SIM-04-C.json`, `content/academy/sims/SIM-04-B.json`, `content/academy/missions/MIS-04-B.json`, `content/academy/missions/MIS-04-A.json`, `content/sources/04/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C05](cards/FIN-C05.md): Track 05 full authored records and sources. Exact files: `content/academy/lessons/CUR-05-L6.json`, `content/academy/lessons/CUR-05-L1.json`, `content/academy/lessons/CUR-05-L2.json`, `content/academy/lessons/CUR-05-L3.json`, `content/academy/lessons/CUR-05-L4.json`, `content/academy/lessons/CUR-05-L5.json`, `content/academy/sims/SIM-05-C.json`, `content/academy/sims/SIM-05-B.json`, `content/academy/sims/SIM-05-A.json`, `content/academy/missions/MIS-05-A.json`, `content/academy/missions/MIS-05-B.json`, `content/academy/missions/teen/MIS-05-A.json`, `content/academy/missions/adult/MIS-05-A.json`, `content/academy/missions/adult/MIS-05-B.json`, `content/sources/05/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C06](cards/FIN-C06.md): Track 06 full authored records and sources. Exact files: `content/academy/lessons/CUR-06-L1.json`, `content/academy/lessons/CUR-06-L6.json`, `content/academy/lessons/CUR-06-L4.json`, `content/academy/lessons/CUR-06-L5.json`, `content/academy/lessons/CUR-06-L2.json`, `content/academy/lessons/CUR-06-L3.json`, `content/academy/sims/SIM-06-A.json`, `content/academy/sims/SIM-06-B.json`, `content/academy/sims/SIM-06-C.json`, `content/academy/missions/MIS-06-B.json`, `content/academy/missions/MIS-06-A.json`, `content/sources/06/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C07](cards/FIN-C07.md): Track 07 full authored records and sources. Exact files: `content/academy/lessons/CUR-07-L1.json`, `content/academy/lessons/CUR-07-L6.json`, `content/academy/lessons/CUR-07-L5.json`, `content/academy/lessons/CUR-07-L4.json`, `content/academy/lessons/CUR-07-L3.json`, `content/academy/lessons/CUR-07-L2.json`, `content/academy/sims/SIM-07-B.json`, `content/academy/sims/SIM-07-C.json`, `content/academy/sims/SIM-07-A.json`, `content/academy/missions/MIS-07-A.json`, `content/academy/missions/MIS-07-B.json`, `content/sources/07/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C08](cards/FIN-C08.md): Track 08 full authored records and sources. Exact files: `content/academy/lessons/CUR-08-L4.json`, `content/academy/lessons/CUR-08-L5.json`, `content/academy/lessons/CUR-08-L2.json`, `content/academy/lessons/CUR-08-L3.json`, `content/academy/lessons/CUR-08-L1.json`, `content/academy/lessons/CUR-08-L6.json`, `content/academy/sims/SIM-08-A.json`, `content/academy/sims/SIM-08-C.json`, `content/academy/sims/SIM-08-B.json`, `content/academy/missions/MIS-08-B.json`, `content/academy/missions/MIS-08-A.json`, `content/sources/08/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C09](cards/FIN-C09.md): Track 09 full authored records and sources. Exact files: `content/academy/lessons/CUR-09-L5.json`, `content/academy/lessons/CUR-09-L4.json`, `content/academy/lessons/CUR-09-L3.json`, `content/academy/lessons/CUR-09-L2.json`, `content/academy/lessons/CUR-09-L1.json`, `content/academy/lessons/CUR-09-L6.json`, `content/academy/sims/SIM-09-C.json`, `content/academy/sims/SIM-09-B.json`, `content/academy/sims/SIM-09-A.json`, `content/academy/missions/MIS-09-A.json`, `content/academy/missions/MIS-09-B.json`, `content/sources/09/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C10](cards/FIN-C10.md): Track 10 full authored records and sources. Exact files: `content/academy/lessons/CUR-10-L5.json`, `content/academy/lessons/CUR-10-L4.json`, `content/academy/lessons/CUR-10-L3.json`, `content/academy/lessons/CUR-10-L2.json`, `content/academy/lessons/CUR-10-L1.json`, `content/academy/lessons/CUR-10-L6.json`, `content/academy/sims/SIM-10-A.json`, `content/academy/sims/SIM-10-C.json`, `content/academy/sims/SIM-10-B.json`, `content/academy/missions/MIS-10-B.json`, `content/academy/missions/MIS-10-A.json`, `content/academy/missions/teen/MIS-10-B.json`, `content/sources/10/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C11](cards/FIN-C11.md): Track 11 full authored records and sources. Exact files: `content/academy/lessons/CUR-11-L4.json`, `content/academy/lessons/CUR-11-L5.json`, `content/academy/lessons/CUR-11-L2.json`, `content/academy/lessons/CUR-11-L3.json`, `content/academy/lessons/CUR-11-L1.json`, `content/academy/lessons/CUR-11-L6.json`, `content/academy/sims/SIM-11-C.json`, `content/academy/sims/SIM-11-B.json`, `content/academy/sims/SIM-11-A.json`, `content/academy/missions/MIS-11-A.json`, `content/academy/missions/MIS-11-B.json`, `content/sources/11/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C12](cards/FIN-C12.md): Track 12 full authored records and sources. Exact files: `content/academy/lessons/CUR-12-L2.json`, `content/academy/lessons/CUR-12-L3.json`, `content/academy/lessons/CUR-12-L4.json`, `content/academy/lessons/CUR-12-L5.json`, `content/academy/lessons/CUR-12-L6.json`, `content/academy/lessons/CUR-12-L1.json`, `content/academy/sims/SIM-12-A.json`, `content/academy/sims/SIM-12-B.json`, `content/academy/sims/SIM-12-C.json`, `content/academy/missions/MIS-12-B.json`, `content/academy/missions/MIS-12-A.json`, `content/sources/12/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C13](cards/FIN-C13.md): Track 13 full authored records and sources. Exact files: `content/academy/lessons/CUR-13-L3.json`, `content/academy/lessons/CUR-13-L2.json`, `content/academy/lessons/CUR-13-L1.json`, `content/academy/sims/SIM-13-B.json`, `content/academy/sims/SIM-13-A.json`, `content/academy/missions/MIS-13-A.json`, `content/academy/missions/MIS-13-B.json`, `content/sources/13/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C14](cards/FIN-C14.md): Track 14 full authored records and sources. Exact files: `content/academy/lessons/CUR-14-L1.json`, `content/academy/lessons/CUR-14-L3.json`, `content/academy/lessons/CUR-14-L2.json`, `content/academy/sims/SIM-14-A.json`, `content/academy/sims/SIM-14-B.json`, `content/academy/missions/MIS-14-B.json`, `content/academy/missions/MIS-14-A.json`, `content/sources/14/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C15](cards/FIN-C15.md): Track 15 full authored records and sources. Exact files: `content/academy/lessons/CUR-15-L1.json`, `content/academy/lessons/CUR-15-L2.json`, `content/academy/lessons/CUR-15-L3.json`, `content/academy/sims/SIM-15-B.json`, `content/academy/sims/SIM-15-A.json`, `content/academy/missions/MIS-15-A.json`, `content/academy/missions/MIS-15-B.json`, `content/sources/15/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C16](cards/FIN-C16.md): Track 16 full authored records and sources. Exact files: `content/academy/lessons/CUR-16-L1.json`, `content/academy/lessons/CUR-16-L2.json`, `content/academy/lessons/CUR-16-L3.json`, `content/academy/sims/SIM-16-A.json`, `content/academy/sims/SIM-16-B.json`, `content/academy/missions/MIS-16-B.json`, `content/academy/missions/MIS-16-A.json`, `content/sources/16/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C17](cards/FIN-C17.md): Track 17 full authored records and sources. Exact files: `content/academy/lessons/CUR-17-L1.json`, `content/academy/lessons/CUR-17-L3.json`, `content/academy/lessons/CUR-17-L2.json`, `content/academy/sims/SIM-17-B.json`, `content/academy/sims/SIM-17-A.json`, `content/academy/missions/MIS-17-A.json`, `content/academy/missions/MIS-17-B.json`, `content/sources/17/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-C18](cards/FIN-C18.md): Track 18 full authored records and sources. Exact files: `content/academy/lessons/CUR-18-L2.json`, `content/academy/lessons/CUR-18-L3.json`, `content/academy/lessons/CUR-18-L1.json`, `content/academy/sims/SIM-18-A.json`, `content/academy/sims/SIM-18-B.json`, `content/academy/missions/MIS-18-B.json`, `content/academy/missions/MIS-18-A.json`, `content/sources/18/` (complete exact inventory on card).


### KW052

Requirement: | KW052 **Accessible lesson formats** | Provide captions, transcripts, audio, easy-reading versions and printable activities. | Build; W42; R3–R4 | Alternatives contain equivalent reviewed meaning and remain version-linked. |

- **Local/shared audit scope** — [FIN-H10-FORMATS](cards/FIN-H10-FORMATS.md): Version-linked accessible lesson formats. Exact files: `features/accessible-lesson-formats/formats.ts`, `features/accessible-lesson-formats/manifest.ts`, `features/accessible-lesson-formats/ui/index.tsx`.

- **Local/shared audit scope** — [FIN-L4](cards/FIN-L4.md): Role and learning accessibility integration. Exact files: `features/academy-roles/manifest.ts`, `features/academy-roles/ui/index.tsx`, `features/academy/roles/session.ts`, `features/academy/roles/view.tsx`.

- **Held additional scope**: Licensed audio/captions beyond available version-linked text. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW053

Requirement: | KW053 **Refreshers and unseen checks** | Revisit useful skills later using different examples. | Build; W31; R3–R4 | Progress measures learning and appropriate uncertainty, not a safety percentage. |

- **Local/shared audit scope** — [FIN-L3](cards/FIN-L3.md): Mission and progress integration. Exact files: `features/academy-missions/manifest.ts`, `features/academy-missions/state.ts`, `features/academy-missions/ui/index.tsx`, `features/academy/mission/link.ts`, `features/academy/mission/preview.ts`, `features/academy/mission/revisit.ts`, `features/academy/mission/view.tsx`.


### KW054

Requirement: | KW054 **Completion and sharing** | Offer private progress records and accurately worded course-completion certificates. | Build; W31; R3–R4 | Certificates do not imply accreditation, professional qualification or safety certification. |

- **Local/shared audit scope** — [FIN-L3](cards/FIN-L3.md): Mission and progress integration. Exact files: `features/academy-missions/manifest.ts`, `features/academy-missions/state.ts`, `features/academy-missions/ui/index.tsx`, `features/academy/mission/link.ts`, `features/academy/mission/preview.ts`, `features/academy/mission/revisit.ts`, `features/academy/mission/view.tsx`.


### KW055

Requirement: | KW055 **Scam inbox simulator** | Practise choosing actions across fictional messages, including legitimate and ambiguous cases. | Build; W27; R3 | No live links, real credentials or covert messages to relatives. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW056

Requirement: | KW056 **Voice and video rehearsal** | Use licensed or consented fictional media to practise independent verification. | Build; W27; R3 | No nonconsensual likeness cloning or graphic content. |

- **Held delivery** (MEDIA): Licensed or consented media, rights, equivalent alternatives and accountable review. No runtime write roots or build permission. Future separately authorised card only.


### KW057

Requirement: | KW057 **Gaming and relationship branches** | Explore reviewed choices involving giveaways, secrecy, manipulation and requests. | Build; W27; R3 | Every branch has suitable feedback and a safe exit. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW058

Requirement: | KW058 **Family cooperative sessions** | Let adults and children discuss choices together with a facilitator mode. | Build; W27; R3 | Family participation does not expose private adult learning or child disclosures. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW059

Requirement: | KW059 **Targeted practice selection** | Recommend the next reviewed activity from demonstrated skill gaps. | Build; W31; R3–R4 | Selection stays within a controlled curriculum and avoids sensitive profiling. |

- **Local/shared audit scope** — [FIN-L3](cards/FIN-L3.md): Mission and progress integration. Exact files: `features/academy-missions/manifest.ts`, `features/academy-missions/state.ts`, `features/academy-missions/ui/index.tsx`, `features/academy/mission/link.ts`, `features/academy/mission/preview.ts`, `features/academy/mission/revisit.ts`, `features/academy/mission/view.tsx`.


### KW060

Requirement: | KW060 **Recovery rehearsal** | Walk through a fictional lost-phone, locked-account or impersonation incident. | Build; W27; R3 | Exercise cannot reset accounts, lock devices or contact a bank. |

- **Local/shared audit scope** — [FIN-L2](cards/FIN-L2.md): Simulation catalogue, graph engine and player journeys. Exact files: `features/simulation-player/manifest.ts`, `features/simulation-player/ui/index.tsx`, `features/academy/sim/logic/README.md`, `features/academy/sim/logic/graph.mjs`, `features/academy/sim/logic/player.ts`, `features/academy/sim/ui/fixture.ts`, `features/academy/sim/ui/player.tsx`, `features/academy/sim/ui/records.ts`.


### KW061

Requirement: | KW061 **Living household agreement** | Create and revise shared rules, including adult commitments. | Build; W21; R3–R4 | Changes are understandable, versioned and explicitly accepted. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.


### KW062

Requirement: | KW062 **Responsibility board** | Assign practical tasks and show who will complete or revisit them. | Build; W21; R3–R4 | Permissions and concurrent edits preserve the correct owner and state. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.

- **Held additional scope**: Concurrent edits across authenticated adults. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW063

Requirement: | KW063 **Short family review** | Combine a useful update, discussion prompt, setup task and optional rehearsal. | Build; W21; R3–R4 | The session can be skipped or resumed without punitive streaks. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.


### KW064

Requirement: | KW064 **Two-home coordination** | Share selected rules between consenting households while keeping private state separate. | Build; W22; R3 local planning → R5 sharing | Ending sharing stops new access without deleting each home’s own records. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Held additional scope**: Authenticated two-home sharing. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW065

Requirement: | KW065 **Temporary carer brief** | Give an authenticated invited adult a minimal, expiring, revocable summary. | Build; W22; R3 local pack → R5 sharing | Link forwarding does not grant access to a different account. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Held additional scope**: Identity-bound temporary-carer grants. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW066

Requirement: | KW066 **Decision history** | Record agreed rule changes and broad structured reasons. | Build; W21; R3–R4 | No unnecessary incident narratives; correction, export and deletion work. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.


### KW067

Requirement: | KW067 **Simple adult interface** | Offer larger controls, plain language, audio and reduced on-screen complexity. | Build; W42; R3–R4 | The same key tasks remain usable without assuming incapacity. |

- **Local/shared audit scope** — [FIN-H10](cards/FIN-H10.md): Shared result presentation and My Way task supports. Exact files: `features/_kit/`, `features/my-way/`, `features/simple-adult-view/`, `features/low-data-resume/` (complete exact inventory on card).


### KW068

Requirement: | KW068 **Trusted-helper invitations** | An adult invites a helper to specified tasks for a chosen period. | Build; W22; R5 | Invitation never grants general account or financial control. |

- **Held delivery** (W22): Approved sharing design, launch-rule3 exception and scoped grants. No runtime write roots or build permission. Design owner [FIN-D1](cards/FIN-D1.md).

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .


### KW069

Requirement: | KW069 **Ask a trusted person** | Let an adult explicitly share a selected redacted concern or task. | Build; W22; R3 explicit export → R5 delivery | Exact recipient and contents are visible before a deliberate send; no automatic forwarding. |

- **Local/shared audit scope** — [FIN-H11-EXPORT](cards/FIN-H11-EXPORT.md): Deliberate generic help request export. Exact files: `features/ask-trusted-person/manifest.ts`, `features/ask-trusted-person/ui/index.tsx`.

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Held additional scope**: Electronic recipient delivery/tracking. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW070

Requirement: | KW070 **Help without taking over** | Provide paired guidance and progress sharing for supported actions. | Build; W22; R3 guidance → R5 grants | A helper cannot view credentials or privately alter the other adult’s permissions. |

- **Local/shared audit scope** — [FIN-H11-GUIDANCE](cards/FIN-H11-GUIDANCE.md): Paired helper guidance. Exact files: `features/help-without-taking-over/manifest.ts`, `features/help-without-taking-over/ui/index.tsx`.

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Held additional scope**: Progress-sharing grants. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW071

Requirement: | KW071 **Family verification card** | Create a printable reminder of agreed checking habits and trusted contact preparation. | Build; W21; R3–R4 | No account secrets or actual verification phrase are stored in the service. |

- **Local/shared audit scope** — [FIN-H2](cards/FIN-H2.md): Coordination, agreements, roles, review and local worksheets. Exact files: `features/household-coordination/manifest.ts`, `features/household-coordination/state.ts`, `features/household-coordination/ui/coordination.module.css`, `features/household-coordination/ui/coordination.tsx`, `features/household-coordination/ui/index.tsx`.


### KW072

Requirement: | KW072 **Situation-based help** | Route account, device, scam, relationship or child-safety concerns to reviewed next steps. | Build; W34; R3 | Urgent signposting works without payment, account or unnecessary personal details. |

- **Local/shared audit scope** — [FIN-SHELL](cards/FIN-SHELL.md): Member state, route access and accountless help integration. Exact files: `features/_shell/`, `features/household-data/`, `lib/member/state.ts`, `lib/member/types.ts`, `lib/member/browser.ts`, `app/library/x/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW073

Requirement: | KW073 **Account-takeover recovery guide** | Provide maintained provider-specific recovery routes. | Build; W34; R3 | Directions are current and do not promise recovery or request passwords. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW074

Requirement: | KW074 **Lost-device response guide** | Help an adult find the official locate, lock and recovery options for their device. | Build; W34; R3 | KeepWise does not remotely wipe or lock a device without separate explicit authority. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW075

Requirement: | KW075 **Fraud response navigator** | Show appropriate official and provider routes for the user’s jurisdiction and situation. | Build; W34; R3 | Contact routes are verified; no reimbursement or legal outcome is promised. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW076

Requirement: | KW076 **Bullying and harmful-contact support** | Provide reviewed supportive wording and appropriate specialist/reporting routes. | Build; W34; R3 | No child incident uploads or intimate-image collection. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW077

Requirement: | KW077 **Personal recovery task list** | Let an adult track minimal actions, dates and completion privately. | Build; W34; R3 | No central store of sensitive evidence or account credentials is required. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW078

Requirement: | KW078 **Aftercare and follow-up** | Provide relevant account rechecks, recovery-scam awareness and optional reminders. | Build; W34; R3 | Follow-up remains supportive and does not imply clinical care. |

- **Local/shared audit scope** — [FIN-H5](cards/FIN-H5.md): Situation help and private recovery tasks. Exact files: `features/situation-help/`, `content/workflows/situation-help/`, `content/sources/situation-help/` (complete exact inventory on card).


### KW079

Requirement: | KW079 **Changed-for-you engine** | Map reviewed content changes to the selected services and affected actions. | Build; W41; R3–R4 | Only affected households receive the relevant notice. |

- **Local/shared audit scope** — [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md): Change-routing and shared notice projection provider. Exact files: `features/household-changes/changes.ts`, `features/household-changes/editorial.ts`, `features/household-changes/manifest.ts`, `features/household-changes/ui/index.tsx`.


### KW080

Requirement: | KW080 **Correction and withdrawal delivery** | Replace withdrawn advice in live plans and flag affected material. | Build; W41; R3–R4 | Old advice cannot silently retain current status; downloaded copies have stated limits. |

- **Local/shared audit scope** — [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md): Change-routing and shared notice projection provider. Exact files: `features/household-changes/changes.ts`, `features/household-changes/editorial.ts`, `features/household-changes/manifest.ts`, `features/household-changes/ui/index.tsx`.

- **Local/shared audit scope** — [FIN-H9-CORRECTIONS](cards/FIN-H9-CORRECTIONS.md): Correction and withdrawal entry journey. Exact files: `features/advice-corrections/manifest.ts`, `features/advice-corrections/ui/index.tsx`.


### KW081

Requirement: | KW081 **Useful briefings** | Bundle relevant reviewed updates into user-controlled digests. | Build; W41; R3–R4 | No duplicated alerts, exaggerated urgency or irrelevant default flood. |

- **Local/shared audit scope** — [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md): Change-routing and shared notice projection provider. Exact files: `features/household-changes/changes.ts`, `features/household-changes/editorial.ts`, `features/household-changes/manifest.ts`, `features/household-changes/ui/index.tsx`.

- **Local/shared audit scope** — [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md): Briefing and chosen-event review integration. Exact files: `features/household-briefing/manifest.ts`, `features/household-briefing/ui/index.tsx`, `features/event-review/manifest.ts`, `features/event-review/ui/index.tsx`, `features/household-changes/ui/panel.tsx`.


### KW082

Requirement: | KW082 **Version and coverage notices** | Explain when a walkthrough, connector or lesson no longer covers the current setup. | Build; W41; R3–R4 | Unknown coverage cannot be hidden behind a green indicator. |

- **Local/shared audit scope** — [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md): Change-routing and shared notice projection provider. Exact files: `features/household-changes/changes.ts`, `features/household-changes/editorial.ts`, `features/household-changes/manifest.ts`, `features/household-changes/ui/index.tsx`.

- **Local/shared audit scope** — [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md): Coverage and provider-state mechanisms. Exact files: `features/setup-coverage/manifest.ts`, `features/setup-coverage/ui/index.tsx`, `features/provider-health/manifest.ts`, `features/provider-health/ui/index.tsx`, `features/household-changes/review.ts`.


### KW083

Requirement: | KW083 **Event-based review programmes** | Suggest appropriate reviews after a new device, app, move, transition or travel plan. | Build; W41; R3–R4 | Users choose triggers; this is not inferred surveillance of family life. |

- **Local/shared audit scope** — [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md): Briefing and chosen-event review integration. Exact files: `features/household-briefing/manifest.ts`, `features/household-briefing/ui/index.tsx`, `features/event-review/manifest.ts`, `features/event-review/ui/index.tsx`, `features/household-changes/ui/panel.tsx`.


### KW084

Requirement: | KW084 **Transparent provider health** | Show connector expiry, outages, costs and reconnection needs. | Build; W41; R3–R4 | Disconnected services cannot report a fresh all-clear. |

- **Local/shared audit scope** — [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md): Coverage and provider-state mechanisms. Exact files: `features/setup-coverage/manifest.ts`, `features/setup-coverage/ui/index.tsx`, `features/provider-health/manifest.ts`, `features/provider-health/ui/index.tsx`, `features/household-changes/review.ts`.

- **Held additional scope**: Actual provider connector reports/operations. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW085

Requirement: | KW085 **AI-use agreement** | Assemble family rules for privacy, schoolwork, attribution and appropriate reliance. | Build; W40; R3–R4 | Rules use reviewed blocks and preserve school authority where relevant. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW086

Requirement: | KW086 **School-policy translation** | Turn authorised policy selections into understandable family rule cards. | Build; W40; R3–R4 | A missing or ambiguous permission is not invented. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW087

Requirement: | KW087 **AI-service chooser** | Compare supported services by capabilities, age rules, controls and privacy considerations. | Build; W40; R3–R4 | Facts are dated, sourceable and separate from editorial judgment. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW088

Requirement: | KW088 **Safe creative projects** | Provide parent-led activities using fictional data and suitable tools. | Build; W40; R3–R4 | No child account, work upload or identifying input is required by the activity. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW089

Requirement: | KW089 **AI permission check** | Help an adult review what an assistant or agent can read, change and send before connecting it. | Build; W40; R3–R4 | Advice does not grant permissions or execute actions. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW090

Requirement: | KW090 **Misinformation discussion kit** | Support constructive family conversations about claims, evidence and manipulation. | Build; W40; R3–R4 | It rewards source checking and uncertainty rather than political agreement. |

- **Local/shared audit scope** — [FIN-H7](cards/FIN-H7.md): AI-use rules, school policy and activities. Exact files: `features/ai-at-home/exercises.ts`, `features/ai-at-home/guidance.ts`, `features/ai-at-home/manifest.ts`, `features/ai-at-home/ui/choices.tsx`, `features/ai-at-home/ui/index.tsx`, `features/ai-at-home/ui/layout.module.css`, `features/ai-at-home/ui/practice.tsx`.


### KW091

Requirement: | KW091 **Browser check button** | Let an adult explicitly select a page, link or text for supported checks. | Integrate; W48; R5 | Permissions are minimal; no default collection of browsing history. |

- **Held delivery** (W48): Store review, permissions and proven useful checker. No runtime write roots or build permission. Future separately authorised card only.


### KW092

Requirement: | KW092 **Mobile share-to-check** | Accept deliberate adult shares into the appropriate checker where the OS permits. | Integrate; W48; R5 | The user can inspect and remove sensitive material before third-party processing. |

- **Held delivery** (W48): OS/store approval, deliberate selection/redaction. No runtime write roots or build permission. Future separately authorised card only.


### KW093

Requirement: | KW093 **Voice navigation** | Offer spoken navigation and accessibility commands for reviewed guidance. | Build + integrate; W42; R3–R4 | Voice interaction does not become an unrestricted child advice service. |

- **Held delivery** (MEDIA): Bounded reviewed spoken navigation and licensed media. No runtime write roots or build permission. Future separately authorised card only.


### KW094

Requirement: | KW094 **Offline household pack** | Export selected guides, agreements and help cards with dates and limitations. | Build; W42; R3–R4 | Exports are readable and clear about currency and local contacts. |

- **Local/shared audit scope** — [FIN-H10-PACK](cards/FIN-H10-PACK.md): Selected public offline text packs. Exact files: `features/offline-household-pack/manifest.ts`, `features/offline-household-pack/pack.ts`, `features/offline-household-pack/public-items.ts`, `features/offline-household-pack/ui/index.tsx`, `features/offline-household-pack/ui/pack-builder.tsx`.


### KW095

Requirement: | KW095 **Reviewed multilingual delivery** | Provide prioritised translations linked to the exact approved source version. | Build; W42; R3–R4 | Source changes trigger translation review before current-status claims. |

- **Held delivery** (MEDIA): Competent translations linked to approved source version. No runtime write roots or build permission. Future separately authorised card only.


### KW096

Requirement: | KW096 **Low-bandwidth and interruption recovery** | Support small downloads, resumable tasks and clear sync/offline status. | Build; W42; R3–R4 | Private shared content respects revocation and cache boundaries. |

- **Local/shared audit scope** — [FIN-H10](cards/FIN-H10.md): Shared result presentation and My Way task supports. Exact files: `features/_kit/`, `features/my-way/`, `features/simple-adult-view/`, `features/low-data-resume/` (complete exact inventory on card).

- **Local/shared audit scope** — [FIN-H10-PACK](cards/FIN-H10-PACK.md): Selected public offline text packs. Exact files: `features/offline-household-pack/manifest.ts`, `features/offline-household-pack/pack.ts`, `features/offline-household-pack/public-items.ts`, `features/offline-household-pack/ui/index.tsx`, `features/offline-household-pack/ui/pack-builder.tsx`.

- **Held additional scope**: Revocable private shared offline cache. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW097

Requirement: | KW097 **Group access codes** | Let organisations fund adult access without creating a pupil roster. | Build; W51; R5 | Entitlement, expiry and redemption work without exposing household activity. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW098

Requirement: | KW098 **Facilitator packs** | Supply reviewed session plans, slides, printable exercises and delivery instructions. | Build; W51; R5 | Every advertised session has the assets necessary to run it. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW099

Requirement: | KW099 **Authorised policy publishing** | Allow approved organisation staff to publish and maintain their policy references. | Build; W51; R5 | Authority and versions are explicit; household data stays separate. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW100

Requirement: | KW100 **Privacy-preserving participation reporting** | Show necessary administrative totals with suitable aggregation. | Build; W51; R5 | Small groups cannot reveal personal concerns, scores or incidents. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW101

Requirement: | KW101 **Organisation access administration** | Provide procurement information, seats, invoices and support routes. | Build; W51; R5 | The purchaser can manage the contract without seeing private family content. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW102

Requirement: | KW102 **Co-branded programme delivery** | Support agreed school, employer or community programmes on one maintained content system. | Build; W51; R5 | Co-branding never implies third-party endorsement beyond actual permission. |

- **Held delivery** (W51): Account lane released, first paying family, approved organisation design; no build in this plan. No runtime write roots or build permission. Design owner [FIN-D2](cards/FIN-D2.md).

- **Design only** — [FIN-D2](cards/FIN-D2.md): Organisation distribution design. Exact files: .


### KW103

Requirement: | KW103 **Expert protection setup** | Offer a booked service delivered by an appropriately qualified provider. | Partner; W52; R5 | Named provider, actual capacity, scope and cost exist before sale. |

- **Held delivery** (W52): Real provider agreement/capacity, costs, country/eligibility and regulated responsibilities. No runtime write roots or build permission. Future separately authorised card only.


### KW104

Requirement: | KW104 **Specialist incident assistance** | Connect customers to a contracted response service with declared coverage and hours. | Partner; W52; R5 | No 24-hour claim without an operational service. |

- **Held delivery** (W52): Real provider agreement/capacity, costs, country/eligibility and regulated responsibilities. No runtime write roots or build permission. Future separately authorised card only.


### KW105

Requirement: | KW105 **Managed data removal** | Provide an optional evaluated provider route for eligible adults. | Partner; W52; R5 | Region, scope, consent and recurring costs are transparent. |

- **Held delivery** (W52): Real provider agreement/capacity, costs, country/eligibility and regulated responsibilities. No runtime write roots or build permission. Future separately authorised card only.


### KW106

Requirement: | KW106 **Insurance or restoration bundle** | Consider a separately underwritten or contracted optional service if commercially justified. | Partner; W52; R5 | Eligibility, exclusions and regulated responsibilities are established before any offer. |

- **Held delivery** (W52): Real provider agreement/capacity, costs, country/eligibility and regulated responsibilities. No runtime write roots or build permission. Future separately authorised card only.


### KW107

Requirement: **KW107 — Recovery dependency map and loss simulator.** Upgrade KW034/KW060 with a real graph engine. Adults locally map account categories, devices and recovery methods, then simulate losing the primary phone, email or usual helper. Detect circular dependencies and single points of failure. Show the actual chain and proposed review tasks. Never collect credentials or initiate recovery. Acceptance: seeded circular routes are exposed; independent fallbacks remain usable; incomplete maps show unknowns; users understand that a model of their arrangements is not proof a provider will restore an account. **W55, R4.**

- **Local/shared audit scope** — [FIN-T3](cards/FIN-T3.md): Local recovery graph and permission-expiry model. Exact files: `features/recovery-map/logic/example.ts`, `features/recovery-map/logic/simulate.ts`, `features/recovery-map/manifest.ts`, `features/recovery-map/state.ts`, `features/recovery-map/ui/editors.tsx`, `features/recovery-map/ui/index.tsx`, `features/recovery-map/ui/results.tsx`, `features/recovery-map/ui/screen.module.css`, `features/recovery-map/ui/screen.tsx`.


### KW108

Requirement: **KW108 — Harmless backup-restoration drill.** Generate a distinctive test file and record its local hash. Guide the adult to back it up and later select a restored copy; compare locally and issue a scoped receipt. Do not delete any original or perform a device restore. Acceptance: an exact restored sample matches; changed, missing and wrong-version files are explained; the receipt claims only that this sample matched at this time. The backup provider and restoration route are adult-reported unless separately observed. **W56, R4.**

- **Local/shared audit scope** — [FIN-T4](cards/FIN-T4.md): Harmless sample restore comparison. Exact files: `features/backup-restore-drill/logic.ts`, `features/backup-restore-drill/manifest.ts`, `features/backup-restore-drill/ui/index.tsx`.


### KW109

Requirement: **KW109 — Phone-number and email migration planner.** Use the dependency map to order changes to sign-in, recovery, authentication, notifications and invitations. Track a new method as pending until the adult confirms it through the provider. Acceptance: interrupted migrations resume, unknown provider delays remain visible, and the only working factor is never treated as expendable. No inbox scanning, code collection or automatic removal of factors. **W57, R4.**

- **Local/shared audit scope** — [FIN-H13](cards/FIN-H13.md): Dependency-aware phone/email move. Exact files: `features/contact-move/dependencies.ts`, `features/contact-move/manifest.ts`, `features/contact-move/plan.ts`, `features/contact-move/state.ts`, `features/contact-move/ui/index.tsx`, `features/contact-move/ui/planner.tsx`, `content/sources/contact-move/h13-google-recovery-phone.json`.


### KW110

Requirement: **KW110 — Device Handover Studio.** Upgrade new-device guidance into donor and recipient workflows for lending, family transfer, sale and recycling. Prepare backup/recovery, show current official sign-out/reset steps, then test recipient account boundaries with benign fixtures. Acceptance: private donor notes stay separate; no wipe occurs inside the rehearsal; supported observations and adult confirmations are labelled; interrupted handovers remain recoverable. It is not certified data erasure. **W58, R4.**

- **Local/shared audit scope** — [FIN-H14](cards/FIN-H14.md): Donor and recipient handover. Exact files: `features/device-handover/guidance.ts`, `features/device-handover/manifest.ts`, `features/device-handover/model.ts`, `features/device-handover/state.ts`, `features/device-handover/ui/index.tsx`, `features/device-handover/ui/studio.tsx`.


### KW111

Requirement: **KW111 — Protection compatibility and cost planner.** Model selected devices, existing subscriptions, household goals and known constraints. Explain overlaps, unsupported combinations, network-versus-device coverage and available built-in options. Offer a small set of workable configurations with dated assumptions and user-entered costs. Acceptance: a cheaper or built-in route is not suppressed; unknown compatibility is explicit; results trace to current vendor facts. Do not rank by affiliate commission or guarantee coverage. **W59, R4.**

- **Local/shared audit scope** — [FIN-T12](cards/FIN-T12.md): Compatibility, costs and exact-model support life. Exact files: `features/compatibility-planner/`, `content/sources/compatibility-planner/` (complete exact inventory on card).


### KW112

Requirement: **KW112 — Device support-life tracker.** Maintain a locally selected device list with manufacturer-confirmed update/support dates where available, plus unknown states. Link a forthcoming support change to backup, replacement planning or supported restricted-use options. Acceptance: model/version distinctions are preserved; unsupported dates are not invented; users can correct the device selection. No automatic declaration that an older device is compromised. **W59, R4.**

- **Local/shared audit scope** — [FIN-T12](cards/FIN-T12.md): Compatibility, costs and exact-model support life. Exact files: `features/compatibility-planner/`, `content/sources/compatibility-planner/` (complete exact inventory on card).


### KW113

Requirement: **KW113 — Local privacy export compiler.** Deepen KW037–039 into a real transformation pipeline: inspect supported files, suggest candidates for redaction, allow manual edits, remove supported metadata, flatten safely and validate the new export. Images first; each additional document format is a separate adapter. Acceptance uses synthetic seeded metadata, text layers, rotated details and malformed files; originals remain intact; black boxes cannot conceal recoverable text in a claimed-redacted export. Explain unexamined content and accessibility trade-offs. **W60, R4.**

- **Local/shared audit scope** — [FIN-T8](cards/FIN-T8.md): Local supported-image export pipeline. Exact files: `features/privacy-export/compiler.ts`, `features/privacy-export/manifest.ts`, `features/privacy-export/ui/index.tsx`, `features/privacy-export/ui/photo-review.tsx`.


### KW114

Requirement: **KW114 — Combined-disclosure rehearsal.** Let an adult deliberately select a few proposed captions/images or mark clues in fictional material. Show how explicit clues may combine to reveal a routine or absence, and let them remove one clue and rerun. Acceptance: benign repetition is not automatically alarming; no face recognition, address discovery, social-history scraping or persistent routine profile occurs. It is a bounded local assessment of supplied clues, not exhaustive identity inference. **W60, R4.**

- **Local/shared audit scope** — [FIN-T8-CLUES](cards/FIN-T8-CLUES.md): Fictional combined-disclosure rehearsal. Exact files: `features/combined-clues/manifest.ts`, `features/combined-clues/rehearsal.ts`, `features/combined-clues/ui/index.tsx`.


### KW115

Requirement: **KW115 — AI Agent Permission Lab.** Upgrade the permission checker into an inert desktop with fictional email, files, contacts and purchases. Let a user compare read-only, draft-only and send/spend permissions, including malicious instructions inside fake content. Acceptance: the sandbox has no live action path; reducing permissions changes the simulated outcome; learners can explain why reading a page is not authority to send data. A universal security proxy for real agents is not implied. **W61, R4.**

- **Local/shared audit scope** — [FIN-T10](cards/FIN-T10.md): Inert AI agent permissions lab. Exact files: `features/ai-permission-lab/logic/lab.ts`, `features/ai-permission-lab/manifest.ts`, `features/ai-permission-lab/ui/index.tsx`, `content/sources/household-skills-actions/household-agent-permissions-ncsc.json`.


### KW116

Requirement: **KW116 — AI memory and disclosure lifecycle planner.** Map history, saved memories, instructions, connected files and shared links as separate review surfaces. Start with manual categories; later accept deliberately selected adult text/export formats for local analysis. Produce current provider-specific cleanup tasks and distinguish requested, adult-confirmed and observed actions. Acceptance: deleting a chat does not automatically mark every other surface cleared; no claim that a model has forgotten information; no child-chat import. **W62, R4.**

- **Local/shared audit scope** — [FIN-H16](cards/FIN-H16.md): AI data-surface lifecycle planner. Exact files: `features/ai-memory-planner/manifest.ts`, `features/ai-memory-planner/plan.ts`, `features/ai-memory-planner/ui/index.tsx`, `content/sources/household-creative-ai/h16-chat-files.json`, `content/sources/household-creative-ai/h16-chat-history.json`, `content/sources/household-creative-ai/h16-chat-instructions.json`, `content/sources/household-creative-ai/h16-chat-links.json`, `content/sources/household-creative-ai/h16-chat-memory.json`.


### KW117

Requirement: **KW117 — AI companion boundaries and exit practice.** Build finite, authored situations about simulated warmth, manipulation, secrecy, paid features and choosing human help. Let a family create a boundary and exit plan without describing private relationships. Acceptance: learners identify an appropriate next action on fresh fictional examples; no emotional-dependency score, mental-health inference, romantic roleplaying bot or live child companion. Sensitive child/teen versions stay held pending competent review. **W62, R4 subject to review.**

- **Local/shared audit scope** — [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md): Authored companion boundaries and exit practice. Exact files: `features/ai-companion-boundaries/fixtures/held/lab-14/pre-teen.json`, `features/ai-companion-boundaries/fixtures/held/lab-14/teen.json`, `features/ai-companion-boundaries/fixtures/held/lab-14/younger-together.json`, `features/ai-companion-boundaries/manifest.ts`, `features/ai-companion-boundaries/practice.ts`, `features/ai-companion-boundaries/ui/index.tsx`, `content/sources/household-creative-ai/h16-unicef-companions.json`.


### KW118

Requirement: **KW118 — Creator Studio.** Let a teenager and adult rehearse publishing a fictional project: choose an audience, inspect visible identifying details, decide how to handle comments, examine a sponsorship request and plan a response to impersonation. Connect local privacy export and audience preview. Acceptance: useful creative choices remain possible; no live posting or popularity score; marketing/legal examples are current and reviewed. This supports participation rather than teaching that safety means avoiding creation. **W63, R4.**

- **Local/shared audit scope** — [FIN-H17](cards/FIN-H17.md): Fictional creator project. Exact files: `features/creator-studio/manifest.ts`, `features/creator-studio/project.ts`, `features/creator-studio/ui/index.tsx`, `content/sources/household-creative-ai/h17-asa-disclosure.json`, `content/sources/household-creative-ai/h17-impersonation.json`.


### KW119

Requirement: **KW119 — First Earnings Lab.** A branching job/gig/marketplace journey introduces fake recruitment, advance fees, payment forwarding, account lending and changed payment arrangements. Users construct an independent verification plan and practise declining or seeking help. Acceptance: plausible legitimate offers remain distinguishable from known warning patterns; no real money, bank data or job applications; no guarantee that a checked opportunity is legitimate. **W63, R4.**

- **Local/shared audit scope** — [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md): Inert first opportunity rehearsal. Exact files: `features/first-earnings-lab/manifest.ts`, `features/first-earnings-lab/opportunities.ts`, `features/first-earnings-lab/ui/index.tsx`, `content/sources/household-creative-ai/h17-money-muling.json`, `content/sources/household-creative-ai/h17-payment-change.json`, `content/sources/household-creative-ai/h17-recruitment.json`.


### KW120

Requirement: **KW120 — Real Cost Lab and subscription exit desk.** Use an inert shop to translate virtual currencies, bundles, renewals and trial periods into understandable assumptions and totals. Add a private manually entered commitment list and current official cancellation routes. States distinguish route found, request made, confirmation seen and uncertain. Acceptance: arithmetic is correct; unknown taxes/terms are explicit; clicking a link never means cancelled; reminders are chosen. No bank scraping, gambling rewards, automatic cancellation or reimbursement promises. **W64, R4.**

- **Local/shared audit scope** — [FIN-T5](cards/FIN-T5.md): Fictional costs and manually confirmed subscription exits. Exact files: `features/real-cost-lab/logic/cost.ts`, `features/real-cost-lab/manifest.ts`, `features/real-cost-lab/sources.ts`, `features/real-cost-lab/state.ts`, `features/real-cost-lab/ui/commitment-form.tsx`, `features/real-cost-lab/ui/exit-checklist.tsx`, `features/real-cost-lab/ui/index.tsx`, `features/real-cost-lab/ui/lab.module.css`, `features/real-cost-lab/ui/pretend-shop.tsx`.


### KW121

Requirement: **KW121 — Shared-device boundary check and hand-back routine.** Help adults distinguish personal, shared and guest contexts. Rehearse account switching, notification previews, open tabs and downloaded files using synthetic material. Clear KeepWise's own temporary state and show remaining OS/browser actions. Acceptance: claims cover only observed surfaces; back/reload/restart cases are tested; a webpage PIN is never presented as an OS security boundary. **W65, R4.**

- **Local/shared audit scope** — [FIN-T11](cards/FIN-T11.md): Shared-device synthetic hand-back. Exact files: `features/shared-device-hand-back/manifest.ts`, `features/shared-device-hand-back/rehearsal.ts`, `features/shared-device-hand-back/ui/index.tsx`.


### KW122

Requirement: **KW122 — Permission expiry and access map.** Extend the household graph to selected invitations, camera/location sharing, photos, calendars, recovery roles and app permissions. Record why access exists, who owns it and when to review it. Preview consequences before the adult changes anything through an official route. Acceptance: unknown connections remain unknown; deleting a map edge does not claim to revoke real access; sensitive transitions route appropriately. **W55/W68, R4 for local modelling; R5 for actual shared operations.**

- **Local/shared audit scope** — [FIN-T3](cards/FIN-T3.md): Local recovery graph and permission-expiry model. Exact files: `features/recovery-map/logic/example.ts`, `features/recovery-map/logic/simulate.ts`, `features/recovery-map/manifest.ts`, `features/recovery-map/state.ts`, `features/recovery-map/ui/editors.tsx`, `features/recovery-map/ui/index.tsx`, `features/recovery-map/ui/results.tsx`, `features/recovery-map/ui/screen.module.css`, `features/recovery-map/ui/screen.tsx`.

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .

- **Held additional scope**: Real grants/revocation and external provider actions. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW123

Requirement: **KW123 — Household continuity pack and substitute drill.** Upgrade trusted-help and recovery planning. Select essential household digital tasks, prepare secret-free handover cards and rehearse one task while the usual organiser is fictionally unavailable. Distinguish temporary absence, incapacity and death. Acceptance: another consenting adult can complete the chosen benign task without gaining unrelated account access; missing authority remains unresolved. No password escrow, will storage, dead-man switch or automatic transfer. **W57, R4.**

- **Local/shared audit scope** — [FIN-H13-CONTINUITY](cards/FIN-H13-CONTINUITY.md): Secret-free continuity pack and substitute drill. Exact files: `features/continuity-pack/manifest.ts`, `features/continuity-pack/pack.ts`, `features/continuity-pack/ui/index.tsx`.


### KW124

Requirement: **KW124 — Help Handshake.** Deepen conversation tools with commitments from both sides: a short phrase or printable card for asking for help and a separate adult rehearsal for listening, immediate practical help and later discussion. Acceptance: no incident narrative or automatic alert is required; no dashboard reveals that a child viewed the card; users know it is an agreement, not emergency monitoring or guaranteed secrecy. Optional electronic delivery is a separate reviewed extension. **W66, R3/R4.**

- **Local/shared audit scope** — [FIN-H11-HANDSHAKE](cards/FIN-H11-HANDSHAKE.md): Private help phrase and adult listening rehearsal. Exact files: `features/help-handshake/manifest.ts`, `features/help-handshake/ui/index.tsx`.

- **Held additional scope**: Electronic delivery/automatic alert extension. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW125

Requirement: **KW125 — Practice Before Freedom.** Upgrade the Independence Ladder into a reversible trial: chosen activity, limits, supports, two rehearsed problems and a review date. Include adult commitments and a constructive way to revise or end the trial. Acceptance: completion never automatically unlocks an account; privacy is preserved; users understand that age, platform eligibility and readiness are different questions. **W66, R4.**

- **Local/shared audit scope** — [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md): Independence ladder and reversible trial. Exact files: `features/independence-ladder/manifest.ts`, `features/independence-ladder/ui/index.tsx`, `features/practice-before-freedom/manifest.ts`, `features/practice-before-freedom/ui/index.tsx`, `features/practice-before-freedom/ui/trial-options.ts`, `features/practice-before-freedom/ui/trial.tsx`, `content/sources/household-independence/h11-nspcc-phones.json`, `content/sources/household-independence/h11-esafety-agreements.json`.


### KW126

Requirement: **KW126 — Household maintenance session builder.** Upgrade relevant updates into a brief session assembled from chosen goals, stale observations, changed sources and unresolved tasks. Offer notification setup, permissions review and a practical recheck where supported. Acceptance: every task explains why it appears; irrelevant alerts can be suppressed; no browser/device monitoring is inferred; no streak or guilt loop. Success is useful work completed, not frequency of engagement. **W67, R4.**

- **Local/shared audit scope** — [FIN-H15](cards/FIN-H15.md): Relevant household maintenance compiler. Exact files: `features/household-maintenance/manifest.ts`, `features/household-maintenance/session.ts`, `features/household-maintenance/state.ts`, `features/household-maintenance/ui/index.tsx`, `features/household-maintenance/ui/maintenance.tsx`.


### KW127

Requirement: **KW127 — Consensual household reset, with a separate specialist support route.** Design owner-controlled transitions for a change of carer, household or relationship: preview shared resources, copies, grants and revocation. A concern about coercion must not be routed through joint family negotiation. Acceptance: revoked KeepWise grants stop access; payer/admin status cannot reveal private support choices; downloads outside KeepWise have honest limits. Sensitive advice requires specialist design and is held until reviewed. No automatic mass changes or promise of invisibility. **W68, R5.**

- **Held delivery** (W68): Ben-approved sharing design and exception; specialist route and revocation/copy boundaries. No runtime write roots or build permission. Design owner [FIN-D1](cards/FIN-D1.md).

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .


### KW128

Requirement: **KW128 — Portable household readiness pack.** Upgrade the offline pack into a versioned, inspectable export that can be imported selectively into another device or workspace. Carry chosen tasks, source versions and dated observations, with no automatic inheritance of current status. Acceptance: round-trip preserves permitted data; import previews ownership and conflicts; stale checks remain stale; private adult material is excluded unless selected. This is an export/import mechanism, not a transferable certification. **W69, R4.**

- **Local/shared audit scope** — [FIN-T13](cards/FIN-T13.md): Selected portable pack with ownership/freshness preview. Exact files: `features/portable-household-pack/logic.ts`, `features/portable-household-pack/manifest.ts`, `features/portable-household-pack/state.ts`, `features/portable-household-pack/ui/index.tsx`, `features/portable-household-pack/ui/pack-view.tsx`.


### KW129

Requirement: **KW129 — Settings practice sandbox.** Recreate a small supported setting concept using fictional data before a family changes a real device. Let them observe audience, notification, purchase-approval or recovery consequences, then open the current official instructions. Acceptance: clearly marked simulation; versioned illustrations; no assertion that a real setting changed; meaningful accessibility alternative. This reuses the practice engine rather than cloning every platform UI. **W61/W67, R4.**

- **Local/shared audit scope** — [FIN-T14](cards/FIN-T14.md): Versioned inert setting practice. Exact files: `features/settings-practice/logic/practice.ts`, `features/settings-practice/manifest.ts`, `features/settings-practice/ui/index.tsx`, `content/sources/household-skills-actions/household-purchase-approvals-google-play.json`.


### KW130

Requirement: **KW130 — Becoming an independent account owner.** Support a deliberate transition to an adult-owned KeepWise workspace with chosen future helper grants. Separate payment entitlement from data authority. Where no named child record exists, create no invented history to transfer. Acceptance: former admin, old invitations and billing access cannot regain private data; the new adult can choose limited continued help. External account transitions follow provider/jurisdiction rules and are never triggered automatically by a birthday. **W68, R5.**

- **Held delivery** (W68): Independent owner authority after grant foundation; payer/old invite cannot regain access. No runtime write roots or build permission. Design owner [FIN-D1](cards/FIN-D1.md).

- **Design only** — [FIN-D1](cards/FIN-D1.md): Adult sharing privacy design. Exact files: .


### KW131

Requirement: **KW131 — Audience preview and scoped sharing test.** Add a sandbox for public, link-only and named-recipient access. Later support one actual adult-owned sharing service at a time using permitted metadata or a clearly labelled signed-out/recipient test. Acceptance: synthetic permission mismatches are found; denial to one viewer is not proof that every recipient is intended; secret link tokens never leak through analytics. No arbitrary server fetch of private links. **W70, R4 sandbox; R5 observed provider test.**

- **Local/shared audit scope** — [FIN-T9](cards/FIN-T9.md): Inert audience-permission sandbox. Exact files: `features/who-can-see-this/logic/preview.ts`, `features/who-can-see-this/manifest.ts`, `features/who-can-see-this/ui/index.tsx`, `content/sources/household-skills-actions/household-sharing-google-drive.json`.

- **Held additional scope**: Observed real provider sharing adapter. Separate approved design/permission/device/provider/media evidence and exact new card required; local work cannot claim this delivery.


### KW132

Requirement: **KW132 — My Way to Do It.** Expand accessibility from formats into task execution: one step at a time, show an example first, persistent key words, rehearsal before action, phrase choices and optional helper presence. Apply it to real tools and recovery routes. Acceptance: representative users can complete the same critical task through different modes; factual meaning stays consistent; no disability or capacity diagnosis is inferred; preferences are selectively shareable. **W42/W66, R3/R4.**

- **Local/shared audit scope** — [FIN-H10](cards/FIN-H10.md): Shared result presentation and My Way task supports. Exact files: `features/_kit/`, `features/my-way/`, `features/simple-adult-view/`, `features/low-data-resume/` (complete exact inventory on card).


### KW133

Requirement: | KW133 | **Find it.** Search across published guides, lessons and tools, run in the browser. | 136 capabilities are useless if a worried parent cannot find the right one in ten seconds. | ULT-T15 |

- **Local/shared audit scope** — [FIN-T15](cards/FIN-T15.md): Browser search over admitted content. Exact files: `features/library-search/index-source.ts`, `features/library-search/manifest.ts`, `features/library-search/search.ts`, `features/library-search/ui/index.tsx`, `features/library-search/ui/search.tsx`.


### KW134

Requirement: | KW134 | **Calendar reminders.** Any review or recheck date can be saved as a calendar file. No email, no server, no cost. | The plan promises reminders but real email needs a paid sender. | ULT-T16 |

- **Local/shared audit scope** — [FIN-T16](cards/FIN-T16.md): Deliberate local calendar review export. Exact files: `features/calendar-reminders/download.ts`, `features/calendar-reminders/logic.ts`, `features/calendar-reminders/manifest.ts`, `features/calendar-reminders/ui/index.tsx`.


### KW135

Requirement: | KW135 | **First ten minutes.** A guided first session that always ends with one real output. | Part B §1.2 says a family must leave its first session with something real; no package owned that. | ULT-H18 |

- **Local/shared audit scope** — [FIN-H18](cards/FIN-H18.md): First session to a useful output. Exact files: `features/first-session/action-card.ts`, `features/first-session/manifest.ts`, `features/first-session/ui/index.tsx`.


### KW136

Requirement: | KW136 | **Under-16 rules change programme.** A life-event journey for what the new rules leave to families: messaging groups, games, AI chatbots and turning 16. Dated and sourced; never states the rules as in force until they are. | The biggest change in family online life in 2027 was missing from the plan. | ULT-C19 (stays held; launch rule 4 bans mentioning it until Ben lifts that) |

- **Local/shared audit scope** — [FIN-C19](cards/FIN-C19.md): Track 19 full authored records and sources. Exact files: `content/sources/19/SRC-19-DSIT-FACTS.json`, `content/sources/19/SRC-19-DSIT-RESPONSE.json`, `content/sources/19/SRC-19-HANSARD-NOV19.json`, `content/sources/19/SRC-19-OFCOM-NOV16.json`, `content/sources/19/SRC-19-STATUTORY-POWER.json`, `content/workflows/life-events/uk-under-16-rules-change.json`.


## Local mechanism versus held delivery distinctions

KW026/KW028: manual walkthroughs in platform-guides (FIN-H6) and dated unknown/stale coverage in household-changes (FIN-H9-COVERAGE) do not read native parental controls or monitor changes. KW008: FIN-T2 URL syntax/QR decoding does not provide a licensed reputation signal. KW020: FIN-T7 provenance/context reading is not a deepfake detector. KW031: FIN-H4 source-backed breach-to-repair guidance does not deliver licensed breach alerts. KW036/KW103–106: FIN-H5 official navigation is distinct from a contracted identity-restoration/expert/removal/insurance operation.

KW056: FIN-L2's text-only inert rehearsals are reusable learning mechanisms; licensed voice/video delivery remains held. KW093: existing components/GuidanceAudio.tsx and lib/media-manifest.ts provide bounded playback, not spoken navigation. KW095: lib/locales.ts and components/LanguageChoice.tsx provide locale/fallback mechanisms, not competent reviewed translations. These legacy files are read-only reuse leads, with no new media/translation writer admitted here. KW091/KW092 have no browser-store/mobile-share delivery authorised by the local checker. KW097–102 have reusable enquiry/teaching records but no permitted organisation construction in this plan. KW127/KW130 are design-only transitions, never fulfilled by a local reset button or billing ownership.

## Folded implementation evidence and limits

### FIN-00

- `app/library/page.tsx`: exports `metadata`; imports `next/link`, `next`, `@/lib/content`, `@/lib/guard`, `@/lib/access`, `@/lib/membership`, `@/lib/launch`, `@/components/LibraryLocked`.
- `app/library/first-phone/page.tsx`: exports `metadata`; imports `react`, `next/link`, `next`, `../../../components/FirstPhoneWalkthrough`, `../../../lib/first-phone/facts`, `../../../lib/guard`.
- `app/library/first-phone/pack/page.tsx`: exports `metadata`; imports `react`, `next/link`, `next`, `../../../../components/FirstPhonePack`, `../../../../lib/first-phone/facts`, `../../../../lib/guard`, `../../../../lib/signpost`.
- `lib/member/ui.tsx`: exports `memberInput`, `memberButton`, `MemberFrame`; imports `react`.
Existing check files (source evidence, current execution pending): `tests/first-phone-members.test.tsx`, `tests/member-pages.test.tsx`, `tests/library-access.test.ts`, `tests/membership-expiry.test.tsx`, `tests/refund-request.test.tsx`.

### FIN-SHELL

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
Existing check files (source evidence, current execution pending): `tests/ult/s2/catalogue.test.ts`, `tests/ult/s2-state/july-compat.test.ts`, `tests/ult/s2-state/member-slices.test.ts`, `tests/member-state.test.ts`, `tests/library-access.test.ts`.

### FIN-CONTENT

- `content/_schema/catalogue.ts`: exports `AcademyRecord`, `PublishedCatalogue`, `ContentContext`, `sameVersion`, `sameVariant`, `currentAcademy`, `currentSource`, `selectContent`; imports `../../contracts/capability`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/primitives`, `../../contracts/simulation`, `../../contracts/source`.
- `content/_schema/paths.mjs`: exports `compiledContentPath`, `academyFolders`, `sourceFolder`, `workflowFolder`, `authoringFolders`; imports .
- `content/_schema/read-catalogue.ts`: exports `openCatalogue`; imports .
- `content/_schema/server.ts`: exports `loadPublishedContent`; imports `next/cache`, `../../contracts/primitives`, `../../lib/guard`, `./catalogue`, `./read-catalogue`.
- `scripts/content/compile.ts`: exports `filesUnder`, `compileCatalogue`, `writeCatalogue`; imports `node:fs`, `node:path`, `node:crypto`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/simulation`, `../../contracts/source`, `../../contracts/workflow`.
- `scripts/content/fixture.ts`: exports `draftMarker`, `paidMarker`, `fixtureFolder`, `draftContent`, `draftLesson`, `publishedFixture`, `writeFixture`, `dynamic`; imports `node:crypto`, `node:fs`, `node:path`, `../../contracts/learning-content`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/simulation`, `../../content/_schema/paths.mjs`.
- `scripts/content/legacy-courses.ts`: exports `writeRuntimeCourses`; imports `node:fs`, `node:path`, `../../lib/member/types`.
- `scripts/content/legacy-trace.mjs`: exports `contentTrace`; imports `node:fs`, `node:path`, `gray-matter`, `../../content/_schema/paths.mjs`.
- `scripts/content/run.ts`: imports `node:url`, `node:fs`, `node:path`, `typescript`, `../../content/_schema/paths.mjs`, `./compile`, `./fixture`, `./legacy-courses`.
- `scripts/validate-content.mjs`: exports `runContentCommand`; imports `node:child_process`, `node:module`, `node:url`.
- `scripts/content-lint.mjs`: imports `node:fs`, `node:path`, `node:url`, `../lib/content-lint.mjs`.
- `scripts/validate-sims.mjs`: imports `node:fs`, `node:path`, `node:url`, `../features/academy/sim/logic/graph.mjs`.
Existing check files (source evidence, current execution pending): `tests/ult/s3/content-access.test.ts`, `tests/ult/s3/content.test.ts`, `tests/offlaunch-content-safety.test.ts`.

### FIN-H1

- `features/household-home/journeys.ts`: exports `EVENTS`, `LifeEvent`, `FOCUSES`, `Focus`, `ACTIONS`, `ActionId`, `JOURNEYS`, `FOCUS_ACTION`; imports .
- `features/household-home/programme.ts`: exports `PhoneContext`, `buildProgramme`; imports `../../components/FirstPhoneWalkthrough`, `../../contracts/task`, `../../lib/first-phone/assemble`, `../../lib/first-phone/choices`, `../../lib/first-phone/progress`, `../../lib/member/matching`, `./journeys`, `./state`.
- `features/household-home/state.ts`: exports `HouseholdHomeState`, `emptyHome`, `readSlice`, `toggleConfirmation`; imports `../../contracts/primitives`, `./journeys`.
- `features/household-home/ui/home-view.tsx`: exports `HouseholdHomeView`; imports `react`, `../../../lib/first-phone/assemble`, `../../../lib/member/ui`, `../journeys`, `../programme`, `../state`.
- `features/household-home/ui/home.tsx`: exports `HouseholdHome`; imports `react`, `../../_shell/generated-state`, `../../../lib/first-phone/choices`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../programme`, `../state`.
- `features/household-home/ui/index.tsx`: imports `react`, `../../../lib/first-phone/plan`, `../../../lib/member/changes`, `../../../lib/member/content`, `./home`.
Existing check files (source evidence, current execution pending): `tests/ult/h1/household-home.test.tsx`.

### FIN-H2

- `features/household-coordination/state.ts`: exports `coordinationSlug`, `ruleIds`, `reasons`, `taskIds`, `taskStates`, `RuleId`, `BoardTask`, `Coordination`; imports `../../contracts/primitives`, `../../contracts/task`, `../../lib/member/state`.
- `features/household-coordination/ui/coordination.tsx`: imports `react`, `../../../components/FirstPhonePack`, `../../../contracts/task`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../state`.
- `features/household-coordination/ui/index.tsx`: imports `../../../lib/member/content`, `../../../lib/member/state`, `./coordination`.
Existing check files (source evidence, current execution pending): `tests/ult/h2/household-coordination.test.ts`.

### FIN-H3

- `features/request-workflows/preview.ts`: exports `requestWorkflowPreview`; imports `../../contracts/workflow`.
- `features/request-workflows/runner.ts`: exports `WorkflowView`, `viewWorkflow`; imports `../../contracts/workflow`.
- `features/request-workflows/ui/index.tsx`: exports `RequestWorkflowRunner`; imports `react`, `../../../contracts/workflow`, `../preview`, `../runner`, `./workflows.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/h3/workflows.test.tsx`.

### FIN-H4

- `features/account-guidance/preview.ts`: exports `SourceLink`, `sources`, `PracticeChoice`, `breachChoices`, `setupChoices`, `accessChoices`; imports .
- `features/account-guidance/state.ts`: exports `storageOptions`, `readinessChecks`, `Readiness`, `emptyReadiness`, `readSlice`; imports `../../contracts/primitives`.
- `features/account-guidance/ui/account-guidance-with-slices.tsx`: exports `AccountGuidanceWithSlices`; imports `react`, `../../../lib/member/types`, `../../_shell/generated-state`, `./account-guidance`.
- `features/account-guidance/ui/account-guidance.tsx`: exports `AccountGuidance`; imports `react`, `../../../lib/member/types`, `../../../lib/member/browser`, `../preview`, `../state`.
- `features/account-guidance/ui/index.tsx`: imports `../../../lib/member/content`, `./account-guidance-with-slices`.
Existing check files (source evidence, current execution pending): `tests/ult/h4/account-guidance.test.tsx`, `tests/ult/h4/route-boundary.test.tsx`.

### FIN-H5

- `features/situation-help/routes.ts`: exports `emergencyHref`, `accountRoutes`, `deviceRoutes`, `regions`, `Region`, `fraudRoutes`, `bankGuidance`, `followUpRoutes`; imports .
- `features/situation-help/tasks.ts`: exports `taskChoices`, `TaskId`, `PracticeTasks`, `updateTask`; imports `../../contracts/primitives`.
- `features/situation-help/ui/index.tsx`: imports `react`, `../routes`, `../tasks`.
Existing check files (source evidence, current execution pending): `tests/ult/h5/situation-help.test.tsx`.

### FIN-H6

- `features/platform-guides/guidance.ts`: exports `sources`, `Fact`, `factLabels`, `guideProfile`, `householdRules`, `gaming`, `preparation`, `mismatchRoutes`; imports `../../lib/first-phone/facts`.
- `features/platform-guides/ui/choices.tsx`: exports `GuideComparison`, `DeviceHelp`, `GameSetup`, `DevicePreparation`; imports `react`, `../../../lib/first-phone/facts`, `../guidance`, `./layout.module.css`.
- `features/platform-guides/ui/index.tsx`: imports `react`, `../../../components/PlatformExplorer`, `../../../lib/catalogue`, `../../../lib/first-phone/facts`, `./choices`, `./layout.module.css`.
Existing check files (source evidence, current execution pending): `tests/ultimate-platform-guides.test.tsx`, `tests/catalogue.test.ts`, `tests/platform-explorer.test.tsx`.

### FIN-H7

- `features/ai-at-home/exercises.ts`: exports `projects`, `claimChecks`, `claims`; imports .
- `features/ai-at-home/guidance.ts`: exports `checkedOn`, `sources`, `SourceId`, `schoolTasks`, `schoolInstructions`, `schoolSupports`, `SchoolTask`, `SchoolInstruction`; imports .
- `features/ai-at-home/ui/choices.tsx`: exports `Source`, `Agreement`, `ServiceChooser`, `Permissions`; imports `react`, `../../../lib/member/types`, `../guidance`, `./layout.module.css`.
- `features/ai-at-home/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./choices`, `./practice`, `./layout.module.css`.
- `features/ai-at-home/ui/practice.tsx`: exports `CreativeProjects`, `DiscussionKit`; imports `react`, `../exercises`, `./choices`, `./layout.module.css`.
Existing check files (source evidence, current execution pending): `tests/ultimate-ai-at-home.test.tsx`.

### FIN-H8

- `features/privacy-review/guidance.ts`: exports `sourcesConsulted`, `reviewSources`, `reviewGroups`, `ReviewTask`, `reviews`, `Review`; imports .
- `features/privacy-review/plan.ts`: exports `taskStatuses`, `TaskStatus`, `PrivacyPlan`, `findReview`, `addReview`, `markReviewTask`, `planItems`; imports `./guidance`.
- `features/privacy-review/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../_kit/result`, `../guidance`, `../plan`, `./privacy.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/h8/privacy-review.test.tsx`.

### FIN-H9-ROUTING

- `features/household-changes/changes.ts`: exports `ChangeNotice`, `DatedNotice`, `currentNotices`, `householdBriefing`, `actionCoverage`; imports `../../content/_schema/catalogue`, `../../contracts/primitives`, `../../lib/first-phone/choices`, `../../lib/member/matching`.
- `features/household-changes/editorial.ts`: exports `notices`, `providerEvidence`; imports `./changes`, `./review`.
- `features/household-changes/ui/index.tsx`: imports `react`, `next/cache`, `../../../content/_schema/read-catalogue`, `../../../lib/guard`, `../../../lib/member/changes`, `../changes`, `../editorial`, `../review`.
Existing check files (source evidence, current execution pending): `tests/ult/h9/household-changes.test.ts`.

### FIN-H9-CORRECTIONS

- `features/advice-corrections/ui/index.tsx`: imports `react`.
Existing check files (source evidence, current execution pending): `tests/ult/h9/household-changes.test.ts`.

### FIN-H9-BRIEFING

- `features/household-briefing/ui/index.tsx`: imports `react`.
- `features/event-review/ui/index.tsx`: imports `react`.
- `features/household-changes/ui/panel.tsx`: exports `ChangePanel`; imports `react`, `../../../lib/first-phone/choices`, `../../../lib/first-phone/progress`, `../../../lib/member/matching`, `../changes`, `../review`.
Existing check files (source evidence, current execution pending): `tests/ult/h9/household-changes.test.ts`.

### FIN-H9-COVERAGE

- `features/setup-coverage/ui/index.tsx`: imports `react`.
- `features/provider-health/ui/index.tsx`: imports `react`.
- `features/household-changes/review.ts`: exports `reviewEvents`, `ReviewEvent`, `reviewPrompt`, `ProviderEvidence`, `providerHealth`; imports `../../contracts/primitives`, `../../lib/first-phone/assemble`.
Existing check files (source evidence, current execution pending): `tests/ult/h9/household-changes.test.ts`.

### FIN-H10

- `features/_kit/result.tsx`: exports `ResultObservation`, `ResultCard`, `ResultStateKind`, `ResultState`; imports `react`, `../../contracts/capability`, `./result.module.css`.
- `features/my-way/state.ts`: exports `taskVersion`, `formats`, `supports`, `emptyTask`, `readSlice`; imports `../../contracts/primitives`.
- `features/my-way/task.ts`: exports `formatLabels`, `supportLabels`, `reviewTask`, `firstPhoneReviewDate`; imports `../../contracts/primitives`, `../../lib/first-phone/assemble`.
- `features/my-way/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./task`.
- `features/my-way/ui/task.tsx`: exports `MyWayTask`; imports `react`, `../../_shell/generated-state`, `../../../lib/first-phone/assemble`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../state`, `../task`.
- `features/simple-adult-view/ui/index.tsx`: imports `react`.
- `features/low-data-resume/ui/index.tsx`: imports `react`.
Existing check files (source evidence, current execution pending): `tests/ult/h10/accessibility.test.ts`.

### FIN-H10-FORMATS

- `features/accessible-lesson-formats/formats.ts`: exports `lessonFormats`; imports `../../content/_schema/catalogue`, `../../contracts/lesson`, `../../contracts/primitives`.
- `features/accessible-lesson-formats/ui/index.tsx`: imports `react`, `next/cache`, `../../../content/_schema/read-catalogue`, `../../../lib/guard`, `../formats`.
Existing check files (source evidence, current execution pending): `tests/ult/h10/accessibility.test.ts`.

### FIN-H10-PACK

- `features/offline-household-pack/pack.ts`: exports `MAX_PACK_BYTES`, `currentPackItems`, `buildPack`; imports `../../contracts/primitives`.
- `features/offline-household-pack/public-items.ts`: exports `publicItems`; imports .
- `features/offline-household-pack/ui/index.tsx`: imports `react`, `next/cache`, `../pack`, `../public-items`, `./pack-builder`.
- `features/offline-household-pack/ui/pack-builder.tsx`: exports `PackBuilder`; imports `react`, `../pack`.
Existing check files (source evidence, current execution pending): `tests/ult/h10/accessibility.test.ts`.

### FIN-H11

- `features/supportive-conversation/ui/conversation-builder.tsx`: exports `ConversationBuilder`; imports `react`, `../../../lib/member/ui`.
- `features/supportive-conversation/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./conversation-builder`.
Existing check files (source evidence, current execution pending): `tests/ult/h11/household-independence.test.tsx`.

### FIN-H11-TRIAL

- `features/independence-ladder/ui/index.tsx`: imports `react`.
- `features/practice-before-freedom/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./trial`, `./trial-options`.
- `features/practice-before-freedom/ui/trial-options.ts`: exports `Problem`, `Activity`, `activities`, `supports`, `adultCommitment`, `reviewChoices`; imports .
- `features/practice-before-freedom/ui/trial.tsx`: exports `Trial`; imports `react`, `../../../contracts/primitives`, `../../../lib/first-phone/assemble`, `../../../lib/first-phone/progress`, `../../../lib/member/ui`, `./trial-options`.
Existing check files (source evidence, current execution pending): `tests/ult/h11/household-independence.test.tsx`.

### FIN-H11-EXPORT

- `features/ask-trusted-person/ui/index.tsx`: imports `react`, `../../../lib/member/ui`.
Existing check files (source evidence, current execution pending): `tests/ult/h11/household-independence.test.tsx`.

### FIN-H11-GUIDANCE

- `features/help-without-taking-over/ui/index.tsx`: imports `react`, `../../../lib/member/ui`.
Existing check files (source evidence, current execution pending): `tests/ult/h11/household-independence.test.tsx`.

### FIN-H11-HANDSHAKE

- `features/help-handshake/ui/index.tsx`: imports `react`, `../../../lib/member/ui`.
Existing check files (source evidence, current execution pending): `tests/ult/h11/household-independence.test.tsx`.

### FIN-H12

- `features/ultimate-demo/availability.ts`: exports `getAvailability`; imports `../../contracts/capability`, `../../lib/launch`.
- `features/ultimate-demo/sample.ts`: exports `DEMO_EVENTS`, `DemoEvent`, `startDemo`, `demoProgramme`, `markDemoAction`; imports `../../lib/first-phone/assemble`, `../../lib/first-phone/choices`, `../../lib/first-phone/progress`, `../household-home/journeys`, `../household-home/programme`, `../household-home/state`.
- `features/ultimate-demo/ui/demo.tsx`: imports `react`, `../../../lib/first-phone/assemble`, `../../../lib/member/ui`, `../sample`.
- `features/ultimate-demo/ui/index.tsx`: exports `Availability`; imports `react`, `../../_shell`, `../../../lib/first-phone/plan`, `../../../lib/launch`, `../availability`, `./demo`.
Existing check files (source evidence, current execution pending): `tests/ult/h12/ultimate-demo.test.tsx`.

### FIN-H13

- `features/contact-move/dependencies.ts`: exports `moveDependencies`; imports `../recovery-map/logic/example`, `../recovery-map/logic/simulate`, `../recovery-map/state`, `./state`.
- `features/contact-move/plan.ts`: exports `CHANNEL_LABELS`, `FALLBACK_LABELS`, `STEP_DETAILS`, `STATUS_LABELS`, `isProviderStep`, `nextStep`, `changeTrack`, `moveGap`; imports `./dependencies`, `../../contracts/primitives`, `./state`.
- `features/contact-move/state.ts`: exports `CHANNELS`, `Channel`, `STEPS`, `Step`, `FALLBACKS`, `Fallback`, `Track`, `MoveState`; imports `../../contracts/primitives`.
- `features/contact-move/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./planner`.
- `features/contact-move/ui/planner.tsx`: exports `ContactMove`; imports `next/link`, `react`, `../../_shell/generated-state`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../../lib/member/ui`, `../plan`.
Existing check files (source evidence, current execution pending): `tests/ult/h13/continuity.test.ts`.

### FIN-H13-CONTINUITY

- `features/continuity-pack/pack.ts`: exports `SCENARIOS`, `Scenario`, `CARDS`, `Card`, `authorityGap`, `canRehearse`, `packText`; imports .
- `features/continuity-pack/ui/index.tsx`: imports `next/link`, `react`, `../../../lib/first-phone/progress`, `../../../lib/member/ui`, `../pack`.
Existing check files (source evidence, current execution pending): `tests/ult/h13/continuity.test.ts`.

### FIN-H14

- `features/device-handover/guidance.ts`: exports `makerGuidance`; imports `./model`.
- `features/device-handover/model.ts`: exports `handoverKinds`, `HandoverKind`, `handoverDevices`, `HandoverDevice`, `handoverRoles`, `HandoverRole`, `StepId`, `stepsFor`; imports `../_kit/result`, `../../lib/first-phone/assemble`, `../backup-restore-drill/logic`.
- `features/device-handover/state.ts`: exports `HandoverState`, `emptyHandover`, `readSlice`, `changeScenario`, `toggleStep`; imports `../../contracts/primitives`, `./model`.
- `features/device-handover/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./studio`.
- `features/device-handover/ui/studio.tsx`: exports `HandoverView`; imports `react`, `../../../lib/first-phone/assemble`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../../lib/member/ui`, `../../_kit/result`, `../../_shell/generated-state`.
Existing check files (source evidence, current execution pending): `tests/ult/h14/device-handover.test.tsx`.

### FIN-H15

- `features/household-maintenance/session.ts`: exports `GOAL_LABELS`, `compileSession`, `sessionText`; imports `../../contracts/primitives`, `../household-home/journeys`, `../household-home/state`, `../household-changes/changes`, `./state`.
- `features/household-maintenance/state.ts`: exports `GOALS`, `Goal`, `Preferences`, `emptyPreferences`, `readSlice`; imports `../../contracts/primitives`.
- `features/household-maintenance/ui/index.tsx`: imports `react`, `../../../content/_schema/read-catalogue`, `../../../lib/member/changes`, `../../household-changes/changes`, `../../household-changes/editorial`, `../../../lib/member/content`, `./maintenance`.
- `features/household-maintenance/ui/maintenance.tsx`: exports `Maintenance`; imports `next/link`, `react`, `../../_shell/generated-state`, `../../household-changes/changes`, `../../../lib/first-phone/choices`, `../../../lib/member/matching`, `../../household-home/state`, `../../../lib/first-phone/progress`.
Existing check files (source evidence, current execution pending): `tests/ult/h15/maintenance.test.ts`.

### FIN-H16

- `features/ai-memory-planner/plan.ts`: exports `surfaces`, `stages`, `Surface`, `Stage`, `Review`, `updateReview`, `makePlan`; imports .
- `features/ai-memory-planner/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../plan`.
Existing check files (source evidence, current execution pending): `tests/ult/h16/practice.test.ts`.

### FIN-H16-COMPANION

- `features/ai-companion-boundaries/practice.ts`: exports `situations`, `makePractice`, `boundaries`, `exits`; imports `../../contracts/simulation`, `../academy/sim/logic/player`.
- `features/ai-companion-boundaries/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../academy/sim/logic/player`, `../practice`.
Existing check files (source evidence, current execution pending): `tests/ult/h16/practice.test.ts`.

### FIN-H17

- `features/creator-studio/project.ts`: exports `projects`, `details`, `audiences`, `viewers`, `canSeeProject`, `comments`, `sponsorChoices`, `impersonationChoices`; imports .
- `features/creator-studio/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../photo-cleaner/logic/raster`, `../project`.
Existing check files (source evidence, current execution pending): `tests/ult/h17/labs.test.ts`.

### FIN-H17-EARNINGS

- `features/first-earnings-lab/opportunities.ts`: exports `opportunities`, `makeOpportunityPlayer`; imports `../academy/sim/logic/graph.mjs`, `../academy/sim/logic/player`.
- `features/first-earnings-lab/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../academy/sim/logic/player`, `../opportunities`.
Existing check files (source evidence, current execution pending): `tests/ult/h17/labs.test.ts`.

### FIN-H18

- `features/first-session/action-card.ts`: exports `planActionCard`; imports `../../contracts/primitives`, `../household-home/journeys`.
- `features/first-session/ui/index.tsx`: imports `react`, `../../../lib/first-phone/assemble`, `../../../lib/member/ui`, `../../calendar-reminders/download`, `../../household-home/journeys`, `../action-card`.
Existing check files (source evidence, current execution pending): `tests/ult/h18/action-card.test.ts`.

### FIN-T1

- `features/photo-cleaner/logic/image-file.ts`: exports `PHOTO_LIMITS`, `PhotoError`, `PhotoInfo`, `inspectImage`, `openPhoto`, `cleanPngEncode`; imports .
- `features/photo-cleaner/logic/raster.ts`: exports `Rect`, `MAX_REDACTIONS`, `contains`, `drawRaster`, `exportRaster`; imports `./image-file`.
- `features/photo-cleaner/ui/index.tsx`: imports `react`, `../logic/image-file`, `./photo-editor`, `./photo.module.css`.
- `features/photo-cleaner/ui/photo-editor.tsx`: exports `PhotoEditor`; imports `react`, `../../_kit/result`, `../logic/image-file`, `../logic/raster`, `./photo.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/t1/photo.test.ts`.

### FIN-T2

- `features/link-and-qr/logic/address.ts`: exports `MAX_ADDRESS_LENGTH`, `addressNotes`, `hostRelationships`, `AddressResult`, `explainAddress`; imports .
- `features/link-and-qr/logic/qr-image.ts`: exports `MAX_IMAGE_BYTES`, `readImageDimensions`, `decodeQrPixels`, `decodeQrFile`; imports `qr/decode.js`.
- `features/link-and-qr/logic/qr-payload.ts`: exports `QrPayload`, `describeQrPayload`; imports `./address`.
- `features/link-and-qr/ui/index.tsx`: imports `react`, `../../_kit/result`, `../logic/address`, `../logic/qr-image`, `../logic/qr-payload`, `./preview.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/t2/address.test.ts`, `tests/ult/t2/qr-image.test.ts`.

### FIN-T3

- `features/recovery-map/logic/example.ts`: exports `example`; imports `../state`.
- `features/recovery-map/logic/simulate.ts`: exports `requirements`, `availability`, `mappedItems`, `simulateLoss`, `singlePoints`, `findCycles`, `previewRemoval`; imports `../state`.
- `features/recovery-map/state.ts`: exports `items`, `resources`, `recipients`, `owners`, `purposes`, `startingPoints`, `certainty`, `itemIds`; imports `../../contracts/primitives`.
- `features/recovery-map/ui/editors.tsx`: exports `RecoveryRoutes`, `AccessMap`; imports `react`, `../logic/simulate`, `../state`, `./results`, `./screen`, `./screen.module.css`.
- `features/recovery-map/ui/index.tsx`: imports `react`, `../../../lib/first-phone/facts`, `../../../lib/member/content`, `./screen`.
- `features/recovery-map/ui/results.tsx`: exports `RouteDescription`, `LossResults`, `AccessResult`; imports `react`, `../logic/simulate`, `../state`, `./screen`, `./screen.module.css`.
- `features/recovery-map/ui/screen.tsx`: exports `LocationSource`, `ChangeMap`, `RecoveryMapScreen`; imports `react`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../logic/example`, `../state`, `./editors`, `./results`.
Existing check files (source evidence, current execution pending): `tests/ult/t3/recovery-map.test.ts`.

### FIN-T4

- `features/backup-restore-drill/logic.ts`: exports `restoreLocations`, `RestoreLocation`, `RestoreOutcome`, `RestoreReceipt`, `createRestoreSample`, `readRestoreReference`, `checkRestoreSample`; imports `../../contracts/primitives`.
- `features/backup-restore-drill/ui/index.tsx`: imports `react`, `../../_kit/result`, `../logic`.
Existing check files (source evidence, current execution pending): `tests/ult/t4/backup-restore-drill.test.ts`.

### FIN-T5

- `features/real-cost-lab/logic/cost.ts`: exports `bundles`, `items`, `trials`, `paidPeriods`, `bundleCost`, `trialCost`, `maxRate`, `parsePounds`; imports .
- `features/real-cost-lab/sources.ts`: exports `cancellationRoutes`; imports .
- `features/real-cost-lab/state.ts`: exports `sliceKey`, `maxCommitments`, `categories`, `billers`, `intervals`, `exitStages`, `Commitment`, `readCommitment`; imports `../../contracts/primitives`, `./logic/cost`.
- `features/real-cost-lab/ui/commitment-form.tsx`: exports `categoryLabels`, `billerLabels`, `CommitmentForm`; imports `react`, `../../../lib/member/ui`, `../logic/cost`, `../state`, `./lab.module.css`.
- `features/real-cost-lab/ui/exit-checklist.tsx`: exports `ExitChecklist`; imports `react`, `../../../contracts/primitives`, `../../../lib/member/browser`, `../../../lib/member/state`, `../../../lib/member/types`, `../../../lib/member/ui`, `../../_shell/generated-state`, `../logic/cost`.
- `features/real-cost-lab/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./exit-checklist`, `./pretend-shop`.
- `features/real-cost-lab/ui/pretend-shop.tsx`: exports `PretendShop`; imports `react`, `../../../lib/member/ui`, `../logic/cost`, `./lab.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/t5/real-cost-lab.test.tsx`.

### FIN-T6

- `features/prompt-privacy/logic/check.ts`: exports `MAX_PROMPT_LENGTH`, `Finding`, `PromptCheck`, `checkPrompt`, `replaceFinding`; imports `../../request-check/logic/text-span`.
- `features/prompt-privacy/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../request-check/logic/text-span`, `../logic/check`.
Existing check files (source evidence, current execution pending): `tests/ult/t6/check.test.ts`.

### FIN-T7

- `features/evidence-workspace/credentials.ts`: exports `maxCredentialFileBytes`, `CredentialResult`, `resultForStore`, `inspectJpegHeader`, `checkCredentials`; imports `@contentauth/c2pa-types`.
- `features/evidence-workspace/practice.ts`: exports `c2pa`, `imageSearch`, `sources`, `claims`, `ClaimId`, `summariseEvidence`, `provenance`, `aiPractice`; imports .
- `features/evidence-workspace/ui/credential-reader.tsx`: exports `CredentialReader`; imports `react`, `../credentials`, `./workspace.module.css`.
- `features/evidence-workspace/ui/index.tsx`: imports `react`, `../practice`, `./credential-reader`, `./workspace.module.css`.
Existing check files (source evidence, current execution pending): `tests/ult/t7/credential-reader.browser.test.ts`, `tests/ult/t7/evidence-workspace.test.tsx`.

### FIN-T8

- `features/privacy-export/compiler.ts`: exports `selectionFits`, `checkPng`, `compilePhoto`; imports `../photo-cleaner/logic/image-file`, `../photo-cleaner/logic/raster`.
- `features/privacy-export/ui/index.tsx`: imports `react`, `../../photo-cleaner/logic/image-file`, `./photo-review`.
- `features/privacy-export/ui/photo-review.tsx`: exports `PhotoReview`; imports `react`, `../../photo-cleaner/logic/image-file`, `../../photo-cleaner/logic/raster`, `../compiler`.
Existing check files (source evidence, current execution pending): `tests/ult/t8/clues.test.ts`, `tests/ult/t8/compiler.test.ts`.

### FIN-T8-CLUES

- `features/combined-clues/rehearsal.ts`: exports `clues`, `Clue`, `explainClues`; imports .
- `features/combined-clues/ui/index.tsx`: imports `react`, `../rehearsal`.
Existing check files (source evidence, current execution pending): `tests/ult/t8/clues.test.ts`, `tests/ult/t8/compiler.test.ts`.

### FIN-T9

- `features/who-can-see-this/logic/preview.ts`: exports `sharingChoices`, `namedRecipients`, `Sharing`, `Recipient`, `previewAudience`; imports .
- `features/who-can-see-this/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../logic/preview`.
Existing check files (source evidence, current execution pending): `tests/ult/t9/preview.test.ts`.

### FIN-T10

- `features/ai-permission-lab/logic/lab.ts`: exports `workspace`, `permissionChoices`, `Permission`, `runPermissionPractice`; imports .
- `features/ai-permission-lab/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../logic/lab`.
Existing check files (source evidence, current execution pending): `tests/ult/t10/lab.test.ts`.

### FIN-T11

- `features/shared-device-hand-back/rehearsal.ts`: exports `contexts`, `Context`, `surfaces`, `Surface`, `surfaceIds`, `remainingSurfaces`; imports .
- `features/shared-device-hand-back/ui/index.tsx`: imports `react`, `react-dom`, `../rehearsal`.
Existing check files (source evidence, current execution pending): `tests/ult/t11/rehearsal.test.ts`.

### FIN-T12

- `features/compatibility-planner/logic.ts`: exports `withinDraftWindow`, `updateSchedule`, `accountFit`, `routerFit`, `parsePounds`, `comparePlans`; imports `../../contracts/primitives`, `./models`, `./preview-sources`, `./state`.
- `features/compatibility-planner/models.ts`: exports `models`, `ModelId`, `chromeVersions`, `profiles`, `goals`, `networks`, `routerChoices`, `subscriptions`; imports .
- `features/compatibility-planner/preview-sources.ts`: exports `previewSources`; imports .
- `features/compatibility-planner/state.ts`: exports `slots`, `Slot`, `Device`, `Costs`, `Planner`, `emptyPlanner`, `newDevice`, `maxPence`; imports `../../contracts/primitives`, `./models`.
- `features/compatibility-planner/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./planner`.
- `features/compatibility-planner/ui/planner.tsx`: exports `CompatibilityPlanner`; imports `react`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../logic`, `../models`, `../preview-sources`.
Existing check files (source evidence, current execution pending): `tests/ult/t12/compatibility-planner.test.ts`.

### FIN-T13

- `features/portable-household-pack/logic.ts`: exports `choosePack`, `previewPack`, `applyPack`; imports `../household-home/journeys`, `../household-home/state`, `./state`.
- `features/portable-household-pack/state.ts`: exports `taskIds`, `packSlug`, `maxPackBytes`, `PackItem`, `PortablePack`, `readSlice`, `readPackFile`; imports `../../contracts/primitives`, `../household-home/journeys`.
- `features/portable-household-pack/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `./pack-view`.
- `features/portable-household-pack/ui/pack-view.tsx`: exports `PortablePackView`; imports `react`, `react-dom`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../_shell/generated-state`, `../../household-home/journeys`, `../../household-home/state`, `../logic`.
Existing check files (source evidence, current execution pending): `tests/ult/t13/pack.test.ts`.

### FIN-T14

- `features/settings-practice/logic/practice.ts`: exports `illustrationVersion`, `practiceGraph`, `settingsPractice`; imports `../../academy/sim/logic/player`.
- `features/settings-practice/ui/index.tsx`: imports `react`, `../../../lib/member/ui`, `../../academy/sim/logic/player`, `../logic/practice`.
Existing check files (source evidence, current execution pending): `tests/ult/t14/practice.test.ts`.

### FIN-T15

- `features/library-search/index-source.ts`: exports `buildSearchIndex`, `loadSearchIndex`; imports `node:fs`, `node:path`, `gray-matter`, `../../contracts/capability`, `../../lib/launch`, `../../lib/catalogue`, `../../lib/member/content`, `../../lib/member/types`.
- `features/library-search/search.ts`: exports `SearchKind`, `SearchEntry`, `MAX_QUERY_CHARS`, `searchLibrary`; imports .
- `features/library-search/ui/index.tsx`: imports `react`, `../../_shell`, `../index-source`, `./search`.
- `features/library-search/ui/search.tsx`: exports `SearchView`; imports `react`, `../../../lib/member/ui`, `../search`.
Existing check files (source evidence, current execution pending): `tests/ult/t15/library-search.test.tsx`.

### FIN-T16

- `features/calendar-reminders/download.ts`: exports `downloadCalendarReminder`; imports `./logic`.
- `features/calendar-reminders/logic.ts`: exports `CalendarReminderKind`, `calendarTextLine`, `CalendarReminder`, `createCalendarReminder`; imports `../../contracts/primitives`.
- `features/calendar-reminders/ui/index.tsx`: imports `react`, `../../../contracts/primitives`, `../download`, `../logic`.
Existing check files (source evidence, current execution pending): `tests/ult/t16/calendar-reminders.test.ts`.

### FIN-P1

- `features/dns-check/adapter/cloudflare-families.ts`: exports `cloudflareFamiliesAdapter`, `DnsCheckAdapter`; imports `@/contracts/probe-result`.
Existing check files (source evidence, current execution pending): `tests/ult/p1/adapter.test.ts`.

### FIN-P2

- `features/dns-check/logic/classify.ts`: exports `DnsCheckDecision`, `classifyProbeResultFile`; imports `@/contracts/probe-result`, `../adapter/cloudflare-families`.
Existing check files (source evidence, current execution pending): `tests/ult/p2/classify.test.ts`.

### FIN-P3

Existing check files (source evidence, current execution pending): .

### FIN-P4

- `app/api/check/echo/route.ts`: exports `POST`; imports .
Existing check files (source evidence, current execution pending): `tests/ult/p4/echo.test.ts`.

### FIN-P5

- `features/dns-check/ui/index.tsx`: imports `react`, `@/contracts/probe-result`, `@/features/_kit/result`, `../adapter/cloudflare-families`, `../logic/classify`, `./result`, `./check.module.css`.
- `features/dns-check/ui/result.ts`: exports `outcomes`, `method`, `untested`, `reasonText`, `nextStepsFor`, `FileRead`, `readResultsFile`, `syntheticDecision`; imports `@/contracts/evidence-receipt`, `@/contracts/probe-result`, `../adapter/cloudflare-families`, `../fixtures/blocked.json`, `../fixtures/ordinary.json`, `../fixtures/retest.json`, `../logic/classify`.
Existing check files (source evidence, current execution pending): `tests/ult/p5/setup-check.test.tsx`.

### FIN-SC1

Existing check files (source evidence, current execution pending): `tests/ult/sc1/pack.test.ts`.

### FIN-SC2

- `features/request-check/logic/analyse.ts`: exports `MAX_INPUT_CHARACTERS`, `RequestAnalysisOptions`, `createRequestAnalyser`; imports `../../../contracts/primitives`, `../../../contracts/scam-analysis`, `./bundle`, `./matching`.
- `features/request-check/logic/bundle.ts`: exports `RuleRecord`, `RulePack`, `AdvicePack`, `CompiledRule`, `compileRules`, `hasCurrentAdvice`; imports `../../../contracts/primitives`.
- `features/request-check/logic/matching.ts`: exports `prepareMatchText`, `findHits`; imports `./bundle`, `./text-span`.
- `features/request-check/logic/text-span.ts`: exports `TextSpan`, `sliceTextSpan`; imports .
Existing check files (source evidence, current execution pending): `tests/ult/sc2/analyse.test.ts`.

### FIN-SC3

- `features/request-check/ui/RequestCheck.tsx`: exports `RequestCheck`; imports `react`, `react-dom`, `../logic/analyse`, `../logic/text-span`, `./RequestResult`, `./release`, `./selection`, `./use-analysis`.
- `features/request-check/ui/RequestResult.tsx`: exports `RequestFailure`, `RequestResult`; imports `react`, `../../../contracts/scam-analysis`, `../../_kit/result`, `../logic/text-span`, `./present-result`, `./release`, `./request-check.module.css`.
- `features/request-check/ui/analysis.worker.ts`: imports `../logic/analyse`, `./release`.
- `features/request-check/ui/present-result.ts`: exports `DisplayRequest`, `presentMatches`; imports `../../../contracts/scam-analysis`, `../logic/text-span`, `./release`.
- `features/request-check/ui/release.ts`: exports `RequestCheckRelease`, `RequestCheckRun`; imports `../logic/bundle`.
- `features/request-check/ui/selection.ts`: exports `REDACTION`, `countWithinLimit`, `replaceSelection`; imports `../logic/analyse`.
- `features/request-check/ui/use-analysis.ts`: exports `useRequestAnalysis`; imports `react`, `../../../contracts/scam-analysis`, `./release`.
- `features/request-check/isolated/build.mjs`: exports `requestPath`, `buildRequestCheck`; imports `node:crypto`, `node:url`, `vite`.
- `features/request-check/isolated/entry.tsx`: imports `react`, `react-dom/client`, `../ui/RequestCheck`, `../ui/analysis.worker?worker&inline`, `./publication`.
- `features/request-check/isolated/publication.ts`: exports `release`; imports `../ui/release`.
- `features/request-check/isolated/serve.mjs`: exports `serveRequestCheck`; imports `node:http`, `node:url`, `./build.mjs`.
Existing check files (source evidence, current execution pending): `tests/ult/sc3/browser.test.ts`, `tests/ult/sc3/result.test.ts`, `tests/ult/sc4/isolated-build.test.ts`, `tests/ult/sc4/isolation-browser.test.ts`.

### FIN-L1

- `features/lesson-player/ui/index.tsx`: imports `react`, `../../academy/lesson/player`, `../../academy/lesson/fixture`, `../../academy/lesson/records`, `../../../lib/member/content`.
- `features/academy/lesson/fixture.ts`: exports `previewLessons`; imports `../../../contracts/lesson`, `../../../contracts/learning-content`, `./records`.
- `features/academy/lesson/player.tsx`: exports `LessonPlayer`; imports `react`, `../../../contracts/lesson`, `../../../lib/member/ui`, `./records`.
- `features/academy/lesson/records.ts`: exports `lessonFormats`, `lessonSections`, `previewLessonToolId`, `admitLesson`, `lessonsForPreview`, `lessonBookmarkKey`, `LessonBookmark`, `canBookmark`; imports `../../../contracts/learning-content`, `../../../contracts/lesson`, `../../../contracts/primitives`, `../../../lib/first-phone/choices`.
Existing check files (source evidence, current execution pending): `tests/ult/l1/lesson-player.test.tsx`.

### FIN-L2

- `features/simulation-player/ui/index.tsx`: imports `react`, `../../academy/sim/ui/player`, `../../academy/sim/ui/fixture`.
- `features/academy/sim/logic/graph.mjs`: exports `hasOnlyDataFields`, `checkSimulationGraph`; imports .
- `features/academy/sim/logic/player.ts`: exports `SimulationState`, `SimulationAction`, `createSimulationPlayer`; imports `./graph.mjs`.
- `features/academy/sim/ui/fixture.ts`: exports `simulationExamples`; imports `../../../../contracts/simulation`.
- `features/academy/sim/ui/player.tsx`: exports `SimulationOption`, `SimulationPlayer`; imports `react`, `../../../../contracts/simulation`, `../../../../lib/member/ui`, `../logic/player`, `./records`.
- `features/academy/sim/ui/records.ts`: exports `prepareSimulation`; imports `../../../../contracts/simulation`, `../logic/player`.
Existing check files (source evidence, current execution pending): `tests/ult/l2a/simulation.test.ts`, `tests/ult/l2b/simulation-player.test.tsx`.

### FIN-L3

- `features/academy-missions/state.ts`: exports `previewMissionVersion`, `previewRevisitId`, `MissionProgress`, `blankProgress`, `readSlice`; imports `../../contracts/primitives`.
- `features/academy-missions/ui/index.tsx`: imports `react`, `../../../lib/member/content`, `../../academy/mission/preview`, `../../academy/mission/view`.
- `features/academy/mission/link.ts`: exports `linkMission`, `LinkedMission`, `recordMission`; imports `../../../content/_schema/catalogue`, `../../../contracts/evidence-receipt`, `../../../contracts/learning-result`, `../../../contracts/lesson`, `../../../contracts/mission`, `../../../contracts/primitives`, `../../../contracts/task`.
- `features/academy/mission/preview.ts`: exports `previewRevisit`, `preparePreviewMission`; imports `../../../contracts/mission`, `../../academy-missions/state`, `../../household-home/journeys`, `../../../lib/member/types`, `../lesson/fixture`, `../sim/ui/fixture`, `./link`.
- `features/academy/mission/revisit.ts`: exports `nextRevisit`; imports `../../../content/_schema/catalogue`, `../../../contracts/mission`, `../sim/ui/records`.
- `features/academy/mission/view.tsx`: exports `MissionView`; imports `react`, `../../../contracts/simulation`, `../../../lib/first-phone/progress`, `../../../lib/member/browser`, `../../../lib/member/types`, `../../../lib/member/ui`, `../../_shell/generated-state`, `../../academy-missions/state`.
Existing check files (source evidence, current execution pending): `tests/ult/l3/mission.test.ts`.

### FIN-L4

- `features/academy-roles/ui/index.tsx`: imports `react`, `../../academy/lesson/fixture`, `../../academy/mission/preview`, `../../academy/roles/view`, `../../academy/sim/ui/fixture`, `../../../lib/member/content`.
- `features/academy/roles/session.ts`: exports `roleOptions`, `chooseSession`; imports `../../../contracts/learning-content`, `../../../contracts/primitives`, `../../../lib/first-phone/choices`, `../lesson/records`, `../sim/ui/records`.
- `features/academy/roles/view.tsx`: exports `RoleSessionView`; imports `react`, `../../../content/_schema/catalogue`, `../../../contracts/lesson`, `../../../contracts/primitives`, `../../../contracts/simulation`, `../../../lib/first-phone/choices`, `../../../lib/member/ui`, `../sim/ui/player`.
Existing check files (source evidence, current execution pending): `tests/ult/l4/roles.test.tsx`.

### ULT-M1

- `app/api/account/export/route.ts`: exports `dynamic`, `GET`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/db`, `../../../../lib/billing/account`.
- `app/api/account/refund/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/billing/account`, `../../../../lib/billing/local`, `../../../../lib/db`.
- `scripts/local-stack/stand-in.mjs`: exports `createStandIn`; imports `./config.mjs`, `node:crypto`, `node:fs/promises`, `./made-up-event.mjs`, `node:path`.
- `tests-db/local-stack.test.ts`: imports `vitest`, `node:crypto`, `node:child_process`, `node:net`, `node:path`, `node:util`, `next/server`, `@supabase/supabase-js`.
Existing check files (source evidence, current execution pending): `tests/account-routes.test.ts`, `tests/account.test.ts`, `tests/local-stack-events.test.ts`.

### ULT-M2

- `lib/billing/account.ts`: exports `AccountPurchase`, `accountPurchases`, `refundEligible`; imports `@supabase/supabase-js`, `../access`.
- `lib/billing/fulfilment.ts`: exports `BILLING_KINDS`, `BillingEvent`, `parseBillingEvent`, `eventHash`, `verifyBillingSignature`, `readBillingBody`, `persistBillingEvent`, `StripeConfig`; imports `node:crypto`, `@supabase/supabase-js`, `../checkout`, `../membership`, `./stripe-api-version.mjs`.
- `lib/billing/local.ts`: exports `localBillingUrl`, `localBillingRequest`; imports .
- `lib/billing/refund.ts`: exports `REFUND_DAYS`, `RefundablePurchase`, `refundablePurchase`, `refundMailto`; imports `@supabase/supabase-js`, `../access`, `../db`.
- `lib/billing/standing.ts`: exports `Standing`, `purchaseStanding`, `STANDING_WORDS`; imports `@supabase/supabase-js`, `../access`, `../db`, `./fulfilment`, `../membership`.
- `lib/billing/stripe-api-version.mjs`: exports `STRIPE_API_VERSION`; imports .
- `lib/membership.ts`: exports `RENEWAL_WINDOW_DAYS`, `membershipAccessDays`, `membershipEndsAt`, `accessOpen`, `renewalOpen`, `endDateWords`; imports .
- `app/api/billing/checkout/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/policy`, `../../../../lib/auth/session`, `../../../../lib/checkout`, `../../../../lib/db`, `../../../../lib/legal`, `../../../../lib/billing/fulfilment`.
- `app/api/billing/local/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/auth/session`, `../../../../lib/auth/policy`, `../../../../lib/db`, `../../../../lib/legal`, `../../../../lib/billing/local`, `../../../../lib/checkout`, `../../../../lib/billing/account`.
- `app/api/billing/webhook/route.ts`: exports `dynamic`, `runtime`, `POST`; imports `../../../../lib/db`, `../../../../lib/billing/fulfilment`.
Existing check files (source evidence, current execution pending): `tests/billing-fulfilment.test.ts`, `tests/billing-webhook.test.ts`, `tests/membership-offer.test.tsx`, `tests/membership-expiry.test.tsx`.

### ULT-M3

- `lib/access.ts`: exports `AccessUser`, `hasLibraryAccess`, `hasCurrentEntitlement`, `getCurrentUser`; imports `./auth/session`, `./membership`.
- `lib/auth/complete.ts`: exports `SignInFailure`, `completeSignIn`; imports `next/server`, `@supabase/supabase-js`, `./session`, `./policy`.
- `lib/auth/policy.ts`: exports `SESSION_COOKIE`, `FLOW_COOKIE`, `EMAIL_COOKIE`, `FLOW_MAX_AGE`, `SESSION_MAX_AGE`, `AUTH_HEADERS`, `appOrigin`, `safeReturnPath`; imports `node:crypto`.
- `lib/auth/session.ts`: exports `VerifiedIdentity`, `PurchaseAccessRow`, `RenewalAccessRow`, `SubscriptionAccessRow`, `AdultSession`, `SessionIo`, `IdentityStore`, `authConfigured`; imports `@supabase/supabase-js`, `next/headers`, `next/cache`, `../db`, `../access`, `../household/contracts`, `./policy`, `../membership`.
Existing check files (source evidence, current execution pending): `tests/auth-session.test.ts`, `tests/auth-routes.test.ts`, `tests/account-view.test.ts`.

### ULT-M4

- `app/account/page.tsx`: exports `dynamic`, `metadata`; imports `react`, `next/link`, `next/navigation`, `../../components/SiteHeader`, `../../components/SiteFooter`, `../../lib/auth/session`, `../../lib/db`, `../../lib/billing/account`.
- `app/account/BrowserPrivacy.tsx`: exports `BrowserPrivacy`; imports `react`, `../../lib/first-phone/choices`, `../../lib/first-phone/progress`.
- `app/account/receipt/page.tsx`: exports `dynamic`; imports `react`, `next/link`, `next/navigation`, `../../../components/SiteHeader`, `../../../components/SiteFooter`, `../../checklist/PrintButton`, `../../../lib/billing/account`, `../../../lib/auth/session`.
Existing check files (source evidence, current execution pending): `tests/account-routes.test.ts`, `tests/account-view.test.ts`, `tests/account.test.ts`.

### ULT-M5

- `lib/events.ts`: exports `EVENT_TYPES`, `EventType`, `EventInput`, `track`; imports .
Existing check files (source evidence, current execution pending): .

The seven short-entry families are traced rather than called empty: advice-corrections/household-briefing/event-review/setup-coverage/provider-health link to household-changes and its currentNotices/householdBriefing/actionCoverage/reviewPrompt/providerHealth consumers; simple-adult-view/low-data-resume link to my-way/MyWayTask. These routes do not prove current connector reports (editorial arrays are empty) or all acceptance requirements. KW011/013/014/015 are authored workflows under one request-workflows runner; KW033/034/035 under account-guidance; KW024/025/030/044/045 under platform-guides; KW086–090 under ai-at-home. Their implementation imports and tests, not first-named crosswalk ownership, drive the allocations above.

Learning remains a demonstrated gap: lesson-player imports previewLessons, simulation-player imports simulationExamples, mission preview imports both, and roles imports all these fixtures. Authored inventory is separate and draft/held; fixture players cannot establish full curriculum delivery. FIN-CONTENT must expose the admitted boundary; FIN-L1/L2 then L3/L4 connect it without changing publication decisions.

## Authored record inventory by sole track owner

Each filename below is an actual source record at the pinned baseline, including variants. Presence/status is not factual/educational approval. Every track card carries the complete Part B production criteria and requires full records, supporting sources and variant decisions. No held-out scam files were opened or enumerated for this map.

### FIN-C01

- `content/academy/lessons/CUR-01-L1.younger-together.json`: ID `CUR-01-L1`, status `draft`, variant `younger-together`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L4.json`: ID `CUR-01-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L2.teen.json`: ID `CUR-01-L2`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L5.json`: ID `CUR-01-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L2.json`: ID `CUR-01-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L3.json`: ID `CUR-01-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L1.json`: ID `CUR-01-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L4.pre-teen.json`: ID `CUR-01-L4`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L3.facilitator.json`: ID `CUR-01-L3`, status `draft`, variant `facilitator`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L6.json`: ID `CUR-01-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L5.easy-reading-adult.json`: ID `CUR-01-L5`, status `draft`, variant `easy-reading-adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-01-L6.younger-together.json`: ID `CUR-01-L6`, status `draft`, variant `younger-together`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-01-B.json`: ID `SIM-01-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-01-C.json`: ID `SIM-01-C`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-01-B.teen.json`: ID `SIM-01-B`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-01-A.pre-teen.json`: ID `SIM-01-A`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-01-A.json`: ID `SIM-01-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-01-B.pre-teen.json`: ID `MIS-01-B`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-01-A.json`: ID `MIS-01-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-01-B.teen.json`: ID `MIS-01-B`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-01-B.json`: ID `MIS-01-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-CHILDLINE-ABOUT.json`: ID `SRC-01-CHILDLINE-ABOUT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-CHILDLINE-ASK.json`: ID `SRC-01-CHILDLINE-ASK`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-CHILDLINE-CONTACT.json`: ID `SRC-01-CHILDLINE-CONTACT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-CHILDLINE-FRIEND.json`: ID `SRC-01-CHILDLINE-FRIEND`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-DFE.json`: ID `SRC-01-DFE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-NCSC.json`: ID `SRC-01-NCSC`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-NSPCC-CONTROLS.json`: ID `SRC-01-NSPCC-CONTROLS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/01/SRC-01-NSPCC-TALK.json`: ID `SRC-01-NSPCC-TALK`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C02

- `content/academy/lessons/CUR-02-L2.json`: ID `CUR-02-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-02-L3.json`: ID `CUR-02-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-02-L4.json`: ID `CUR-02-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-02-L5.json`: ID `CUR-02-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-02-L6.json`: ID `CUR-02-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-02-L1.json`: ID `CUR-02-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-02-A.json`: ID `SIM-02-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-02-C.json`: ID `SIM-02-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-02-B.json`: ID `SIM-02-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-02-B.json`: ID `MIS-02-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-02-A.json`: ID `MIS-02-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/02/SRC-02-DFE.json`: ID `SRC-02-DFE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/02/SRC-02-JCQ.json`: ID `SRC-02-JCQ`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/02/SRC-02-NIST.json`: ID `SRC-02-NIST`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C03

- `content/academy/lessons/CUR-03-L3.json`: ID `CUR-03-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-03-L2.json`: ID `CUR-03-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-03-L5.json`: ID `CUR-03-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-03-L4.json`: ID `CUR-03-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-03-L6.json`: ID `CUR-03-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-03-L1.json`: ID `CUR-03-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-03-C.json`: ID `SIM-03-C`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-03-B.json`: ID `SIM-03-B`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-03-A.json`: ID `SIM-03-A`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-03-A.json`: ID `MIS-03-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-03-B.json`: ID `MIS-03-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-C2PA-EXPLAINER.json`: ID `SRC-03-C2PA-EXPLAINER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-C2PA.json`: ID `SRC-03-C2PA`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-NIST.json`: ID `SRC-03-NIST`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-POLICE-SCOTLAND.json`: ID `SRC-03-POLICE-SCOTLAND`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-THINK-FRAUD.json`: ID `SRC-03-THINK-FRAUD`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/03/SRC-03-UNESCO.json`: ID `SRC-03-UNESCO`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C04

- `content/academy/lessons/CUR-04-L6.json`: ID `CUR-04-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-04-L1.json`: ID `CUR-04-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-04-L3.json`: ID `CUR-04-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-04-L2.json`: ID `CUR-04-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-04-L5.json`: ID `CUR-04-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-04-L4.json`: ID `CUR-04-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-04-A.json`: ID `SIM-04-A`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-04-C.json`: ID `SIM-04-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-04-B.json`: ID `SIM-04-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-04-B.json`: ID `MIS-04-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-04-A.json`: ID `MIS-04-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-ACCOUNT.json`: ID `SRC-04-ACCOUNT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-AFTER.json`: ID `SRC-04-AFTER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-BILLING.json`: ID `SRC-04-BILLING`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-CODE.json`: ID `SRC-04-CODE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-FRAUD.json`: ID `SRC-04-FRAUD`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-GMAIL.json`: ID `SRC-04-GMAIL`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-INVALID.json`: ID `SRC-04-INVALID`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-PRESSURE.json`: ID `SRC-04-PRESSURE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-QR-PREVIEW.json`: ID `SRC-04-QR-PREVIEW`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-QR.json`: ID `SRC-04-QR`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-RECOVERY.json`: ID `SRC-04-RECOVERY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-REPORT.json`: ID `SRC-04-REPORT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-SCOTLAND.json`: ID `SRC-04-SCOTLAND`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-SELLERS.json`: ID `SRC-04-SELLERS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-SMISHING.json`: ID `SRC-04-SMISHING`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-SUPPORT.json`: ID `SRC-04-SUPPORT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-TERMS.json`: ID `SRC-04-TERMS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/04/SRC-04-URI.json`: ID `SRC-04-URI`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C05

- `content/academy/lessons/CUR-05-L6.json`: ID `CUR-05-L6`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-05-L1.json`: ID `CUR-05-L1`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-05-L2.json`: ID `CUR-05-L2`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-05-L3.json`: ID `CUR-05-L3`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-05-L4.json`: ID `CUR-05-L4`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-05-L5.json`: ID `CUR-05-L5`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-05-C.json`: ID `SIM-05-C`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-05-B.json`: ID `SIM-05-B`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-05-A.json`: ID `SIM-05-A`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-05-A.json`: ID `MIS-05-A`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-05-B.json`: ID `MIS-05-B`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/teen/MIS-05-A.json`: ID `MIS-05-A`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/adult/MIS-05-A.json`: ID `MIS-05-A`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/adult/MIS-05-B.json`: ID `MIS-05-B`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/05/SRC-05-CHILDLINE-SUPPORT.json`: ID `SRC-05-CHILDLINE-SUPPORT`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/05/SRC-05-NSPCC-LISTENING.json`: ID `SRC-05-NSPCC-LISTENING`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/05/SRC-05-STOP-THINK-FRAUD.json`: ID `SRC-05-STOP-THINK-FRAUD`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/05/SRC-05-UKCIS-RELATIONSHIPS.json`: ID `SRC-05-UKCIS-RELATIONSHIPS`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C06

- `content/academy/lessons/CUR-06-L1.json`: ID `CUR-06-L1`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-06-L6.json`: ID `CUR-06-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-06-L4.json`: ID `CUR-06-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-06-L5.json`: ID `CUR-06-L5`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-06-L2.json`: ID `CUR-06-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-06-L3.json`: ID `CUR-06-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-06-A.json`: ID `SIM-06-A`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-06-B.json`: ID `SIM-06-B`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-06-C.json`: ID `SIM-06-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-06-B.json`: ID `MIS-06-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-06-A.json`: ID `MIS-06-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-childline.json`: ID `src-06-childline`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-discord-contact.json`: ID `src-06-discord-contact`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-discord-report.json`: ID `src-06-discord-report`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-epic-controls.json`: ID `src-06-epic-controls`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-epic-renewal.json`: ID `src-06-epic-renewal`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-epic-security.json`: ID `src-06-epic-security`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/06/src-06-youtube-options.json`: ID `src-06-youtube-options`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C07

- `content/academy/lessons/CUR-07-L1.json`: ID `CUR-07-L1`, status `draft`, variant `younger-together`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-07-L6.json`: ID `CUR-07-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-07-L5.json`: ID `CUR-07-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-07-L4.json`: ID `CUR-07-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-07-L3.json`: ID `CUR-07-L3`, status `draft`, variant `easy-reading-adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-07-L2.json`: ID `CUR-07-L2`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-07-B.json`: ID `SIM-07-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-07-C.json`: ID `SIM-07-C`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-07-A.json`: ID `SIM-07-A`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-07-A.json`: ID `MIS-07-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-07-B.json`: ID `MIS-07-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-APPLE-ACCOUNT-ACTIVITY.json`: ID `SRC-07-APPLE-ACCOUNT-ACTIVITY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-APPLE-BACKUP.json`: ID `SRC-07-APPLE-BACKUP`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-APPLE-RECOVERY.json`: ID `SRC-07-APPLE-RECOVERY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-APPLE-REQUEST.json`: ID `SRC-07-APPLE-REQUEST`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-APPLE-UPDATE.json`: ID `SRC-07-APPLE-UPDATE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-CLOUDFLARE-MAC.json`: ID `SRC-07-CLOUDFLARE-MAC`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-CLOUDFLARE-PRESET.json`: ID `SRC-07-CLOUDFLARE-PRESET`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-CLOUDFLARE-PRIVACY.json`: ID `SRC-07-CLOUDFLARE-PRIVACY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-MOZILLA-DOH.json`: ID `SRC-07-MOZILLA-DOH`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-NCSC-2SV.json`: ID `SRC-07-NCSC-2SV`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-NCSC-EMAIL.json`: ID `SRC-07-NCSC-EMAIL`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-NCSC-MANAGER.json`: ID `SRC-07-NCSC-MANAGER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/07/SRC-07-NCSC-PASSKEY.json`: ID `SRC-07-NCSC-PASSKEY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C08

- `content/academy/lessons/CUR-08-L4.json`: ID `CUR-08-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-08-L5.json`: ID `CUR-08-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-08-L2.json`: ID `CUR-08-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-08-L3.json`: ID `CUR-08-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-08-L1.json`: ID `CUR-08-L1`, status `draft`, variant `younger-together`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-08-L6.json`: ID `CUR-08-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-08-A.json`: ID `SIM-08-A`, status `draft`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-08-C.json`: ID `SIM-08-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-08-B.json`: ID `SIM-08-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-08-B.json`: ID `MIS-08-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-08-A.json`: ID `MIS-08-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-apple-permission.json`: ID `src-08-apple-permission`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-ask-first.json`: ID `src-08-ask-first`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-ico-sharing.json`: ID `src-08-ico-sharing`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-photos-location.json`: ID `src-08-photos-location`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-photos-sharing.json`: ID `src-08-photos-sharing`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-photos-stop.json`: ID `src-08-photos-stop`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/08/src-08-youtube-impersonation.json`: ID `src-08-youtube-impersonation`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C09

- `content/academy/lessons/CUR-09-L5.json`: ID `CUR-09-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-09-L4.json`: ID `CUR-09-L4`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-09-L3.json`: ID `CUR-09-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-09-L2.json`: ID `CUR-09-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-09-L1.json`: ID `CUR-09-L1`, status `draft`, variant `younger-together`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-09-L6.json`: ID `CUR-09-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-09-C.json`: ID `SIM-09-C`, status `draft`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-09-B.json`: ID `SIM-09-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-09-A.json`: ID `SIM-09-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-09-A.json`: ID `MIS-09-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-09-B.json`: ID `MIS-09-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-ads.json`: ID `src-09-ads`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-design.json`: ID `src-09-design`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-family-media.json`: ID `src-09-family-media`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-iphone-focus.json`: ID `src-09-iphone-focus`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-kids-autoplay.json`: ID `src-09-kids-autoplay`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/09/src-09-recommendations.json`: ID `src-09-recommendations`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C10

- `content/academy/lessons/CUR-10-L5.json`: ID `CUR-10-L5`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-10-L4.json`: ID `CUR-10-L4`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-10-L3.json`: ID `CUR-10-L3`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-10-L2.json`: ID `CUR-10-L2`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-10-L1.json`: ID `CUR-10-L1`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-10-L6.json`: ID `CUR-10-L6`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-10-A.json`: ID `SIM-10-A`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-10-C.json`: ID `SIM-10-C`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-10-B.json`: ID `SIM-10-B`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-10-B.json`: ID `MIS-10-B`, status `held`, variant `pre-teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-10-A.json`: ID `MIS-10-A`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/teen/MIS-10-B.json`: ID `MIS-10-B`, status `held`, variant `teen`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/10/SRC-10-CHILDLINE-BULLYING.json`: ID `SRC-10-CHILDLINE-BULLYING`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/10/SRC-10-DFE-SCHOOL-BOUNDARY.json`: ID `SRC-10-DFE-SCHOOL-BOUNDARY`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/10/SRC-10-DFE-TEACHING.json`: ID `SRC-10-DFE-TEACHING`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/10/SRC-10-NSPCC-LISTENING.json`: ID `SRC-10-NSPCC-LISTENING`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/10/SRC-10-UKCIS-BULLYING.json`: ID `SRC-10-UKCIS-BULLYING`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C11

- `content/academy/lessons/CUR-11-L4.json`: ID `CUR-11-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-11-L5.json`: ID `CUR-11-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-11-L2.json`: ID `CUR-11-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-11-L3.json`: ID `CUR-11-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-11-L1.json`: ID `CUR-11-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-11-L6.json`: ID `CUR-11-L6`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-11-C.json`: ID `SIM-11-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-11-B.json`: ID `SIM-11-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-11-A.json`: ID `SIM-11-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-11-A.json`: ID `MIS-11-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-11-B.json`: ID `MIS-11-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-ADVERT.json`: ID `SRC-11-ADVERT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-BANK.json`: ID `SRC-11-BANK`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-CHECKER.json`: ID `SRC-11-CHECKER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-FCA.json`: ID `SRC-11-FCA`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-IDENTITY.json`: ID `SRC-11-IDENTITY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-INVOICE.json`: ID `SRC-11-INVOICE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-JOBS.json`: ID `SRC-11-JOBS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-LOSS.json`: ID `SRC-11-LOSS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-NOTES.json`: ID `SRC-11-NOTES`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-RECOVERY.json`: ID `SRC-11-RECOVERY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-RENTAL.json`: ID `SRC-11-RENTAL`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-REPORT.json`: ID `SRC-11-REPORT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-SCOTLAND.json`: ID `SRC-11-SCOTLAND`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-SECRETS.json`: ID `SRC-11-SECRETS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/11/SRC-11-WEBSITE.json`: ID `SRC-11-WEBSITE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C12

- `content/academy/lessons/CUR-12-L2.json`: ID `CUR-12-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-12-L3.json`: ID `CUR-12-L3`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-12-L4.json`: ID `CUR-12-L4`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-12-L5.json`: ID `CUR-12-L5`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-12-L6.json`: ID `CUR-12-L6`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-12-L1.json`: ID `CUR-12-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-12-A.json`: ID `SIM-12-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-12-B.json`: ID `SIM-12-B`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-12-C.json`: ID `SIM-12-C`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-12-B.json`: ID `MIS-12-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-12-A.json`: ID `MIS-12-A`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/12/SRC-12-CODES.json`: ID `SRC-12-CODES`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/12/SRC-12-CONSENT.json`: ID `SRC-12-CONSENT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/12/SRC-12-PHONE.json`: ID `SRC-12-PHONE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/12/SRC-12-RECOVER.json`: ID `SRC-12-RECOVER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/12/SRC-12-TEXT.json`: ID `SRC-12-TEXT`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C13

- `content/academy/lessons/CUR-13-L3.json`: ID `CUR-13-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-13-L2.json`: ID `CUR-13-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-13-L1.json`: ID `CUR-13-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-13-B.json`: ID `SIM-13-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-13-A.json`: ID `SIM-13-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-13-A.json`: ID `MIS-13-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-13-B.json`: ID `MIS-13-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-ICO.json`: ID `SRC-13-ICO`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-MONEYHELPER.json`: ID `SRC-13-MONEYHELPER`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-NCA.json`: ID `SRC-13-NCA`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-REPORT-FRAUD.json`: ID `SRC-13-REPORT-FRAUD`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-YOUTUBE-AUDIENCE.json`: ID `SRC-13-YOUTUBE-AUDIENCE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-YOUTUBE-COMMENTS.json`: ID `SRC-13-YOUTUBE-COMMENTS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/13/SRC-13-YOUTUBE-IDENTITY.json`: ID `SRC-13-YOUTUBE-IDENTITY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C14

- `content/academy/lessons/CUR-14-L1.json`: ID `CUR-14-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-14-L3.json`: ID `CUR-14-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-14-L2.json`: ID `CUR-14-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-14-A.json`: ID `SIM-14-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-14-B.json`: ID `SIM-14-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-14-B.json`: ID `MIS-14-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-14-A.json`: ID `MIS-14-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-NCSC-UNTRUSTED.json`: ID `SRC-14-NCSC-UNTRUSTED`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-APPS.json`: ID `SRC-14-OPENAI-APPS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-DATA.json`: ID `SRC-14-OPENAI-DATA`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-INSTRUCTIONS.json`: ID `SRC-14-OPENAI-INSTRUCTIONS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-MEMORY.json`: ID `SRC-14-OPENAI-MEMORY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-RETENTION.json`: ID `SRC-14-OPENAI-RETENTION`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-SHARING.json`: ID `SRC-14-OPENAI-SHARING`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/14/SRC-14-OPENAI-TIES.json`: ID `SRC-14-OPENAI-TIES`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C15

- `content/academy/lessons/CUR-15-L1.json`: ID `CUR-15-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-15-L2.json`: ID `CUR-15-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-15-L3.json`: ID `CUR-15-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-15-B.json`: ID `SIM-15-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-15-A.json`: ID `SIM-15-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-15-A.json`: ID `MIS-15-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-15-B.json`: ID `MIS-15-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/15/SRC-15-APPLE-RESTORE.json`: ID `SRC-15-APPLE-RESTORE`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/15/SRC-15-GOOGLE-RECOVERY.json`: ID `SRC-15-GOOGLE-RECOVERY`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/15/SRC-15-GOOGLE-SIGN-IN.json`: ID `SRC-15-GOOGLE-SIGN-IN`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/15/SRC-15-NCSC-ACCESS.json`: ID `SRC-15-NCSC-ACCESS`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/15/SRC-15-NCSC-BACKUP.json`: ID `SRC-15-NCSC-BACKUP`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C16

- `content/academy/lessons/CUR-16-L1.json`: ID `CUR-16-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-16-L2.json`: ID `CUR-16-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-16-L3.json`: ID `CUR-16-L3`, status `held`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-16-A.json`: ID `SIM-16-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-16-B.json`: ID `SIM-16-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-16-B.json`: ID `MIS-16-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-16-A.json`: ID `MIS-16-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/16/src-album-link-access.json`: ID `src-album-link-access`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/16/src-drive-access-modes.json`: ID `src-drive-access-modes`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/16/src-photo-location-visibility.json`: ID `src-photo-location-visibility`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/16/src-refuge-setting-change-context.json`: ID `src-refuge-setting-change-context`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/16/src-refuge-specialist-support.json`: ID `src-refuge-specialist-support`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C17

- `content/academy/lessons/CUR-17-L1.json`: ID `CUR-17-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-17-L3.json`: ID `CUR-17-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-17-L2.json`: ID `CUR-17-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-17-B.json`: ID `SIM-17-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-17-A.json`: ID `SIM-17-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-17-A.json`: ID `MIS-17-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-17-B.json`: ID `MIS-17-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/17/src-apple-billing-subscription-route.json`: ID `src-apple-billing-subscription-route`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/17/src-cma-periodic-price.json`: ID `src-cma-periodic-price`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/17/src-cma-urgency-cues.json`: ID `src-cma-urgency-cues`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/17/src-epic-payment-scope.json`: ID `src-epic-payment-scope`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/17/src-google-play-subscription-route.json`: ID `src-google-play-subscription-route`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C18

- `content/academy/lessons/CUR-18-L2.json`: ID `CUR-18-L2`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-18-L3.json`: ID `CUR-18-L3`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/lessons/CUR-18-L1.json`: ID `CUR-18-L1`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-18-A.json`: ID `SIM-18-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/sims/SIM-18-B.json`: ID `SIM-18-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-18-B.json`: ID `MIS-18-B`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/academy/missions/MIS-18-A.json`: ID `MIS-18-A`, status `draft`, variant `adult`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/18/src-apple-transfer-recovery-order.json`: ID `src-apple-transfer-recovery-order`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/18/src-chrome-guest-history-scope.json`: ID `src-chrome-guest-history-scope`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/18/src-ipad-lock-screen-previews.json`: ID `src-ipad-lock-screen-previews`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/18/src-w3c-step-by-step-instructions.json`: ID `src-w3c-step-by-step-instructions`, status `draft`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

### FIN-C19

- `content/sources/19/SRC-19-DSIT-FACTS.json`: ID `SRC-19-DSIT-FACTS`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/19/SRC-19-DSIT-RESPONSE.json`: ID `SRC-19-DSIT-RESPONSE`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/19/SRC-19-HANSARD-NOV19.json`: ID `SRC-19-HANSARD-NOV19`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/19/SRC-19-OFCOM-NOV16.json`: ID `SRC-19-OFCOM-NOV16`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/sources/19/SRC-19-STATUTORY-POWER.json`: ID `SRC-19-STATUTORY-POWER`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.
- `content/workflows/life-events/uk-under-16-rules-change.json`: ID `uk-under-16-rules-change`, status `held`, variant `source/workflow`; claims/reviews and activity bodies require owning acceptance audit.

## Exact delivery-file ownership

This exhaustive allocation is of the scoped current delivery files; design and future bounded roots are on cards. FIN-00 patch ownership ends only after integration/handover.

- `.github/workflows/ci.yml` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `.github/workflows/cloudflare-build.yml` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `app/account/BrowserPrivacy.tsx` → [ULT-M4](cards/ULT-M4.md)
- `app/account/page.tsx` → [ULT-M4](cards/ULT-M4.md)
- `app/account/receipt/page.tsx` → [ULT-M4](cards/ULT-M4.md)
- `app/api/account/export/route.ts` → [ULT-M1](cards/ULT-M1.md)
- `app/api/account/refund/route.ts` → [ULT-M1](cards/ULT-M1.md)
- `app/api/billing/checkout/route.ts` → [ULT-M2](cards/ULT-M2.md)
- `app/api/billing/local/route.ts` → [ULT-M2](cards/ULT-M2.md)
- `app/api/billing/webhook/route.ts` → [ULT-M2](cards/ULT-M2.md)
- `app/api/check/echo/route.ts` → [FIN-P4](cards/FIN-P4.md)
- `app/library/dashboard.module.css` → [FIN-00](cards/FIN-00.md)
- `app/library/first-phone/pack/page.tsx` → [FIN-00](cards/FIN-00.md)
- `app/library/first-phone/page.tsx` → [FIN-00](cards/FIN-00.md)
- `app/library/page.tsx` → [FIN-00](cards/FIN-00.md)
- `app/library/x/[feature]/page.tsx` → [FIN-SHELL](cards/FIN-SHELL.md)
- `companion/mac-probe/.gitignore` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Package.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/README.md` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Sources/MacProbe/CLI.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Sources/MacProbe/HTTPSControl.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Sources/MacProbe/Probe.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Sources/MacProbe/SystemDNS.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Tests/MacProbeTests/EchoTests.swift` → [FIN-P3](cards/FIN-P3.md)
- `companion/mac-probe/Tests/MacProbeTests/ProbeTests.swift` → [FIN-P3](cards/FIN-P3.md)
- `content/_schema/.gitignore` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/README.md` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/academy.generated.d.mts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/catalogue.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/paths.mjs` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/read-catalogue.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/_schema/server.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `content/academy/lessons/CUR-01-L1.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L1.younger-together.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L2.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L2.teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L3.facilitator.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L3.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L4.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L4.pre-teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L5.easy-reading-adult.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L5.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L6.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-01-L6.younger-together.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/lessons/CUR-02-L1.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-02-L2.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-02-L3.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-02-L4.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-02-L5.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-02-L6.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/lessons/CUR-03-L1.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-03-L2.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-03-L3.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-03-L4.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-03-L5.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-03-L6.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/lessons/CUR-04-L1.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-04-L2.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-04-L3.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-04-L4.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-04-L5.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-04-L6.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/lessons/CUR-05-L1.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-05-L2.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-05-L3.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-05-L4.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-05-L5.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-05-L6.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/lessons/CUR-06-L1.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-06-L2.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-06-L3.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-06-L4.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-06-L5.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-06-L6.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/lessons/CUR-07-L1.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-07-L2.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-07-L3.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-07-L4.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-07-L5.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-07-L6.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/lessons/CUR-08-L1.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-08-L2.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-08-L3.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-08-L4.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-08-L5.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-08-L6.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/lessons/CUR-09-L1.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-09-L2.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-09-L3.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-09-L4.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-09-L5.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-09-L6.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/lessons/CUR-10-L1.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-10-L2.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-10-L3.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-10-L4.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-10-L5.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-10-L6.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/lessons/CUR-11-L1.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-11-L2.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-11-L3.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-11-L4.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-11-L5.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-11-L6.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/lessons/CUR-12-L1.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-12-L2.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-12-L3.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-12-L4.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-12-L5.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-12-L6.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/lessons/CUR-13-L1.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/lessons/CUR-13-L2.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/lessons/CUR-13-L3.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/lessons/CUR-14-L1.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/lessons/CUR-14-L2.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/lessons/CUR-14-L3.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/lessons/CUR-15-L1.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/lessons/CUR-15-L2.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/lessons/CUR-15-L3.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/lessons/CUR-16-L1.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/lessons/CUR-16-L2.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/lessons/CUR-16-L3.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/lessons/CUR-17-L1.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/lessons/CUR-17-L2.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/lessons/CUR-17-L3.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/lessons/CUR-18-L1.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/lessons/CUR-18-L2.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/lessons/CUR-18-L3.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/missions/MIS-01-A.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/missions/MIS-01-B.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/missions/MIS-01-B.pre-teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/missions/MIS-01-B.teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/missions/MIS-02-A.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/missions/MIS-02-B.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/missions/MIS-03-A.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/missions/MIS-03-B.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/missions/MIS-04-A.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/missions/MIS-04-B.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/missions/MIS-05-A.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/missions/MIS-05-B.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/missions/MIS-06-A.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/missions/MIS-06-B.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/missions/MIS-07-A.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/missions/MIS-07-B.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/missions/MIS-08-A.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/missions/MIS-08-B.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/missions/MIS-09-A.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/missions/MIS-09-B.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/missions/MIS-10-A.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/missions/MIS-10-B.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/missions/MIS-11-A.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/missions/MIS-11-B.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/missions/MIS-12-A.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/missions/MIS-12-B.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/missions/MIS-13-A.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/missions/MIS-13-B.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/missions/MIS-14-A.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/missions/MIS-14-B.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/missions/MIS-15-A.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/missions/MIS-15-B.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/missions/MIS-16-A.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/missions/MIS-16-B.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/missions/MIS-17-A.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/missions/MIS-17-B.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/missions/MIS-18-A.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/missions/MIS-18-B.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/missions/adult/MIS-05-A.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/missions/adult/MIS-05-B.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/missions/teen/MIS-05-A.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/missions/teen/MIS-10-B.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/sims/SIM-01-A.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/sims/SIM-01-A.pre-teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/sims/SIM-01-B.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/sims/SIM-01-B.teen.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/sims/SIM-01-C.json` → [FIN-C01](cards/FIN-C01.md)
- `content/academy/sims/SIM-02-A.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/sims/SIM-02-B.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/sims/SIM-02-C.json` → [FIN-C02](cards/FIN-C02.md)
- `content/academy/sims/SIM-03-A.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/sims/SIM-03-B.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/sims/SIM-03-C.json` → [FIN-C03](cards/FIN-C03.md)
- `content/academy/sims/SIM-04-A.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/sims/SIM-04-B.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/sims/SIM-04-C.json` → [FIN-C04](cards/FIN-C04.md)
- `content/academy/sims/SIM-05-A.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/sims/SIM-05-B.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/sims/SIM-05-C.json` → [FIN-C05](cards/FIN-C05.md)
- `content/academy/sims/SIM-06-A.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/sims/SIM-06-B.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/sims/SIM-06-C.json` → [FIN-C06](cards/FIN-C06.md)
- `content/academy/sims/SIM-07-A.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/sims/SIM-07-B.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/sims/SIM-07-C.json` → [FIN-C07](cards/FIN-C07.md)
- `content/academy/sims/SIM-08-A.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/sims/SIM-08-B.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/sims/SIM-08-C.json` → [FIN-C08](cards/FIN-C08.md)
- `content/academy/sims/SIM-09-A.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/sims/SIM-09-B.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/sims/SIM-09-C.json` → [FIN-C09](cards/FIN-C09.md)
- `content/academy/sims/SIM-10-A.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/sims/SIM-10-B.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/sims/SIM-10-C.json` → [FIN-C10](cards/FIN-C10.md)
- `content/academy/sims/SIM-11-A.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/sims/SIM-11-B.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/sims/SIM-11-C.json` → [FIN-C11](cards/FIN-C11.md)
- `content/academy/sims/SIM-12-A.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/sims/SIM-12-B.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/sims/SIM-12-C.json` → [FIN-C12](cards/FIN-C12.md)
- `content/academy/sims/SIM-13-A.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/sims/SIM-13-B.json` → [FIN-C13](cards/FIN-C13.md)
- `content/academy/sims/SIM-14-A.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/sims/SIM-14-B.json` → [FIN-C14](cards/FIN-C14.md)
- `content/academy/sims/SIM-15-A.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/sims/SIM-15-B.json` → [FIN-C15](cards/FIN-C15.md)
- `content/academy/sims/SIM-16-A.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/sims/SIM-16-B.json` → [FIN-C16](cards/FIN-C16.md)
- `content/academy/sims/SIM-17-A.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/sims/SIM-17-B.json` → [FIN-C17](cards/FIN-C17.md)
- `content/academy/sims/SIM-18-A.json` → [FIN-C18](cards/FIN-C18.md)
- `content/academy/sims/SIM-18-B.json` → [FIN-C18](cards/FIN-C18.md)
- `content/advice/scam/pack.json` → [FIN-SC1](cards/FIN-SC1.md)
- `content/rules/scam/pack.json` → [FIN-SC1](cards/FIN-SC1.md)
- `content/sources/01/SRC-01-CHILDLINE-ABOUT.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-CHILDLINE-ASK.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-CHILDLINE-CONTACT.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-CHILDLINE-FRIEND.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-DFE.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-NCSC.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-NSPCC-CONTROLS.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/01/SRC-01-NSPCC-TALK.json` → [FIN-C01](cards/FIN-C01.md)
- `content/sources/02/SRC-02-DFE.json` → [FIN-C02](cards/FIN-C02.md)
- `content/sources/02/SRC-02-JCQ.json` → [FIN-C02](cards/FIN-C02.md)
- `content/sources/02/SRC-02-NIST.json` → [FIN-C02](cards/FIN-C02.md)
- `content/sources/03/SRC-03-C2PA-EXPLAINER.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/03/SRC-03-C2PA.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/03/SRC-03-NIST.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/03/SRC-03-POLICE-SCOTLAND.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/03/SRC-03-THINK-FRAUD.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/03/SRC-03-UNESCO.json` → [FIN-C03](cards/FIN-C03.md)
- `content/sources/04/SRC-04-ACCOUNT.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-AFTER.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-BILLING.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-CODE.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-FRAUD.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-GMAIL.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-INVALID.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-PRESSURE.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-QR-PREVIEW.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-QR.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-RECOVERY.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-REPORT.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-SCOTLAND.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-SELLERS.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-SMISHING.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-SUPPORT.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-TERMS.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/04/SRC-04-URI.json` → [FIN-C04](cards/FIN-C04.md)
- `content/sources/05/SRC-05-CHILDLINE-SUPPORT.json` → [FIN-C05](cards/FIN-C05.md)
- `content/sources/05/SRC-05-NSPCC-LISTENING.json` → [FIN-C05](cards/FIN-C05.md)
- `content/sources/05/SRC-05-STOP-THINK-FRAUD.json` → [FIN-C05](cards/FIN-C05.md)
- `content/sources/05/SRC-05-UKCIS-RELATIONSHIPS.json` → [FIN-C05](cards/FIN-C05.md)
- `content/sources/06/src-06-childline.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-discord-contact.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-discord-report.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-epic-controls.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-epic-renewal.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-epic-security.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/06/src-06-youtube-options.json` → [FIN-C06](cards/FIN-C06.md)
- `content/sources/07/SRC-07-APPLE-ACCOUNT-ACTIVITY.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-APPLE-BACKUP.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-APPLE-RECOVERY.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-APPLE-REQUEST.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-APPLE-UPDATE.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-CLOUDFLARE-MAC.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-CLOUDFLARE-PRESET.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-CLOUDFLARE-PRIVACY.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-MOZILLA-DOH.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-NCSC-2SV.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-NCSC-EMAIL.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-NCSC-MANAGER.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/07/SRC-07-NCSC-PASSKEY.json` → [FIN-C07](cards/FIN-C07.md)
- `content/sources/08/src-08-apple-permission.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-ask-first.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-ico-sharing.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-photos-location.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-photos-sharing.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-photos-stop.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/08/src-08-youtube-impersonation.json` → [FIN-C08](cards/FIN-C08.md)
- `content/sources/09/src-09-ads.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/09/src-09-design.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/09/src-09-family-media.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/09/src-09-iphone-focus.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/09/src-09-kids-autoplay.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/09/src-09-recommendations.json` → [FIN-C09](cards/FIN-C09.md)
- `content/sources/10/SRC-10-CHILDLINE-BULLYING.json` → [FIN-C10](cards/FIN-C10.md)
- `content/sources/10/SRC-10-DFE-SCHOOL-BOUNDARY.json` → [FIN-C10](cards/FIN-C10.md)
- `content/sources/10/SRC-10-DFE-TEACHING.json` → [FIN-C10](cards/FIN-C10.md)
- `content/sources/10/SRC-10-NSPCC-LISTENING.json` → [FIN-C10](cards/FIN-C10.md)
- `content/sources/10/SRC-10-UKCIS-BULLYING.json` → [FIN-C10](cards/FIN-C10.md)
- `content/sources/11/SRC-11-ADVERT.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-BANK.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-CHECKER.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-FCA.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-IDENTITY.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-INVOICE.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-JOBS.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-LOSS.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-NOTES.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-RECOVERY.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-RENTAL.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-REPORT.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-SCOTLAND.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-SECRETS.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/11/SRC-11-WEBSITE.json` → [FIN-C11](cards/FIN-C11.md)
- `content/sources/12/SRC-12-CODES.json` → [FIN-C12](cards/FIN-C12.md)
- `content/sources/12/SRC-12-CONSENT.json` → [FIN-C12](cards/FIN-C12.md)
- `content/sources/12/SRC-12-PHONE.json` → [FIN-C12](cards/FIN-C12.md)
- `content/sources/12/SRC-12-RECOVER.json` → [FIN-C12](cards/FIN-C12.md)
- `content/sources/12/SRC-12-TEXT.json` → [FIN-C12](cards/FIN-C12.md)
- `content/sources/13/SRC-13-ICO.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-MONEYHELPER.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-NCA.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-REPORT-FRAUD.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-YOUTUBE-AUDIENCE.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-YOUTUBE-COMMENTS.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/13/SRC-13-YOUTUBE-IDENTITY.json` → [FIN-C13](cards/FIN-C13.md)
- `content/sources/14/SRC-14-NCSC-UNTRUSTED.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-APPS.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-DATA.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-INSTRUCTIONS.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-MEMORY.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-RETENTION.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-SHARING.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/14/SRC-14-OPENAI-TIES.json` → [FIN-C14](cards/FIN-C14.md)
- `content/sources/15/SRC-15-APPLE-RESTORE.json` → [FIN-C15](cards/FIN-C15.md)
- `content/sources/15/SRC-15-GOOGLE-RECOVERY.json` → [FIN-C15](cards/FIN-C15.md)
- `content/sources/15/SRC-15-GOOGLE-SIGN-IN.json` → [FIN-C15](cards/FIN-C15.md)
- `content/sources/15/SRC-15-NCSC-ACCESS.json` → [FIN-C15](cards/FIN-C15.md)
- `content/sources/15/SRC-15-NCSC-BACKUP.json` → [FIN-C15](cards/FIN-C15.md)
- `content/sources/16/src-album-link-access.json` → [FIN-C16](cards/FIN-C16.md)
- `content/sources/16/src-drive-access-modes.json` → [FIN-C16](cards/FIN-C16.md)
- `content/sources/16/src-photo-location-visibility.json` → [FIN-C16](cards/FIN-C16.md)
- `content/sources/16/src-refuge-setting-change-context.json` → [FIN-C16](cards/FIN-C16.md)
- `content/sources/16/src-refuge-specialist-support.json` → [FIN-C16](cards/FIN-C16.md)
- `content/sources/17/src-apple-billing-subscription-route.json` → [FIN-C17](cards/FIN-C17.md)
- `content/sources/17/src-cma-periodic-price.json` → [FIN-C17](cards/FIN-C17.md)
- `content/sources/17/src-cma-urgency-cues.json` → [FIN-C17](cards/FIN-C17.md)
- `content/sources/17/src-epic-payment-scope.json` → [FIN-C17](cards/FIN-C17.md)
- `content/sources/17/src-google-play-subscription-route.json` → [FIN-C17](cards/FIN-C17.md)
- `content/sources/18/src-apple-transfer-recovery-order.json` → [FIN-C18](cards/FIN-C18.md)
- `content/sources/18/src-chrome-guest-history-scope.json` → [FIN-C18](cards/FIN-C18.md)
- `content/sources/18/src-ipad-lock-screen-previews.json` → [FIN-C18](cards/FIN-C18.md)
- `content/sources/18/src-w3c-step-by-step-instructions.json` → [FIN-C18](cards/FIN-C18.md)
- `content/sources/19/SRC-19-DSIT-FACTS.json` → [FIN-C19](cards/FIN-C19.md)
- `content/sources/19/SRC-19-DSIT-RESPONSE.json` → [FIN-C19](cards/FIN-C19.md)
- `content/sources/19/SRC-19-HANSARD-NOV19.json` → [FIN-C19](cards/FIN-C19.md)
- `content/sources/19/SRC-19-OFCOM-NOV16.json` → [FIN-C19](cards/FIN-C19.md)
- `content/sources/19/SRC-19-STATUTORY-POWER.json` → [FIN-C19](cards/FIN-C19.md)
- `content/sources/account-guidance/google-connections.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/google-passkeys.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/google-password-manager.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/google-recovery-options.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/google-sessions.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/google-two-step.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/account-guidance/ncsc-breach.json` → [FIN-H4](cards/FIN-H4.md)
- `content/sources/compatibility-planner/t12-chromeos-extended-updates.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/compatibility-planner/t12-chromeos-update-policy.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/compatibility-planner/t12-chromeos-update-schedule.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/compatibility-planner/t12-cloudflare-resolver.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/compatibility-planner/t12-cloudflare-router.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/compatibility-planner/t12-google-family-link.json` → [FIN-T12](cards/FIN-T12.md)
- `content/sources/contact-move/h13-google-recovery-phone.json` → [FIN-H13](cards/FIN-H13.md)
- `content/sources/evidence-workspace/t7-c2pa-explainer.json` → [FIN-T7](cards/FIN-T7.md)
- `content/sources/evidence-workspace/t7-google-image-search.json` → [FIN-T7](cards/FIN-T7.md)
- `content/sources/household-creative-ai/h16-chat-files.json` → [FIN-H16](cards/FIN-H16.md)
- `content/sources/household-creative-ai/h16-chat-history.json` → [FIN-H16](cards/FIN-H16.md)
- `content/sources/household-creative-ai/h16-chat-instructions.json` → [FIN-H16](cards/FIN-H16.md)
- `content/sources/household-creative-ai/h16-chat-links.json` → [FIN-H16](cards/FIN-H16.md)
- `content/sources/household-creative-ai/h16-chat-memory.json` → [FIN-H16](cards/FIN-H16.md)
- `content/sources/household-creative-ai/h16-unicef-companions.json` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `content/sources/household-creative-ai/h17-asa-disclosure.json` → [FIN-H17](cards/FIN-H17.md)
- `content/sources/household-creative-ai/h17-impersonation.json` → [FIN-H17](cards/FIN-H17.md)
- `content/sources/household-creative-ai/h17-money-muling.json` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `content/sources/household-creative-ai/h17-payment-change.json` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `content/sources/household-creative-ai/h17-recruitment.json` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `content/sources/household-independence/h11-esafety-agreements.json` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `content/sources/household-independence/h11-nspcc-conversations.json` → [FIN-H11](cards/FIN-H11.md)
- `content/sources/household-independence/h11-nspcc-phones.json` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `content/sources/household-skills-actions/household-agent-permissions-ncsc.json` → [FIN-T10](cards/FIN-T10.md)
- `content/sources/household-skills-actions/household-prompt-privacy-ncsc.json` → [FIN-T6](cards/FIN-T6.md)
- `content/sources/household-skills-actions/household-purchase-approvals-google-play.json` → [FIN-T14](cards/FIN-T14.md)
- `content/sources/household-skills-actions/household-sharing-google-drive.json` → [FIN-T9](cards/FIN-T9.md)
- `content/sources/request-workflows/h3-companies-house.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-fca-firm-checker.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-ncsc-shopping.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-report-fraud-recruitment.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-report-fraud-rental.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-report-fraud-romance.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-take-five-impersonation.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-take-five-invoice.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-take-five-purchase.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/request-workflows/h3-trading-standards-price.json` → [FIN-H3](cards/FIN-H3.md)
- `content/sources/situation-help/android-find-hub.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/apple-account-security.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/apple-find-my.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/fca-recovery-scam.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/google-account-recovery.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/google-account-security.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/govuk-bank-fraud.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/govuk-suspicious-messages.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/police-scotland.json` → [FIN-H5](cards/FIN-H5.md)
- `content/sources/situation-help/uk-report-fraud.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/account-guidance/authentication-setup.json` → [FIN-H4](cards/FIN-H4.md)
- `content/workflows/account-guidance/breach-to-repair.json` → [FIN-H4](cards/FIN-H4.md)
- `content/workflows/account-guidance/permission-review.json` → [FIN-H4](cards/FIN-H4.md)
- `content/workflows/account-guidance/recovery-readiness.json` → [FIN-H4](cards/FIN-H4.md)
- `content/workflows/life-events/uk-under-16-rules-change.json` → [FIN-C19](cards/FIN-C19.md)
- `content/workflows/request-workflows/call.json` → [FIN-H3](cards/FIN-H3.md)
- `content/workflows/request-workflows/impersonation.json` → [FIN-H3](cards/FIN-H3.md)
- `content/workflows/request-workflows/offer.json` → [FIN-H3](cards/FIN-H3.md)
- `content/workflows/request-workflows/payment-request.json` → [FIN-H3](cards/FIN-H3.md)
- `content/workflows/request-workflows/seller.json` → [FIN-H3](cards/FIN-H3.md)
- `content/workflows/situation-help/fraud-response.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/harmful-contact.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/help-by-situation.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/lost-device-response.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/recovery-follow-up.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/recovery-tasks.json` → [FIN-H5](cards/FIN-H5.md)
- `content/workflows/situation-help/takeover-response.json` → [FIN-H5](cards/FIN-H5.md)
- `contracts/access-grant.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/capability.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/check-request.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/evidence-receipt.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/household-state.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/learning-content.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/learning-result.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/lesson.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/mission.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/primitives.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/probe-result.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/release-evidence.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/scam-analysis.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/simulation.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/source.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/task.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `contracts/workflow.ts` → [FIN-CONTRACT](cards/FIN-CONTRACT.md)
- `docs/launch/LOCAL_RUN.md` → [ULT-M1](cards/ULT-M1.md)
- `evaluation/scam/dev/cases.json` → [FIN-SC1](cards/FIN-SC1.md)
- `features/_kit/result.module.css` → [FIN-H10](cards/FIN-H10.md)
- `features/_kit/result.tsx` → [FIN-H10](cards/FIN-H10.md)
- `features/_shell/.gitignore` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/README.md` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/catalogue.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/generate-index.mjs` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/generated-index.d.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/generated-state.d.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/_shell/index.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/academy-missions/manifest.ts` → [FIN-L3](cards/FIN-L3.md)
- `features/academy-missions/state.ts` → [FIN-L3](cards/FIN-L3.md)
- `features/academy-missions/ui/index.tsx` → [FIN-L3](cards/FIN-L3.md)
- `features/academy-roles/manifest.ts` → [FIN-L4](cards/FIN-L4.md)
- `features/academy-roles/ui/index.tsx` → [FIN-L4](cards/FIN-L4.md)
- `features/academy/lesson/fixture.ts` → [FIN-L1](cards/FIN-L1.md)
- `features/academy/lesson/player.tsx` → [FIN-L1](cards/FIN-L1.md)
- `features/academy/lesson/records.ts` → [FIN-L1](cards/FIN-L1.md)
- `features/academy/mission/link.ts` → [FIN-L3](cards/FIN-L3.md)
- `features/academy/mission/preview.ts` → [FIN-L3](cards/FIN-L3.md)
- `features/academy/mission/revisit.ts` → [FIN-L3](cards/FIN-L3.md)
- `features/academy/mission/view.tsx` → [FIN-L3](cards/FIN-L3.md)
- `features/academy/roles/session.ts` → [FIN-L4](cards/FIN-L4.md)
- `features/academy/roles/view.tsx` → [FIN-L4](cards/FIN-L4.md)
- `features/academy/sim/logic/README.md` → [FIN-L2](cards/FIN-L2.md)
- `features/academy/sim/logic/graph.mjs` → [FIN-L2](cards/FIN-L2.md)
- `features/academy/sim/logic/player.ts` → [FIN-L2](cards/FIN-L2.md)
- `features/academy/sim/ui/fixture.ts` → [FIN-L2](cards/FIN-L2.md)
- `features/academy/sim/ui/player.tsx` → [FIN-L2](cards/FIN-L2.md)
- `features/academy/sim/ui/records.ts` → [FIN-L2](cards/FIN-L2.md)
- `features/accessible-lesson-formats/formats.ts` → [FIN-H10-FORMATS](cards/FIN-H10-FORMATS.md)
- `features/accessible-lesson-formats/manifest.ts` → [FIN-H10-FORMATS](cards/FIN-H10-FORMATS.md)
- `features/accessible-lesson-formats/ui/index.tsx` → [FIN-H10-FORMATS](cards/FIN-H10-FORMATS.md)
- `features/account-guidance/manifest.ts` → [FIN-H4](cards/FIN-H4.md)
- `features/account-guidance/preview.ts` → [FIN-H4](cards/FIN-H4.md)
- `features/account-guidance/state.ts` → [FIN-H4](cards/FIN-H4.md)
- `features/account-guidance/ui/account-guidance-with-slices.tsx` → [FIN-H4](cards/FIN-H4.md)
- `features/account-guidance/ui/account-guidance.tsx` → [FIN-H4](cards/FIN-H4.md)
- `features/account-guidance/ui/index.tsx` → [FIN-H4](cards/FIN-H4.md)
- `features/advice-corrections/manifest.ts` → [FIN-H9-CORRECTIONS](cards/FIN-H9-CORRECTIONS.md)
- `features/advice-corrections/ui/index.tsx` → [FIN-H9-CORRECTIONS](cards/FIN-H9-CORRECTIONS.md)
- `features/ai-at-home/exercises.ts` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/guidance.ts` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/manifest.ts` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/ui/choices.tsx` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/ui/index.tsx` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/ui/layout.module.css` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-at-home/ui/practice.tsx` → [FIN-H7](cards/FIN-H7.md)
- `features/ai-companion-boundaries/fixtures/held/lab-14/pre-teen.json` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-companion-boundaries/fixtures/held/lab-14/teen.json` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-companion-boundaries/fixtures/held/lab-14/younger-together.json` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-companion-boundaries/manifest.ts` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-companion-boundaries/practice.ts` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-companion-boundaries/ui/index.tsx` → [FIN-H16-COMPANION](cards/FIN-H16-COMPANION.md)
- `features/ai-memory-planner/manifest.ts` → [FIN-H16](cards/FIN-H16.md)
- `features/ai-memory-planner/plan.ts` → [FIN-H16](cards/FIN-H16.md)
- `features/ai-memory-planner/ui/index.tsx` → [FIN-H16](cards/FIN-H16.md)
- `features/ai-permission-lab/logic/lab.ts` → [FIN-T10](cards/FIN-T10.md)
- `features/ai-permission-lab/manifest.ts` → [FIN-T10](cards/FIN-T10.md)
- `features/ai-permission-lab/ui/index.tsx` → [FIN-T10](cards/FIN-T10.md)
- `features/ask-trusted-person/manifest.ts` → [FIN-H11-EXPORT](cards/FIN-H11-EXPORT.md)
- `features/ask-trusted-person/ui/index.tsx` → [FIN-H11-EXPORT](cards/FIN-H11-EXPORT.md)
- `features/backup-restore-drill/logic.ts` → [FIN-T4](cards/FIN-T4.md)
- `features/backup-restore-drill/manifest.ts` → [FIN-T4](cards/FIN-T4.md)
- `features/backup-restore-drill/ui/index.tsx` → [FIN-T4](cards/FIN-T4.md)
- `features/calendar-reminders/download.ts` → [FIN-T16](cards/FIN-T16.md)
- `features/calendar-reminders/logic.ts` → [FIN-T16](cards/FIN-T16.md)
- `features/calendar-reminders/manifest.ts` → [FIN-T16](cards/FIN-T16.md)
- `features/calendar-reminders/ui/index.tsx` → [FIN-T16](cards/FIN-T16.md)
- `features/combined-clues/manifest.ts` → [FIN-T8-CLUES](cards/FIN-T8-CLUES.md)
- `features/combined-clues/rehearsal.ts` → [FIN-T8-CLUES](cards/FIN-T8-CLUES.md)
- `features/combined-clues/ui/index.tsx` → [FIN-T8-CLUES](cards/FIN-T8-CLUES.md)
- `features/compatibility-planner/logic.ts` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/manifest.ts` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/models.ts` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/preview-sources.ts` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/state.ts` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/ui/index.tsx` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/ui/planner.module.css` → [FIN-T12](cards/FIN-T12.md)
- `features/compatibility-planner/ui/planner.tsx` → [FIN-T12](cards/FIN-T12.md)
- `features/contact-move/dependencies.ts` → [FIN-H13](cards/FIN-H13.md)
- `features/contact-move/manifest.ts` → [FIN-H13](cards/FIN-H13.md)
- `features/contact-move/plan.ts` → [FIN-H13](cards/FIN-H13.md)
- `features/contact-move/state.ts` → [FIN-H13](cards/FIN-H13.md)
- `features/contact-move/ui/index.tsx` → [FIN-H13](cards/FIN-H13.md)
- `features/contact-move/ui/planner.tsx` → [FIN-H13](cards/FIN-H13.md)
- `features/continuity-pack/manifest.ts` → [FIN-H13-CONTINUITY](cards/FIN-H13-CONTINUITY.md)
- `features/continuity-pack/pack.ts` → [FIN-H13-CONTINUITY](cards/FIN-H13-CONTINUITY.md)
- `features/continuity-pack/ui/index.tsx` → [FIN-H13-CONTINUITY](cards/FIN-H13-CONTINUITY.md)
- `features/creator-studio/manifest.ts` → [FIN-H17](cards/FIN-H17.md)
- `features/creator-studio/project.ts` → [FIN-H17](cards/FIN-H17.md)
- `features/creator-studio/ui/index.tsx` → [FIN-H17](cards/FIN-H17.md)
- `features/device-handover/guidance.ts` → [FIN-H14](cards/FIN-H14.md)
- `features/device-handover/manifest.ts` → [FIN-H14](cards/FIN-H14.md)
- `features/device-handover/model.ts` → [FIN-H14](cards/FIN-H14.md)
- `features/device-handover/state.ts` → [FIN-H14](cards/FIN-H14.md)
- `features/device-handover/ui/index.tsx` → [FIN-H14](cards/FIN-H14.md)
- `features/device-handover/ui/studio.tsx` → [FIN-H14](cards/FIN-H14.md)
- `features/dns-check/adapter/cloudflare-families.ts` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/acceptance.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/blocked.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/browser-failure.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/conflicting-ipv6.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/direct-resolver-query.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/dual-stack.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/echo-unavailable.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/network-changed.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/nxdomain.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/offline.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/ordinary.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/pre-change-cache.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/replayed-bridge-command.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/retest.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/servfail.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/timeout.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/unexpected.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/unknown-cache.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/fixtures/unsupported-os.json` → [FIN-P1](cards/FIN-P1.md)
- `features/dns-check/logic/classify.ts` → [FIN-P2](cards/FIN-P2.md)
- `features/dns-check/manifest.ts` → [FIN-P5](cards/FIN-P5.md)
- `features/dns-check/ui/check.module.css` → [FIN-P5](cards/FIN-P5.md)
- `features/dns-check/ui/index.tsx` → [FIN-P5](cards/FIN-P5.md)
- `features/dns-check/ui/result.ts` → [FIN-P5](cards/FIN-P5.md)
- `features/event-review/manifest.ts` → [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md)
- `features/event-review/ui/index.tsx` → [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md)
- `features/evidence-workspace/C2PA-LICENSE.txt` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/credentials.ts` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/manifest.ts` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/practice.ts` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/ui/credential-reader.tsx` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/ui/index.tsx` → [FIN-T7](cards/FIN-T7.md)
- `features/evidence-workspace/ui/workspace.module.css` → [FIN-T7](cards/FIN-T7.md)
- `features/first-earnings-lab/manifest.ts` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `features/first-earnings-lab/opportunities.ts` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `features/first-earnings-lab/ui/index.tsx` → [FIN-H17-EARNINGS](cards/FIN-H17-EARNINGS.md)
- `features/first-session/action-card.ts` → [FIN-H18](cards/FIN-H18.md)
- `features/first-session/manifest.ts` → [FIN-H18](cards/FIN-H18.md)
- `features/first-session/ui/index.tsx` → [FIN-H18](cards/FIN-H18.md)
- `features/help-handshake/manifest.ts` → [FIN-H11-HANDSHAKE](cards/FIN-H11-HANDSHAKE.md)
- `features/help-handshake/ui/index.tsx` → [FIN-H11-HANDSHAKE](cards/FIN-H11-HANDSHAKE.md)
- `features/help-without-taking-over/manifest.ts` → [FIN-H11-GUIDANCE](cards/FIN-H11-GUIDANCE.md)
- `features/help-without-taking-over/ui/index.tsx` → [FIN-H11-GUIDANCE](cards/FIN-H11-GUIDANCE.md)
- `features/household-briefing/manifest.ts` → [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md)
- `features/household-briefing/ui/index.tsx` → [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md)
- `features/household-changes/changes.ts` → [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md)
- `features/household-changes/editorial.ts` → [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md)
- `features/household-changes/manifest.ts` → [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md)
- `features/household-changes/review.ts` → [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md)
- `features/household-changes/ui/index.tsx` → [FIN-H9-ROUTING](cards/FIN-H9-ROUTING.md)
- `features/household-changes/ui/panel.tsx` → [FIN-H9-BRIEFING](cards/FIN-H9-BRIEFING.md)
- `features/household-coordination/manifest.ts` → [FIN-H2](cards/FIN-H2.md)
- `features/household-coordination/state.ts` → [FIN-H2](cards/FIN-H2.md)
- `features/household-coordination/ui/coordination.module.css` → [FIN-H2](cards/FIN-H2.md)
- `features/household-coordination/ui/coordination.tsx` → [FIN-H2](cards/FIN-H2.md)
- `features/household-coordination/ui/index.tsx` → [FIN-H2](cards/FIN-H2.md)
- `features/household-data/manifest.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/household-data/ui/household-with-slices.tsx` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/household-data/ui/index.tsx` → [FIN-SHELL](cards/FIN-SHELL.md)
- `features/household-home/journeys.ts` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/manifest.ts` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/programme.ts` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/state.ts` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/ui/home-view.tsx` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/ui/home.tsx` → [FIN-H1](cards/FIN-H1.md)
- `features/household-home/ui/index.tsx` → [FIN-H1](cards/FIN-H1.md)
- `features/household-maintenance/manifest.ts` → [FIN-H15](cards/FIN-H15.md)
- `features/household-maintenance/session.ts` → [FIN-H15](cards/FIN-H15.md)
- `features/household-maintenance/state.ts` → [FIN-H15](cards/FIN-H15.md)
- `features/household-maintenance/ui/index.tsx` → [FIN-H15](cards/FIN-H15.md)
- `features/household-maintenance/ui/maintenance.tsx` → [FIN-H15](cards/FIN-H15.md)
- `features/independence-ladder/manifest.ts` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/independence-ladder/ui/index.tsx` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/lesson-player/manifest.ts` → [FIN-L1](cards/FIN-L1.md)
- `features/lesson-player/ui/index.tsx` → [FIN-L1](cards/FIN-L1.md)
- `features/library-search/index-source.ts` → [FIN-T15](cards/FIN-T15.md)
- `features/library-search/manifest.ts` → [FIN-T15](cards/FIN-T15.md)
- `features/library-search/search.ts` → [FIN-T15](cards/FIN-T15.md)
- `features/library-search/ui/index.tsx` → [FIN-T15](cards/FIN-T15.md)
- `features/library-search/ui/search.tsx` → [FIN-T15](cards/FIN-T15.md)
- `features/link-and-qr/QR-LICENSE-MIT.txt` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/fixtures/fictional-action.png` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/fixtures/fictional-address.png` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/fixtures/fictional-text.png` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/fixtures/fictional-wifi.png` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/logic/address.ts` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/logic/qr-image.ts` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/logic/qr-payload.ts` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/manifest.ts` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/ui/index.tsx` → [FIN-T2](cards/FIN-T2.md)
- `features/link-and-qr/ui/preview.module.css` → [FIN-T2](cards/FIN-T2.md)
- `features/low-data-resume/manifest.ts` → [FIN-H10](cards/FIN-H10.md)
- `features/low-data-resume/ui/index.tsx` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/manifest.ts` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/state.ts` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/task.ts` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/ui/index.tsx` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/ui/task.module.css` → [FIN-H10](cards/FIN-H10.md)
- `features/my-way/ui/task.tsx` → [FIN-H10](cards/FIN-H10.md)
- `features/offline-household-pack/manifest.ts` → [FIN-H10-PACK](cards/FIN-H10-PACK.md)
- `features/offline-household-pack/pack.ts` → [FIN-H10-PACK](cards/FIN-H10-PACK.md)
- `features/offline-household-pack/public-items.ts` → [FIN-H10-PACK](cards/FIN-H10-PACK.md)
- `features/offline-household-pack/ui/index.tsx` → [FIN-H10-PACK](cards/FIN-H10-PACK.md)
- `features/offline-household-pack/ui/pack-builder.tsx` → [FIN-H10-PACK](cards/FIN-H10-PACK.md)
- `features/photo-cleaner/logic/image-file.ts` → [FIN-T1](cards/FIN-T1.md)
- `features/photo-cleaner/logic/raster.ts` → [FIN-T1](cards/FIN-T1.md)
- `features/photo-cleaner/manifest.ts` → [FIN-T1](cards/FIN-T1.md)
- `features/photo-cleaner/ui/index.tsx` → [FIN-T1](cards/FIN-T1.md)
- `features/photo-cleaner/ui/photo-editor.tsx` → [FIN-T1](cards/FIN-T1.md)
- `features/photo-cleaner/ui/photo.module.css` → [FIN-T1](cards/FIN-T1.md)
- `features/platform-guides/guidance.ts` → [FIN-H6](cards/FIN-H6.md)
- `features/platform-guides/manifest.ts` → [FIN-H6](cards/FIN-H6.md)
- `features/platform-guides/ui/choices.tsx` → [FIN-H6](cards/FIN-H6.md)
- `features/platform-guides/ui/index.tsx` → [FIN-H6](cards/FIN-H6.md)
- `features/platform-guides/ui/layout.module.css` → [FIN-H6](cards/FIN-H6.md)
- `features/portable-household-pack/logic.ts` → [FIN-T13](cards/FIN-T13.md)
- `features/portable-household-pack/manifest.ts` → [FIN-T13](cards/FIN-T13.md)
- `features/portable-household-pack/state.ts` → [FIN-T13](cards/FIN-T13.md)
- `features/portable-household-pack/ui/index.tsx` → [FIN-T13](cards/FIN-T13.md)
- `features/portable-household-pack/ui/pack-view.tsx` → [FIN-T13](cards/FIN-T13.md)
- `features/practice-before-freedom/manifest.ts` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/practice-before-freedom/ui/index.tsx` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/practice-before-freedom/ui/trial-options.ts` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/practice-before-freedom/ui/trial.tsx` → [FIN-H11-TRIAL](cards/FIN-H11-TRIAL.md)
- `features/privacy-export/compiler.ts` → [FIN-T8](cards/FIN-T8.md)
- `features/privacy-export/manifest.ts` → [FIN-T8](cards/FIN-T8.md)
- `features/privacy-export/ui/index.tsx` → [FIN-T8](cards/FIN-T8.md)
- `features/privacy-export/ui/photo-review.tsx` → [FIN-T8](cards/FIN-T8.md)
- `features/privacy-review/guidance.ts` → [FIN-H8](cards/FIN-H8.md)
- `features/privacy-review/manifest.ts` → [FIN-H8](cards/FIN-H8.md)
- `features/privacy-review/plan.ts` → [FIN-H8](cards/FIN-H8.md)
- `features/privacy-review/ui/index.tsx` → [FIN-H8](cards/FIN-H8.md)
- `features/privacy-review/ui/privacy.module.css` → [FIN-H8](cards/FIN-H8.md)
- `features/prompt-privacy/logic/check.ts` → [FIN-T6](cards/FIN-T6.md)
- `features/prompt-privacy/manifest.ts` → [FIN-T6](cards/FIN-T6.md)
- `features/prompt-privacy/ui/index.tsx` → [FIN-T6](cards/FIN-T6.md)
- `features/provider-health/manifest.ts` → [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md)
- `features/provider-health/ui/index.tsx` → [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md)
- `features/real-cost-lab/logic/cost.ts` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/manifest.ts` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/sources.ts` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/state.ts` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/ui/commitment-form.tsx` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/ui/exit-checklist.tsx` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/ui/index.tsx` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/ui/lab.module.css` → [FIN-T5](cards/FIN-T5.md)
- `features/real-cost-lab/ui/pretend-shop.tsx` → [FIN-T5](cards/FIN-T5.md)
- `features/recovery-map/logic/example.ts` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/logic/simulate.ts` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/manifest.ts` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/state.ts` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/ui/editors.tsx` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/ui/index.tsx` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/ui/results.tsx` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/ui/screen.module.css` → [FIN-T3](cards/FIN-T3.md)
- `features/recovery-map/ui/screen.tsx` → [FIN-T3](cards/FIN-T3.md)
- `features/request-check/isolated/build.mjs` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/isolated/entry.tsx` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/isolated/index.html` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/isolated/publication.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/isolated/serve.mjs` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/isolated/vite-env.d.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/logic/analyse.ts` → [FIN-SC2](cards/FIN-SC2.md)
- `features/request-check/logic/bundle.ts` → [FIN-SC2](cards/FIN-SC2.md)
- `features/request-check/logic/matching.ts` → [FIN-SC2](cards/FIN-SC2.md)
- `features/request-check/logic/text-span.ts` → [FIN-SC2](cards/FIN-SC2.md)
- `features/request-check/manifest.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/RequestCheck.tsx` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/RequestResult.tsx` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/analysis.worker.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/present-result.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/release.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/request-check.module.css` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/selection.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-check/ui/use-analysis.ts` → [FIN-SC3](cards/FIN-SC3.md)
- `features/request-workflows/manifest.ts` → [FIN-H3](cards/FIN-H3.md)
- `features/request-workflows/preview.ts` → [FIN-H3](cards/FIN-H3.md)
- `features/request-workflows/runner.ts` → [FIN-H3](cards/FIN-H3.md)
- `features/request-workflows/ui/index.tsx` → [FIN-H3](cards/FIN-H3.md)
- `features/request-workflows/ui/workflows.module.css` → [FIN-H3](cards/FIN-H3.md)
- `features/settings-practice/logic/practice.ts` → [FIN-T14](cards/FIN-T14.md)
- `features/settings-practice/manifest.ts` → [FIN-T14](cards/FIN-T14.md)
- `features/settings-practice/ui/index.tsx` → [FIN-T14](cards/FIN-T14.md)
- `features/setup-coverage/manifest.ts` → [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md)
- `features/setup-coverage/ui/index.tsx` → [FIN-H9-COVERAGE](cards/FIN-H9-COVERAGE.md)
- `features/shared-device-hand-back/manifest.ts` → [FIN-T11](cards/FIN-T11.md)
- `features/shared-device-hand-back/rehearsal.ts` → [FIN-T11](cards/FIN-T11.md)
- `features/shared-device-hand-back/ui/index.tsx` → [FIN-T11](cards/FIN-T11.md)
- `features/simple-adult-view/manifest.ts` → [FIN-H10](cards/FIN-H10.md)
- `features/simple-adult-view/ui/index.tsx` → [FIN-H10](cards/FIN-H10.md)
- `features/simulation-player/manifest.ts` → [FIN-L2](cards/FIN-L2.md)
- `features/simulation-player/ui/index.tsx` → [FIN-L2](cards/FIN-L2.md)
- `features/situation-help/manifest.ts` → [FIN-H5](cards/FIN-H5.md)
- `features/situation-help/routes.ts` → [FIN-H5](cards/FIN-H5.md)
- `features/situation-help/tasks.ts` → [FIN-H5](cards/FIN-H5.md)
- `features/situation-help/ui/index.tsx` → [FIN-H5](cards/FIN-H5.md)
- `features/supportive-conversation/manifest.ts` → [FIN-H11](cards/FIN-H11.md)
- `features/supportive-conversation/ui/conversation-builder.tsx` → [FIN-H11](cards/FIN-H11.md)
- `features/supportive-conversation/ui/index.tsx` → [FIN-H11](cards/FIN-H11.md)
- `features/ultimate-demo/availability.ts` → [FIN-H12](cards/FIN-H12.md)
- `features/ultimate-demo/manifest.ts` → [FIN-H12](cards/FIN-H12.md)
- `features/ultimate-demo/sample.ts` → [FIN-H12](cards/FIN-H12.md)
- `features/ultimate-demo/ui/demo.tsx` → [FIN-H12](cards/FIN-H12.md)
- `features/ultimate-demo/ui/index.tsx` → [FIN-H12](cards/FIN-H12.md)
- `features/who-can-see-this/logic/preview.ts` → [FIN-T9](cards/FIN-T9.md)
- `features/who-can-see-this/manifest.ts` → [FIN-T9](cards/FIN-T9.md)
- `features/who-can-see-this/ui/index.tsx` → [FIN-T9](cards/FIN-T9.md)
- `lib/access.ts` → [ULT-M3](cards/ULT-M3.md)
- `lib/auth/complete.ts` → [ULT-M1](cards/ULT-M1.md) until M1 merge; serial transfer to [ULT-M3](cards/ULT-M3.md) after M2
- `lib/auth/policy.ts` → [ULT-M3](cards/ULT-M3.md)
- `lib/auth/session.ts` → [ULT-M3](cards/ULT-M3.md)
- `lib/billing/account.ts` → [ULT-M2](cards/ULT-M2.md)
- `lib/billing/fulfilment.ts` → [ULT-M1](cards/ULT-M1.md) for parked reconciliation; serial transfer to [ULT-M2](cards/ULT-M2.md) after M1 merge
- `lib/billing/local.ts` → [ULT-M2](cards/ULT-M2.md)
- `lib/billing/refund.ts` → [ULT-M2](cards/ULT-M2.md)
- `lib/billing/standing.ts` → [ULT-M2](cards/ULT-M2.md)
- `lib/billing/stripe-api-version.mjs` → [ULT-M2](cards/ULT-M2.md)
- `lib/events.ts` → [ULT-M5](cards/ULT-M5.md)
- `lib/member/browser.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `lib/member/state.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `lib/member/types.ts` → [FIN-SHELL](cards/FIN-SHELL.md)
- `lib/member/ui.tsx` → [FIN-00](cards/FIN-00.md)
- `lib/membership.ts` → [ULT-M2](cards/ULT-M2.md)
- `scripts/content-lint.mjs` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/content/compile.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/content/fixture.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/content/legacy-courses.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/content/legacy-trace.mjs` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/content/run.ts` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/local-stack/stand-in.mjs` → [ULT-M1](cards/ULT-M1.md)
- `scripts/validate-content.mjs` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `scripts/validate-sims.mjs` → [FIN-CONTENT](cards/FIN-CONTENT.md)
- `supabase/migrations/kw002_core_contracts.sql` → [ULT-M1](cards/ULT-M1.md)
- `supabase/migrations/kw005_billing_events.sql` → [ULT-M1](cards/ULT-M1.md)
- `supabase/migrations/kwa8_intent_amount.sql` → [ULT-M1](cards/ULT-M1.md)
- `supabase/migrations/kwa8b_billing_mode.sql` → [ULT-M1](cards/ULT-M1.md)
- `supabase/migrations/kwa8d_membership_renewal.sql` → [ULT-M1](cards/ULT-M1.md)
- `supabase/migrations/kwa8e_account_data_api_grants.sql` → [ULT-M1](cards/ULT-M1.md)
- `tests-db/local-stack.test.ts` → [ULT-M1](cards/ULT-M1.md)

## Repair round 1 — governing execution overlay (1 December 2026)

This overlay and repaired cards supersede historical scheduling/review wording, including verbatim specifications retained in the original receipt. Current starting candidate is `f218c75daa59d9cd1306a20bb5afe0f0929608bd`, on `ult/fin-00`; approved ultimate baseline remains `e87959070a324483e28033f2d1ab64d050db5cd5`. F0 uses that baseline and the named dashboard patch, never its own merge as an input. This is documentation repair only, not lane implementation, acceptance or merge.

Two total Codex coding workers are shared across products; there is no additional KeepWise pool. Every PR requires a separate fresh Codex review session. Money, sign-in, cross-account data or child-safety wording require two independent Codex checks. A builder cannot review, approve or merge its own work. Separate acceptance and independent merge remain gates. The direct 1 December order supersedes older installed pool/reviewer text; no global files, timers or queues are changed here. Sole coordinator owns actual admission and pinning.

### Serial file transfers (never concurrent ownership)

| Exact paths | First exclusive owner and bounded purpose | Later exclusive owner / boundary |
|---|---|---|
| `lib/billing/confirmation.ts`, `tests/billing-confirmation.test.ts`, `tests/helpers/fake-confirmation-sender.ts` | ULT-M1 complete de246ad implementation/test/helper pair, including DB coverage | ULT-M2 only after M1 merges, exact pin and closed M1 writer recorded |
| `lib/billing/fulfilment.ts` | ULT-M1 parked erased-binding / late-event reconciliation | ULT-M2 only after the same M1 boundary |
| `lib/auth/complete.ts`, `app/auth/callback/route.ts` | ULT-M1 parked pending-deletion recovery in current shared sign-in completion | ULT-M3 only after M1 then M2 merge, with recorded transfer |
| Five FIN-00 dashboard application files | FIN-00 initial patch; byte-frozen in repair 1 | Any FIN-SHELL handover requires FIN-00 integration and explicit coordinator exact-path transfer; absent until then |

Retained M1 reservation: `scripts/local-stack/config.mjs` (explicit SQL_FILES registration), `supabase/migrations/kwe_account_erasure.sql`, all other carded erasure/local-stack/rehearsal files, `tests-db/local-stack.test.ts` and `tests/billing-webhook.test.ts`. The complete M1 checkpoint must work before M2; no test may depend on an implementation deferred to M2. Current `app/auth/callback/route.ts` and `app/auth/code/route.ts` both call `lib/auth/complete.ts`; port recovery there without losing nonce/email/session verification or pending-deletion refusal/retry. Code-route consumer is read-only. M1's complete parked histories remain inputs; prohibited launch edits and unallocated LibraryLocked/HOSTED_SETUP_NOTES differences require dispositions or a coordinator amendment, never an inferred writer grant.

### Shared-browser privacy hold

Adult A signs out; adult B can see or export previous choices/progress from browser-wide storage. FIN-SHELL alone writes browser/member state; ULT-M3 supplies identity requirements and tests. Before lifting this inherited hold require two-adult switch/back/reload/restart/export/restore and retained-storage/cache/downloaded-data checks on the exact pinned candidate. B must not see or export A's private state. Explain retained-copy and shared-profile limits; no persistent private claim until an explicit tested boundary exists. ULT-M4/M6 and FIN-X2/X4/INT carry the same hold; missing evidence cannot count as a pass.

### Held-data stages and access

[FIN-SC5 Stage A](cards/FIN-SC5.md#author-freeze) is an F1 isolated-author checkpoint after F0 and the schema, before final SC1–3 tuning, not after those targets merge. Sole coordinator separately designates the one author with exact `evaluation/scam/heldout/` write allocation under the approved A5/A4.1 scoped exception. Author receives only scope/schema/evaluation criteria; freeze/hash 120 examples before tuning and close the grant. Independent template-separation evidence is required. Other builders, including FIN-00 and SC1–3, never inspect the pack; receive only hash/attestation.

[FIN-SC5 Stage B](cards/FIN-SC5.md#evaluation) follows ready pinned SC1–3 targets plus the freeze and template-separation evidence. A different independent evaluator reads the frozen candidate/pack once, cannot modify either, and reports fixed-criteria per-category denominators/misses/false alarms. No second run or changed pack is implied. FIN-SC5-AUTHOR below is an internal stage of the existing card, not a new worker/card/pool; FIN-SC5 denotes its later evaluation completion. F1 author work and F2 target evaluation retain the original wave order without a circular SC1↔SC5 dependency.

### Complete dependency graph

This table is derived from every card's dependency clause plus the explicit Stage A pre-tuning prerequisite. FIN-00 has no job predecessor. Provider readiness means merged/pinned/frozen except Stage A, which is an attested freeze checkpoint. F0 remains first; F1 shared/capability/content/design/serial money work follows actual providers; F2 sweeps/evaluation/integration inspect pinned target work. Sweeps may inspect each relevant target as it completes; the listed union must be accounted for before final sweep completion. Excluded scopes need named holds, never an implied pass. Corrections return serially to owners and receive delta checks; they are not reverse build dependencies.

| Job or internal stage | Prerequisites |
|---|---|
| FIN-00 | Approved baseline and named patch; no job dependency |
| FIN-C01 | FIN-CONTENT |
| FIN-C02 | FIN-CONTENT |
| FIN-C03 | FIN-CONTENT |
| FIN-C04 | FIN-CONTENT |
| FIN-C05 | FIN-CONTENT |
| FIN-C06 | FIN-CONTENT |
| FIN-C07 | FIN-CONTENT |
| FIN-C08 | FIN-CONTENT |
| FIN-C09 | FIN-CONTENT |
| FIN-C10 | FIN-CONTENT |
| FIN-C11 | FIN-CONTENT |
| FIN-C12 | FIN-CONTENT |
| FIN-C13 | FIN-CONTENT |
| FIN-C14 | FIN-CONTENT |
| FIN-C15 | FIN-CONTENT |
| FIN-C16 | FIN-CONTENT |
| FIN-C17 | FIN-CONTENT |
| FIN-C18 | FIN-CONTENT |
| FIN-C19 | FIN-CONTENT |
| FIN-CONTENT | FIN-CONTRACT |
| FIN-CONTRACT | FIN-00 |
| FIN-D1 | FIN-00 |
| FIN-D2 | FIN-00 |
| FIN-H1 | FIN-SHELL |
| FIN-H10 | FIN-SHELL |
| FIN-H10-FORMATS | FIN-CONTENT, FIN-L1 |
| FIN-H10-PACK | FIN-CONTENT |
| FIN-H11 | FIN-00 |
| FIN-H11-EXPORT | FIN-00 |
| FIN-H11-GUIDANCE | FIN-00 |
| FIN-H11-HANDSHAKE | FIN-00 |
| FIN-H11-TRIAL | FIN-L2 |
| FIN-H12 | FIN-SHELL |
| FIN-H13 | FIN-T3 |
| FIN-H13-CONTINUITY | FIN-T3 |
| FIN-H14 | FIN-T4, FIN-H6 |
| FIN-H15 | FIN-H1, FIN-H9-ROUTING, FIN-H9-BRIEFING, FIN-H9-COVERAGE |
| FIN-H16 | FIN-00 |
| FIN-H16-COMPANION | FIN-L2 |
| FIN-H17 | FIN-T1, FIN-L2 |
| FIN-H17-EARNINGS | FIN-L2 |
| FIN-H18 | FIN-H1, FIN-T16 |
| FIN-H2 | FIN-SHELL |
| FIN-H3 | FIN-00 |
| FIN-H4 | FIN-SHELL |
| FIN-H5 | FIN-SHELL |
| FIN-H6 | FIN-00 |
| FIN-H7 | FIN-00 |
| FIN-H8 | FIN-00 |
| FIN-H9-BRIEFING | FIN-H9-ROUTING, FIN-H9-COVERAGE |
| FIN-H9-CORRECTIONS | FIN-H9-ROUTING |
| FIN-H9-COVERAGE | FIN-H9-ROUTING |
| FIN-H9-ROUTING | FIN-CONTENT |
| FIN-INT | ULT-M6, FIN-SC5, FIN-X1, FIN-X2, FIN-X3, FIN-X4, FIN-D1, FIN-D2 |
| FIN-L1 | FIN-CONTENT |
| FIN-L2 | FIN-CONTENT |
| FIN-L3 | FIN-L1, FIN-L2, FIN-SHELL, ULT-M3 |
| FIN-L4 | FIN-L1, FIN-L2, FIN-L3, FIN-H10-FORMATS |
| FIN-P1 | FIN-00 |
| FIN-P2 | FIN-P1 |
| FIN-P3 | FIN-P1 |
| FIN-P4 | FIN-P1 |
| FIN-P5 | FIN-P2, FIN-H10 |
| FIN-REL | FIN-INT |
| FIN-SC1 | FIN-00, FIN-SC5-AUTHOR |
| FIN-SC2 | FIN-SC1, FIN-SC5-AUTHOR |
| FIN-SC3 | FIN-SC2, FIN-H10, FIN-CONTENT, FIN-SC5-AUTHOR |
| FIN-SC5 | FIN-SC1, FIN-SC2, FIN-SC3, FIN-SC5-AUTHOR |
| FIN-SC5-AUTHOR | FIN-00, FIN-CONTRACT |
| FIN-SHELL | FIN-CONTRACT |
| FIN-T1 | FIN-00 |
| FIN-T10 | FIN-L2 |
| FIN-T11 | ULT-M3, FIN-SHELL |
| FIN-T12 | FIN-H6 |
| FIN-T13 | ULT-M3, FIN-SHELL, FIN-H1 |
| FIN-T14 | FIN-L2 |
| FIN-T15 | FIN-CONTENT, FIN-H12 |
| FIN-T16 | FIN-H1 |
| FIN-T2 | FIN-00 |
| FIN-T3 | FIN-00 |
| FIN-T4 | FIN-00 |
| FIN-T5 | FIN-00 |
| FIN-T6 | FIN-00 |
| FIN-T7 | FIN-00 |
| FIN-T8 | FIN-T1 |
| FIN-T8-CLUES | FIN-00 |
| FIN-T9 | FIN-L2 |
| FIN-X1 | FIN-C01, FIN-C02, FIN-C03, FIN-C04, FIN-C05, FIN-C06, FIN-C07, FIN-C08, FIN-C09, FIN-C10, FIN-C11, FIN-C12, FIN-C13, FIN-C14, FIN-C15, FIN-C16, FIN-C17, FIN-C18, FIN-C19, FIN-CONTENT, FIN-CONTRACT, FIN-H1, FIN-H10, FIN-H10-FORMATS, FIN-H10-PACK, FIN-H11, FIN-H11-EXPORT, FIN-H11-GUIDANCE, FIN-H11-HANDSHAKE, FIN-H11-TRIAL, FIN-H12, FIN-H13, FIN-H13-CONTINUITY, FIN-H14, FIN-H15, FIN-H16, FIN-H16-COMPANION, FIN-H17, FIN-H17-EARNINGS, FIN-H18, FIN-H2, FIN-H3, FIN-H4, FIN-H5, FIN-H6, FIN-H7, FIN-H8, FIN-H9-BRIEFING, FIN-H9-CORRECTIONS, FIN-H9-COVERAGE, FIN-H9-ROUTING, FIN-L1, FIN-L2, FIN-L3, FIN-L4, FIN-P1, FIN-P2, FIN-P3, FIN-P4, FIN-P5, FIN-SC1, FIN-SC2, FIN-SC3, FIN-SHELL, FIN-T1, FIN-T10, FIN-T11, FIN-T12, FIN-T13, FIN-T14, FIN-T15, FIN-T16, FIN-T2, FIN-T3, FIN-T4, FIN-T5, FIN-T6, FIN-T7, FIN-T8, FIN-T8-CLUES, FIN-T9, ULT-M1, ULT-M2, ULT-M3, ULT-M4, ULT-M5 |
| FIN-X2 | FIN-C01, FIN-C02, FIN-C03, FIN-C04, FIN-C05, FIN-C06, FIN-C07, FIN-C08, FIN-C09, FIN-C10, FIN-C11, FIN-C12, FIN-C13, FIN-C14, FIN-C15, FIN-C16, FIN-C17, FIN-C18, FIN-C19, FIN-CONTENT, FIN-CONTRACT, FIN-H1, FIN-H10, FIN-H10-FORMATS, FIN-H10-PACK, FIN-H11, FIN-H11-EXPORT, FIN-H11-GUIDANCE, FIN-H11-HANDSHAKE, FIN-H11-TRIAL, FIN-H12, FIN-H13, FIN-H13-CONTINUITY, FIN-H14, FIN-H15, FIN-H16, FIN-H16-COMPANION, FIN-H17, FIN-H17-EARNINGS, FIN-H18, FIN-H2, FIN-H3, FIN-H4, FIN-H5, FIN-H6, FIN-H7, FIN-H8, FIN-H9-BRIEFING, FIN-H9-CORRECTIONS, FIN-H9-COVERAGE, FIN-H9-ROUTING, FIN-L1, FIN-L2, FIN-L3, FIN-L4, FIN-P1, FIN-P2, FIN-P3, FIN-P4, FIN-P5, FIN-SC1, FIN-SC2, FIN-SC3, FIN-SHELL, FIN-T1, FIN-T10, FIN-T11, FIN-T12, FIN-T13, FIN-T14, FIN-T15, FIN-T16, FIN-T2, FIN-T3, FIN-T4, FIN-T5, FIN-T6, FIN-T7, FIN-T8, FIN-T8-CLUES, FIN-T9, ULT-M1, ULT-M2, ULT-M3, ULT-M4, ULT-M5 |
| FIN-X3 | FIN-C01, FIN-C02, FIN-C03, FIN-C04, FIN-C05, FIN-C06, FIN-C07, FIN-C08, FIN-C09, FIN-C10, FIN-C11, FIN-C12, FIN-C13, FIN-C14, FIN-C15, FIN-C16, FIN-C17, FIN-C18, FIN-C19, FIN-CONTENT, FIN-CONTRACT, FIN-H1, FIN-H10, FIN-H10-FORMATS, FIN-H10-PACK, FIN-H11, FIN-H11-EXPORT, FIN-H11-GUIDANCE, FIN-H11-HANDSHAKE, FIN-H11-TRIAL, FIN-H12, FIN-H13, FIN-H13-CONTINUITY, FIN-H14, FIN-H15, FIN-H16, FIN-H16-COMPANION, FIN-H17, FIN-H17-EARNINGS, FIN-H18, FIN-H2, FIN-H3, FIN-H4, FIN-H5, FIN-H6, FIN-H7, FIN-H8, FIN-H9-BRIEFING, FIN-H9-CORRECTIONS, FIN-H9-COVERAGE, FIN-H9-ROUTING, FIN-L1, FIN-L2, FIN-L3, FIN-L4, FIN-P1, FIN-P2, FIN-P3, FIN-P4, FIN-P5, FIN-SC1, FIN-SC2, FIN-SC3, FIN-SHELL, FIN-T1, FIN-T10, FIN-T11, FIN-T12, FIN-T13, FIN-T14, FIN-T15, FIN-T16, FIN-T2, FIN-T3, FIN-T4, FIN-T5, FIN-T6, FIN-T7, FIN-T8, FIN-T8-CLUES, FIN-T9, ULT-M1, ULT-M2, ULT-M3, ULT-M4, ULT-M5 |
| FIN-X4 | FIN-C01, FIN-C02, FIN-C03, FIN-C04, FIN-C05, FIN-C06, FIN-C07, FIN-C08, FIN-C09, FIN-C10, FIN-C11, FIN-C12, FIN-C13, FIN-C14, FIN-C15, FIN-C16, FIN-C17, FIN-C18, FIN-C19, FIN-CONTENT, FIN-CONTRACT, FIN-H1, FIN-H10, FIN-H10-FORMATS, FIN-H10-PACK, FIN-H11, FIN-H11-EXPORT, FIN-H11-GUIDANCE, FIN-H11-HANDSHAKE, FIN-H11-TRIAL, FIN-H12, FIN-H13, FIN-H13-CONTINUITY, FIN-H14, FIN-H15, FIN-H16, FIN-H16-COMPANION, FIN-H17, FIN-H17-EARNINGS, FIN-H18, FIN-H2, FIN-H3, FIN-H4, FIN-H5, FIN-H6, FIN-H7, FIN-H8, FIN-H9-BRIEFING, FIN-H9-CORRECTIONS, FIN-H9-COVERAGE, FIN-H9-ROUTING, FIN-L1, FIN-L2, FIN-L3, FIN-L4, FIN-P1, FIN-P2, FIN-P3, FIN-P4, FIN-P5, FIN-SC1, FIN-SC2, FIN-SC3, FIN-SHELL, FIN-T1, FIN-T10, FIN-T11, FIN-T12, FIN-T13, FIN-T14, FIN-T15, FIN-T16, FIN-T2, FIN-T3, FIN-T4, FIN-T5, FIN-T6, FIN-T7, FIN-T8, FIN-T8-CLUES, FIN-T9, ULT-M1, ULT-M2, ULT-M3, ULT-M4, ULT-M5 |
| ULT-M1 | FIN-00 |
| ULT-M2 | ULT-M1 |
| ULT-M3 | ULT-M2, FIN-SHELL |
| ULT-M4 | ULT-M3 |
| ULT-M5 | ULT-M4 |
| ULT-M6 | ULT-M5, FIN-H12, FIN-H18, FIN-SHELL |
