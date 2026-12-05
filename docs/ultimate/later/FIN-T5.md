# FIN-T5 later observations — initial builder inspection

2026-12-04. Not an independent review or acceptance. No repair round used.

- **LATER / SIMPLICITY** — `features/real-cost-lab/ui/exit-checklist.tsx`, status-write guard and edit-save callback: if billing identity grows, use one small internal billing-facts comparison for category/biller/amount/interval. Both currently use those four explicit comparisons; keeping one predicate would prevent the stale-screen guard and edit invalidation from diverging. Not a blocker; no refactor added to this residual patch.

Private real-data storage and current route/content validation are mandatory holds recorded in the ledger, not downgraded to later work. No new simplicity observations on rechecks.
