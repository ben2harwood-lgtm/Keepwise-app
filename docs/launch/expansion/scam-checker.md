# DRAFT for Ben — Scam checker

**User** An adult deciding whether to act on a request in an English message.

**Built** The imported baseline (757114f) includes local text matching in `features/request-check/logic/analyse.ts`. PR #192 (04a7569) added an offline scoring tool and generated test cases in `tests/ult/fin-sc5/evaluate.ts` and `tests/ult/fin-sc5/evaluate.test.ts`.

**Held** The checker and preview remain closed. The tool tests how results are scored. It provides no independent result for the checker and cannot establish who sent a message.

**Missing evidence** `docs/ultimate/ledger/FIN-SC5.md` records no independent evaluation. A separate author would seal 120 fictional cases with agreed criteria. An independent check must rule out reuse of development templates. A different evaluator would test one fixed version once and review misses, false alarms, user understanding, actions and privacy.

**Risk** A missed request could look like reassurance. A false alarm could cause someone to ignore a genuine message.

**Decision for Ben** Should the next step be an independent offline assessment of English text alone, excluding screenshots and the preview?
