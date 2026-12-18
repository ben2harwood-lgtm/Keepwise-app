# Membership measurement v1

Internal, offline rehearsal with synthetic counts only. This defines the measures
before any campaign. It authorises no collection, campaign or publication.

## Frozen counting rules

Before a campaign, record v1, the eligible public entry pages and the reporting
window in the campaign plan. Use whole UK calendar days (Europe/London), both
dates inclusive. Keep those choices fixed. A changed definition needs a new
version and a separate series. Never pool versions or overlapping windows.

| Measure | Count once for | Exclude |
| --- | --- | --- |
| Eligible arrival | A successful top-level page load from outside the site onto a predeclared public entry page, on the day it loads. Count arrivals, so a person can arrive more than once. | Internal navigation, reloads, redirects themselves, prefetches, bots, staff and test traffic. |
| Purchase | The first confirmed payment above zero for a new membership, on the day it succeeds. Keep the purchase even after a refund. | Checkout starts, redirects, unpaid or failed attempts, renewals, test payments and duplicate notifications. |
| Refund | A confirmed full refund of an initial purchase, on the day the refund succeeds. The original payment can predate the window. | Requests, cancellations alone, pending, failed or partial refunds, renewal refunds and duplicate notifications. |
| Useful return | A completed family check-in on a UK day after the household plan was created. Count at most one completion per plan per day. | Setup day, views, sign-ins, reminders, unfinished checks and repeat completions that day. |

Eligibility and deduplication must already be established at source. The
reporter cannot verify them. Use `null` wherever the source is unavailable,
incomplete or cannot establish the rule within the privacy boundary. In
particular, leave arrivals and returns unknown while unmeasured. Use `0`
only for a complete day with no qualifying activity.

All attribution is **unknown**. Never infer a channel from timing or assign
unattributed purchases to direct traffic. These totals cannot establish
unique visitors, conversion, retention or campaign impact.

## Run offline

Use Node 24 and pass one JSON object on standard input. This synthetic example
has a refund for an earlier purchase.

```sh
node scripts/membership-measurement.mjs <<'JSON'
{
  "version": 1,
  "from": "2026-03-28",
  "through": "2026-03-29",
  "days": [
    {"day":"2026-03-28","eligibleArrivals":null,"purchases":1,"refunds":0,"usefulReturns":null},
    {"day":"2026-03-29","eligibleArrivals":null,"purchases":0,"refunds":2,"usefulReturns":null}
  ]
}
JSON
```

Supply exactly these fields, one row per day in order. Use plain decimal
non-negative safe integers or `null`. Never supply event rows, IDs, URLs,
referrers, campaign labels, payment details or household data. Keep the
report private, including small counts. Leave visit tracking and event
collection off. Any live source or public output needs separate review.

Exit 0 prints the version, window, unknown attribution and four totals.
One unknown day makes that measure unknown for the entire window. In the
example the totals are one purchase, two refunds and two unknown measures.
Invalid input or overflow exits 2 with a fixed message and no report.

## Founding Families are not sales

A Founding Families grant (free, invited, 12 months, `kw_founding_grants`) never creates a purchase, subscription, payment, refund or renewal row. It must never appear in `eligibleArrivals`, `purchases`, `refunds` or `usefulReturns`, in the sell test, in paying-household counts, in the paid-ads trigger or in revenue. Count them only on their own line with `node scripts/founding-codes.mjs report`.
