# FIN-SC5 · Offline evaluation harness

**G-HOLDOUT remains closed.** No independent pack, freeze, candidate approval or evaluation is recorded here. The [SC5 card](../cards/FIN-SC5.md) separates the author, builders and evaluator. Keep their private records and all pack material out of this public repository.

| Scope | Existing evidence | Offline addition | Still required |
| --- | --- | --- | --- |
| SC-07 / KW007 | SC1 and SC2 test the development cases | `tests/ult/fin-sc5` tests sealing and scoring with generated probes | Independent freeze, template separation, one authorised run and review of errors, uncertainty, actions, comprehension and privacy |

## Proposed scoring contract for independent review

Freeze the criteria and error bounds before evaluation. The runner accepts one UTF-8 JSON object with exactly these fields.

- `purpose` is `synthetic-heldout`, `criteria` is `sc5-v1`, `version` is a non-sensitive version tag and `date` is the ISO calendar day used for advice checks.
- `cases` contains 120 fictional records. Each has a unique `id`, distinct `text` within the analyser limit, a `category`, an array of `spans` and optionally a `language` tag. A span has integer `start` and `end` offsets in the original UTF-16 text, end exclusive, sorted without overlap.
- All five categories must occur. `consequential` requires expected spans. `legitimate` allows either kind of message, since a legitimate request may still need checking. `counterexample` expects no highlight. `ambiguous` and `out-of-scope` have empty spans and only contribute to descriptive counts.
- For scored cases, a positive has expected spans and a miss has none emitted. A negative has no expected spans and a false alarm has at least one emitted. For span counts, each distinct displayed range counts once. A shifted highlight contributes both a missed span and a false highlight. All categories count cases, flagged messages, partial coverage and unsupported results separately. There is no overall pass score.

## Independent operator procedure

1. Stage A records the author, time, pack version, category counts, agreed criteria, independent template check and SHA-256 of the exact frozen bytes privately. Matching normalised text against development cases only detects direct reuse. The hash cannot establish independence.
2. Pin the reviewed checkout, runtime and installed dependencies. From the root, `node_modules/.bin/vite-node tests/ult/fin-sc5/run.ts -- fingerprint` prints the digest of the harness, analyser sources, contracts, packs and development baseline listed in `candidateHash`. Record it separately before Stage B. Recheck that list if dependencies change. This evaluates the local analyser in development mode with draft content. It cannot attest to a UI, published guidance or another branch.
3. Only the designated independent evaluator may run the following in an isolated offline environment. Use the previously recorded lowercase digests, a read-only pack and the same private, persistent ledger directory across attempts. Keep the ledger separate from the pack and checkout. No tests discover or load private files.

```sh
node_modules/.bin/vite-node tests/ult/fin-sc5/run.ts -- evaluate "$PACK" "$LEDGER" "$PACK_SHA256" "$TARGET_SHA256"
```

The runner exclusively creates a per-pack `.used` marker before reading the pack. Protect the ledger against replacement or deletion. This local guard cannot prevent replay with a different ledger. A second read verifies the seal after scoring. Any failure withholds results. Preserve the marker and refer failures to the coordinator without retrying. Keep aggregate JSON private for the evaluator's review. Never return examples, expected answers or tuning feedback to builders.
