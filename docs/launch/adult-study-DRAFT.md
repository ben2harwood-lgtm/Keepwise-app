# KeepWise adult study · DRAFT for Ben

**Internal proposal only.** No recruiting, invitations, contact with real people or sessions under this draft. Ben needs to review the wording, safeguards and proposed thresholds before any separate decision to run it.

## Aims and rounds

Can an adult get something useful from a simulated purchase, find urgent help while signed out and explain what they would be paying for? Look for where the design gets in the way.

| Round | Timing | Proposed group | Question |
| --- | --- | --- | --- |
| Round 1 | Before R1 | Six adults (18+) | Where do people get stuck or misunderstand the first offer? |
| Round 2 | Before R2 | Six new adults (18+) | Do the fixes work on first use, and has anything got harder? |

Use individual sessions. Aim for a mix of confidence with phones and allow usual accessibility aids. Keep the prompts and starting points the same. Use one candidate per round. Compare counts and recurring problems side by side, never pool rounds or infer wider effectiveness.

## Set-up for a future authorised session

Use an isolated, resettable test device with a fictional household and a simulated checkout. Verify beforehand that no real payment, message, external contact or personal account is possible. Keep live charging closed. Never open or enable the scam checker preview. Leave all release switches alone.

Check the three starting screens, test sign-in, purchase return and household output in advance. Check the offer against [the pricing source](../../lib/pricing.ts) and the intended options for this build. If a step is missing or isolation is uncertain, hold the round. The [free site](../release/R0-FREE-SITE.md) alone cannot test purchase.

## Neutral script and consent · DRAFT for Ben

> We’re trying out the site. There are no right answers. I’ll give you three made-up situations and watch what you do. You can say what you’re thinking or work quietly. Please use only the example details. Don’t share a real incident, enter your own information or contact anyone. The purchase is pretend.
>
> Taking part is your choice. You can pause, skip a task or stop without giving a reason. We’ll only count how the group gets on with each task to help improve the site. We won’t keep names, quotes or recordings. You can withdraw up to the final check at the end. After we add your answers to the group totals, we can’t pick them out again.
>
> What would you like to ask? Are you 18 or over? Do you agree to take part on that basis?

Require a clear yes to the age and consent questions. Otherwise stop and keep nothing. Read only the quoted prompts. Allow silence. If asked for direction, say “What would you try if I weren’t here?” Never point, name a control, correct an answer or demonstrate a route.

## Tasks and success criteria

### A · Demo to purchase to useful output

Start at the fictional demo (`/sample`). Supply only prepared test details.

> Imagine a household with an 11–12-year-old getting a first Android phone. The adult uses an iPhone. Look at this example. Imagine they’ve decided to join Family for a year. Show how they’d do that using the pretend checkout. What could they use afterwards? Show me one thing they could do this week.

Count success only if they choose the intended plan, finish the simulation, reach their household plan (`/library/household`) and explain one relevant action from it. The sample or a receipt alone falls short.

### B · Find urgent help

Reset to the signed-out home page.

> Imagine someone needs urgent help with something online. Where on this site would you look for someone to contact? Show me where you’d stop, without calling or following an outside link.

Count success if they reach `/emergency` and point out a contact option without signing in, buying or making contact. Assess findability only.

### C · Read the offer

Start signed out at `/pricing`. Leave the page visible.

> A friend is deciding whether to join. What can they use for free? What changes if they pay? Talk me through the choices, what they’d pay now and what would happen next. What, if anything, is unclear?

Count success if they distinguish a free example from a paid benefit and explain the amounts, intervals and automatic renewal unless cancelled for the options shown. Observer key only — Family £99 a year or £11 a month. If shown, Family Plus £199 a year, annual only.

## Stop rules and close

- End a task on a skip or when the adult says they would give up. Offer the next task without coaching. Pause on request. Stop the session on withdrawal, distress, a real disclosure or any doubt about consent. Keep nothing from a session stopped early.
- Halt the round immediately if a live transaction, real data exposure or external contact becomes possible, help is gated, or the offer misstates a charge. Close the test view. Flag only the product issue to Ben. Resolve and recheck before a fresh round on a corrected build.
- After the last task ask “Is there anything about the screens you’d change?” Listen without taking notes. Then ask “May we include your task results in the group totals?” Without a clear yes, discard everything. Reset the device after every session.

Keep **aggregate notes only**. No names, identifiers, participant rows, session logs, quotes, personal stories, screenshots, audio or video. Use loose counters for the current tasks and obstacles. Clear them on withdrawal. Otherwise transfer confirmed counts to the sheet, counting each obstacle at most once per session. Keep only the final round totals and recurring interface problems for Ben.

**Proposed decision per round.** Require six included sessions, at least 5/6 unaided successes on A, 6/6 on B and 6/6 on C, with no critical stop. Skips stay in the denominator. Otherwise hold, identify the failure point and retest after a fix. A pass informs Ben’s review only. It grants no release or charging approval.

---

## Observer sheet · DRAFT · print separately on A4

Round ☐ 1 ☐ 2 &nbsp; Build ____________ &nbsp; Included ___ / 6

☐ Isolated test only &nbsp; ☐ Fictional details &nbsp; ☐ Recording off &nbsp; ☐ Offer checked

Confirm 18+ and consent. Stop on distress, disclosure or withdrawal. Reset between sessions. **Tally only after final permission.** No individual notes.

| Task | Unaided | Assisted | Unfinished | Skipped | Total |
| --- | --- | --- | --- | --- | --- |
| A · Demo → purchase → useful action | ___ | ___ | ___ | ___ | ___ |
| B · Urgent help signed out | ___ | ___ | ___ | ___ | ___ |
| C · Free, paid, cost and renewal | ___ | ___ | ___ | ___ | ___ |

Count once per row. Unaided meets all criteria. Assisted needed a hint. Unfinished includes incorrect results. Skipped means declined. Check each total against included sessions.

Tally obstacles. Circle repeats (2+ sessions).

Demo ___ Plan choice ___ Checkout ___ Return ___ Action ___

Help link ___ Free vs paid ___ Price ___ Renewal ___

Halt for live payment, data or outside contact risk, gated help or incorrect charges.

☐ Six included &nbsp; ☐ A ≥ 5 unaided &nbsp; ☐ B = 6 unaided &nbsp; ☐ C = 6 unaided &nbsp; ☐ No critical stop

☐ All met for Ben’s review &nbsp; ☐ Hold and revisit task(s) ______
