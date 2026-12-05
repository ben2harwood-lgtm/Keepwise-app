# FIN-CONTRACT — later findings

2026-12-02, initial builder inspection only; not an independent review or acceptance.

LATER / SIMPLICITY — `contracts/workflow.ts` private `applies` and `content/_schema/catalogue.ts` private `applies` implement the same existing platform/version/locale/region matching convention. After FIN-CONTENT adopts the frozen provider, consider one shared applicability predicate in `contracts/capability.ts`, with that consumer owner making its own serial change and delta checks. This would keep future coverage fixes consistent across academy and workflows. Non-blocking; no consumer ownership or policy change here.
