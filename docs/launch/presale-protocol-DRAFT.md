# KeepWise pre-sale protocol — draft for Ben

**Private, Tier 1, offline rehearsal with synthetic counts only.** No design
has been selected. This draft authorises no collection, marketing, publication
or sale. Live charging stays closed. The scam checker preview stays closed.

## Frozen definitions for this draft

Use [Membership measurement v1](../membership-measurement.md) for arrivals
and returns. The two middle measures are proposals for this rehearsal. They
use two household tasks from the [plan](../../lib/household/plan.ts) that an
adult can mark done without reporting anything about a child.

| Measure | Count once when | Leave out |
| --- | --- | --- |
| Eligible arrival (`eligibleArrivals`) | A successful top-level load from outside the site lands on a predeclared public entry page. Count on the load day. A person can arrive more than once. | Internal navigation, reloads, redirects themselves, prefetches, bots, staff and test traffic. |
| Useful start | On the day the household plan is created, an adult marks either the family code word and callback task or the home router task done for the first time. Count at most one start per plan. | Creating or viewing the plan alone, opening a guide, deferring a task, other tasks and marks first made on later days. |
| Distinct second action | On the creation day, an adult marks the other task done while the first is still marked done. Count the first time both are done, once per plan, in either order. | Another step in the same task, a repeat mark, undoing and redoing the first task alone, a check-in or a later-day completion. |
| Relevant return (v1 `usefulReturns`) | A family check-in is completed on a UK day after plan creation. Count once per plan per completion day, even if the plan predates the window. | Setup day, sign-ins, views, reminders, unfinished checks and repeated completions that day. |

Marks are adult self-reports. They cannot establish that a setting changed.
For example, marking the code word task twice and then the router task on
setup day contributes one start and one second action. Two completed
check-ins the following day contribute one return. No arrival can be inferred.

## Permitted measurement

- Before looking at counts, record the definition version, entry pages and
  inclusive dates in the private plan. Use whole UK days (`Europe/London`).
  Freeze the choices for the run. Change a rule only in a new version and
  separate series. Never pool versions or overlapping windows.
- Use daily aggregate counts only. The source must already establish
  eligibility, order and deduplication without exposing individual records.
  If it cannot, or coverage is incomplete, use `null`. One unknown day makes
  that measure unknown for the window. Use `0` only for a complete day with
  no qualifying activity. Leave unmeasured arrivals and returns unknown.
- The [offline reporter](../../scripts/membership-measurement.mjs) takes
  exactly the v1 fields, including purchases and refunds under their existing
  rules. Keep proposed starts and second actions on a separate synthetic
  tally. Never add them or example labels to v1 input. Keep all totals private,
  including small counts.

## Not permitted

- No tracking of children, child-facing activity, ages or household answers.
  No plan contents, code words, task histories, free text or payment details.
- No event rows, visit tracking, cookies for measurement, fingerprints,
  identifiers, IP addresses, raw URLs, referrers, campaign tags or tracking
  pixels. No joining records across visits, devices, accounts or payments.
- No individual-level attribution. All attribution remains unknown. Never
  assign a purchase or return to an example or channel from its timing.
  Totals cannot establish unique visitors, conversion, retention or causation.
  Never reconstruct a sequence by matching daily counts.

## Two offer-example comparisons

These are alternative paper designs. Rehearse with invented totals only.
Keep the entry pages, offer, price, layout and next step fixed. Use equal
whole-week windows with the same weekdays and no overlap. Record the
example schedule separately before the run. Show each window's primary
count alongside eligible arrivals for context. If either is unknown, arrivals
are zero or the agreed minimum is missed, record **inconclusive**. Compare
the difference in counts against a minimum meaningful difference fixed in
advance. A rehearsal can test the counting rules but cannot tell Ben which
example to use.

### Design 1 — Which single example to show?

Compare a code word and callback example in window A with a home router
example in window B. Change only the example topic. Compare useful starts
across the two windows. Differences in arrival volume or audience could
explain a gap. Neither total shows which task an adult chose.

### Design 2 — Which example to put first?

Show both examples. Use code word first in A and router first in B, then
repeat in reverse order across two fresh windows (A, B, B, A). Change only
the order. Compare distinct second actions within each adjacent A/B and
B/A pair. If the direction reverses or either pair ties, record no consistent
pattern. Even agreement cannot rule out changes in traffic over time.

## What Ben must decide before sale

1. Accept or revise the task pair, setup-day cutoff and counting rules.
   Decide whether to proceed with unknown measures or defer comparison.
2. Decide whether to run either comparison. If so, fix the design, examples,
   eligible pages, dates, minimum counts, meaningful difference and stopping
   rule before seeing results. Decide what an inconclusive result would change.
3. Decide whether to seek separate privacy and implementation review for
   any live aggregate source, including access, retention and small-count
   handling. Until then, leave collection off.
4. Confirm what is available at sale, the exact offer and claims, terms,
   refund and privacy wording, and whether to authorise release and live
   charging separately. Rehearsal results clear none of those decisions.
