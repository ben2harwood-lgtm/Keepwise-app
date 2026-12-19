# Correction drill

Team 10 Trust and sources. **CLM-010 is withdrawn.** Keep the deadline off both trust pages until Ben names
the operator and deputy, a timed drill passes with both, and Ben approves reinstatement. Repeat quarterly.
Record missing evidence and missed targets as findings. Leave the deadline off while any remain unresolved.

## Offline tests

`tests/trust/source-watch.test.ts` uses local fixtures to exercise baseline creation, changes, failures, recovery
and manual clearance. `tests/trust/correction-report.test.tsx` checks the public wording and coverage display.
Neither test establishes a live baseline or a service time.

## Timed drill

Use an authorised release and a harmless example. Never put deliberately wrong advice on the public site.
Keep a timestamped record in UTC for each stage with the build, guide URL, step, people involved and evidence.
Before starting, retain an earlier saved copy and a **previously printed copy** of that version.

1. **Discovery.** Start the clock at the start of the drill. Record the report, source, affected pages and
   operator acknowledgement. Simulate a source change with a fixture or a labelled drill recheck. Confirm
   that the right guide appears on `/trust/freshness`. Hand over to the deputy and record their acknowledgement.
2. **Withdrawal.** Have the deputy follow [the correction process](CORRECTIONS.md). Withdraw the step via
   the normal reviewed release and log the withdrawal as a drill. Check the served page in a fresh browser.
   **Withdrawal must be visible within 4 hours of the start.** Record elapsed time to visibility, including
   handover and deployment. A merge time alone cannot establish this.
3. **Independent verification.** Someone other than the editor checks the withdrawal, compares the proposed
   replacement with the official source and tries the steps on the relevant device. Record who checked,
   what they saw and when. Keep the step withdrawn if verification fails.
4. **Replacement and restoration.** Publish the verified replacement through review with its own correction
   entry. Check the restored guide and affected pages on the served build. Record both release and verification
   times, log references and builds. Clear the recheck only after checking all dependent pages.
5. **Offline verification.** Find the update instructions on the saved and previously printed copies while
   offline. Follow each copy's own route when connected and verify that it shows the withdrawal and then
   the replacement at the respective stages. Check the refreshed saved guide offline and any supported PWA
   cache. Paper cannot update itself. A missing route, stale result or untested copy leaves the drill incomplete.

## Drill record

| Date and guide | Operator and deputy | Discovery and handover | Withdrawal and elapsed time | Independent verifier and result | Replacement and restoration | Saved, printed and cache checks | Evidence and findings |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Not yet run | | | | | | | |
