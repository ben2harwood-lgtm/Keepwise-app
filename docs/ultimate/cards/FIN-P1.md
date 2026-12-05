# FIN-P1 — Fixed DNS adapter, acceptance fixtures and support matrix

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-p1`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW027, KW029.

Residual adapter only; harmless fixed names. No actual Mac support is inferred from synthetic fixtures. No live DNS or control calls in this order.

Dependencies (merged, pinned and relevant interface frozen): FIN-00 map accepted; preserve existing interfaces. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/dns-check/adapter/`
- `features/dns-check/fixtures/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-p1/`
- `docs/ultimate/ledger/FIN-P1.md`
- `docs/ultimate/later/FIN-P1.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/dns-check/adapter/cloudflare-families.ts`
- `features/dns-check/fixtures/acceptance.json`
- `features/dns-check/fixtures/blocked.json`
- `features/dns-check/fixtures/browser-failure.json`
- `features/dns-check/fixtures/conflicting-ipv6.json`
- `features/dns-check/fixtures/direct-resolver-query.json`
- `features/dns-check/fixtures/dual-stack.json`
- `features/dns-check/fixtures/echo-unavailable.json`
- `features/dns-check/fixtures/network-changed.json`
- `features/dns-check/fixtures/nxdomain.json`
- `features/dns-check/fixtures/offline.json`
- `features/dns-check/fixtures/ordinary.json`
- `features/dns-check/fixtures/pre-change-cache.json`
- `features/dns-check/fixtures/replayed-bridge-command.json`
- `features/dns-check/fixtures/retest.json`
- `features/dns-check/fixtures/servfail.json`
- `features/dns-check/fixtures/timeout.json`
- `features/dns-check/fixtures/unexpected.json`
- `features/dns-check/fixtures/unknown-cache.json`
- `features/dns-check/fixtures/unsupported-os.json`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW027 **Control-status checks** | Read only the settings exposed by supported interfaces and show current observed state. | Integrate; W11–W15 for R1; W49 for R5; R1 narrow Mac → R5 | No inference about unrelated controls or inaccessible apps. First release is only the declared Mac system-DNS method; other platforms require new evidence. |

| KW029 **Filtering-provider connection** | Configure or connect an evaluated browser, device or network filtering service. | Integrate; W11–W15 for R1; W49 for R5; R1 setup/test → R5 connector | Coverage, failure states, bypass limitations and third-party cost are clear. |

## Reuse and implementation/import evidence

- `features/dns-check/adapter/cloudflare-families.ts`: exports `cloudflareFamiliesAdapter`, `DnsCheckAdapter`; imports `@/contracts/probe-result`.

## Existing read-only check evidence

- `tests/ult/p1/adapter.test.ts`: pins one system IPv4 lookup and two fixed controls; separates the provider source and synthetic fixtures from pending Mac evidence; references a loadable fixture or a specified absence for every Part B row. Not rerun by FIN-00.
