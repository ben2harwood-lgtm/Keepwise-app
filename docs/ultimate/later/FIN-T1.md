# FIN-T1 — later items and retained holds

2026-12-03; initial builder source audit, not an independent technical verdict.

- LATER / SIMPLICITY — `features/photo-cleaner/ui/photo-editor.tsx`, `changeSelection` and `prepareCopy`: both invalidate the old output URL and clear output/error together. A small shared invalidation helper could keep URL release and visible copy state together, reducing the chance that a future edit forgets one of them. Leave this unrelated refactor for later; it does not block the cancellation repair or remove revision/resource controls. No additional simplicity observation is intended on rechecks.
- The current picker supports JPEG and still PNG only; it neither reads every metadata format nor detects identifying pixel clues. Export leaves out supported source metadata and uses destructive raster edits; it does not promise anonymity. Existing cautious wording stays unchanged.
- Test/review/acceptance/release holds are in the ledger. New browser tests are prepared, syntax-checked, not executed. Their ordinary Vitest run skips unless the host provides `FIN_T1_APP_URL`; skipping supplies no browser acceptance.
- Accountable content/source/suitability/privacy reviews and any applicable human/device/permission/provider evidence remain open. No publication or production activation follows from this build.
