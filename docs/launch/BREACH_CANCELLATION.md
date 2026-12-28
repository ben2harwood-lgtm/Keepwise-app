# Handling a membership cancellation after a breach

Ben owns this route at **hello@keepwise.uk**. Live charging stays closed. Use synthetic cases and Stripe test mode for rehearsal. The script works offline and never contacts Stripe, Supabase or the customer.

## Open the case immediately

1. Save the original clear request and sending evidence in the restricted support record, including any earlier account attempt, email or letter. Use the original effective notification time even if support sees it later. The customer need only say they want to cancel. Never require a legal reason, a form or an available refund button.
2. Check the payer and subscription privately. Review checkout, exit attempts and notice evidence, including [missed reminders](../notices/NOTICES.md#when-a-reminder-fails) even if a retry succeeded. A missed reminder alone does not instruct us to cancel. Check every possible right when cancellation is requested, including when a self-service refund has already happened.
3. Act on a clear cancellation immediately. Preserve its effective date and send the durable end notice without waiting for refunds or investigation. Set reminders for the notice and repayment when opening the case. If already late, act now and log the delay. A missed processing deadline never disqualifies a customer.

## Calculate and save the decision

Run from the repo root with Node 24. Keep both files in a private case directory outside the repo. Use reference IDs only, without names, email addresses, message text, child data, keys or card details. Use UTC timestamps ending in Z. All money is GBP in integer pence. Each run creates a new owner-only record. Keep revisions together.

```sh
node scripts/breach-cancellation.mjs "$CASE_DIR/input.json" "$CASE_DIR/assessment-1.json"
```

This rehearsal has a missed annual reminder. Notification came after the ordinary refund window. The output should select `missed`, return 9900 pence for `in_year2` and show 5 March 2028 as the last refund day.

```json
{
  "caseId": "case-1", "subscription": "sub_family",
  "formedAt": "2027-01-05T10:00:00Z",
  "notifiedAt": "2028-02-20T15:00:00Z", "channel": "email", "notificationRef": "mail-25",
  "invoices": [
    {
      "subscription": "sub_family", "invoice": "in_first", "renewal": false,
      "liableAt": "2027-01-05T10:00:00Z", "amountPence": 7900,
      "paymentId": "pi_first", "paidAt": "2027-01-05T10:02:00Z", "refundedPence": 0,
      "cooling": "on-time", "reminderRequired": false
    },
    {
      "subscription": "sub_family", "invoice": "in_year2", "renewal": true,
      "liableAt": "2028-01-05T10:00:00Z", "amountPence": 9900,
      "paymentId": "pi_year2", "paidAt": "2028-01-07T12:00:00Z", "refundedPence": 0,
      "cooling": "on-time", "reminderRequired": true
    }
  ],
  "breaches": [
    { "id": "missed", "kind": "reminder-omitted", "invoice": "in_year2", "evidence": "notice-83" }
  ]
}
```

- Use original contract formation for `formedAt`. Use `online`, `email`, `post` or `other` for the channel. Cross-check all invoices against Stripe and the bound `billing_subscriptions` and `billing_payments` rows. Include the first and **every** subsequent invoice in liability order, including failed collections and charges after cancellation. Use the contractual liability time for `liableAt`. For unpaid invoices set both `paymentId` and `paidAt` to null. Enter confirmed refunds only. Reconcile pending, disputed or ambiguous payments before moving money.
- Check the reminder duty for each renewal. For `cooling`, enter `on-time` for compliant information, `missing` for an uncorrected failure or the UTC time of a compliant correction. Check dispatch evidence and required correction contents. Use `none` only for a renewal with no statutory period. Check annual renewals and the first renewal after a concession. The script uses the full KeepWise refund with no usage deduction.
- Add each established breach with a unique ID and a reference to the findings. Use an empty array to assess cooling-off alone. Compare the facts to the [Schedule and regulations 23–31](https://www.legislation.gov.uk/uksi/2026/1275/pdfs/uksi_20261275_en.pdf#page=16) and [government guidance, sections 5, 7 and 8](https://assets.publishing.service.gov.uk/media/6b198c6032c9f5eec411ecb6/subscription-contracts-rules-guidance.pdf#page=30).

| Kind | What to record | Relevant UK day |
| --- | --- | --- |
| `key-listed` or `key-other` | Use listed only for an omission in Schedule paragraph 1. Record the exact item in the findings. | First renewal liability |
| `reminder-omitted`, `reminder-incomplete` or `reminder-other` | Give the affected `invoice`. The first two cover no required notice or missing required content. Use other for timing alone. | That renewal liability |
| `unreasonable-period` | The specified reminder period itself gave insufficient time to decide and act. | First renewal requiring a reminder |
| `exit` | Record `attemptedAt` for use or attempted use of obstructive arrangements. | Next renewal liability after that attempt |

For `key-other`, `reminder-other` and `exit`, establish whether the breach caused at least one extra liability. Add e.g. `"additional": {"invoice":"in_year2","evidence":"finding-12"}` to that breach. Investigate `needs-evidence` immediately and rerun. Preserve cancellation and pay any undisputed amount promptly. Never infer unreasonable delay from elapsed time. Only with a documented regulation 27 assessment of all circumstances may Ben add `"delay": {"through":"2028-01-20T10:00:00Z","evidence":"finding-27"}` for the time cancellation would otherwise have occurred.

## Carry out and reconcile the decision

1. Read `remedies` for each relevant date, inclusive last day, status and calculation. Use `selected` once. It maximises the liability cleared across breaches and cooling-off, including unpaid amounts. Only for an express customer choice add e.g. `"choice": {"id":"missed","evidence":"mail-26"}` at the top level and rerun. For `pre-commencement`, `review-other-rights` or an input error, review the original terms, other statutory rights and KeepWise promises immediately. Never treat a missing assessment as refusal. Honour any more generous promise separately without double payment.
2. End the verified subscription immediately in Stripe, stop collection and close access. Check the cancellation webhook and account state. Send a prominent written end-of-contract notice with the actual UK end date from `cancelAt`. Use `acknowledgeBy` as a 24-hour target for every channel. Record dispatch and check delivery.
3. For each `selected.payments` and `afterCancellation` entry, recheck the invoice, payment, currency, amount and existing refunds in Stripe. Void open amounts shown in `voidPence`. Refund the remaining `refundPence` to the original payment method unless the customer expressly agrees otherwise. Skip zero amounts. Refund without delay and by the end of `refundBy` UK time. Do not apply the account's 14-day eligibility check. If a collection races cancellation, refresh the ledger and rerun before acting.
4. Keep the case open until every void, full refund and access change is confirmed. Save provider references, amounts, timestamps, customer communications and any failures in the restricted case. Compare Stripe with the webhook ledger and recheck outstanding actions daily and before each deadline. Investigate any mismatch or failed send immediately. Never retry an uncertain refund blindly. For a missed reminder, record the outcome with `kwn_settle_missed` ([how](../notices/NOTICES.md#when-a-reminder-fails)).
