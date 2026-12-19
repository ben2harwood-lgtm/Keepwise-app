# B6 · Scam-text guide audit

16 December 2026 · Tier 1 · Team 8 Content

The four scenarios have different first steps. PR 255 uses one reporting section for all eight drafts.
The bank and HMRC drafts have independent contact routes, but the shared section gives no call-specific
or HMRC-specific reporting instruction. Keep those questions open for editorial review.

This compares local `origin/ultimate` (`e55b507`) with `origin/astra/kw-ff-scam-text-pages`
(`9c9dde0`, PR 255). It records the wording in those snapshots. No official source or live PR status
was checked offline.

| Scenario | Guide slugs under `/guides/` | Distinct action in the steps | Reporting in the copy |
| --- | --- | --- | --- |
| Parcel fee | Merged `parcel-texts`, draft `royal-mail-parcel-fee` | Both use tracking from the original shop order. The draft adds contacting the shop through order history. | Both give 7726 for SMS and a bank contact after card exposure. The merged guide puts the SMS report in the first list. |
| New number | Merged `hi-mum-texts`, draft `hi-mum-new-number` | Both call a previously saved contact. The draft also suggests reaching someone with the child. | Both give 7726 for SMS. The merged guide separates reporting and blocking in WhatsApp. The draft gives a general in-app report. |
| Bank call | Draft `bank-fraud-team-call` only | End the call, dial the bank card number independently and review payees. The steps address landline calls. | Bank contact and national fraud routes. The 7726 line explicitly concerns SMS. The draft cites 159 in further reading and links to the first-hour guide. |
| Tax refund | Draft `hmrc-refund` only | Find HMRC contact details independently on GOV.UK and check the tax position. | SMS reporting via 7726 and national fraud routes. The HMRC contact step checks a refund. |

## Reporting and examples

- All six bodies pair Report Fraud and 0300 123 2040 with England, Wales and Northern Ireland,
  and Police Scotland 101 with Scotland. Both merged guides qualify 159 by bank participation.
  They link to [the first-hour page](../../app/first-hour/page.tsx) for 999. The drafts put
  danger or a crime happening now alongside 999 and link to that page for the 159 instruction.
- The merged guides describe the messages in prose. The drafts label fictional examples.
  No example includes a working link, contact number, account identifier, actual family code word,
  logo or copied sender interface. Official help and source links sit outside the examples.
  The Royal Mail and HMRC quotes do use real names in the sender's voice. Remove those names
  from the simulated messages before publication to avoid brand imitation. Keep any identification
  in the surrounding explanation. The new-number draft also models giving away a first name
  in the surrounding prose. Review it for redaction.
- Team 8 should reconcile the two overlapping pairs before publication and check the bank and
  tax reporting gaps, 159 placement and the order of urgent help against current official sources.
  PR 255's claims are pending Ben. Follow the [emergency wording rule](../LANES.md#emergency-wording-all-tiers)
  for independent human sign-off. This audit changes no public instructions.

## Regression coverage

[The test](../../tests/guides/scam-text-routes.test.ts) checks the first numbered list separately
from the rest of each rendered guide. A general checklist or one combining unrelated checks fails
even if the page still names all the reporting services. The draft module supplies all eight cases
once present, including DVLA, WhatsApp codes, voice calls and delivery app refunds. No flag is needed.
The checks cover route presence and example formatting. Editorial judgement is still needed for
brand imitation, redaction and suitability of the reporting advice.
