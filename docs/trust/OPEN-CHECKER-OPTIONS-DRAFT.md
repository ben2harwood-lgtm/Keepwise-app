# KW165 · Should KeepWise publish the checker for others to reuse?

**Rev 4 · Tier 1 · Discussion draft for Ben.** This draft grants no rights and approves no release.
The [checker](../../features/request-check/manifest.ts) stays dark and the PR 41 preview stays closed.

The [lane register](../LANES.md) lists this repository as public. Treat the draft files as visible already.
The decision is whether to identify a reviewed version and let others adapt and distribute it.
Publishing a version and opening the checker to families are separate decisions.

## What would go into a release?

| Include together under one version tag | What a reader could check |
| --- | --- |
| [Scam rules](../../content/rules/scam/pack.json) | Which requests the rules cover, when a quotation or negation matters, and which explanation each rule selects. |
| [Advice blocks](../../content/advice/scam/pack.json) | The explanation, suggested independent check, sources, review dates and any withdrawals. |
| [Local checker code](../../features/request-check/) and [result contract](../../contracts/scam-analysis.ts) | How the browser finds and highlights words, handles unsupported text and clears input. |

Include a dated list of limitations, supported language and format, version history and correction route.
An identified request does not prove fraud. A missed request does not establish that a message is genuine.
Exclude the rest of the membership site, branding and third-party material without clearance.

**Never publish the sealed evaluation pack**, even after a pass. Keep its cases, answers, templates,
individual results and evaluator records outside the public repository, including its history, issues and
build logs. Keep raw reports and personal messages out too. Use separately written fictional examples for demonstrations.

## Three licence options

**Not legal advice · solicitor to confirm.** These are possible terms for discussion only.

| Option | Benefit | Cost or risk |
| --- | --- | --- |
| **1. Inspection only.** Offer the three parts for scrutiny, with reuse by separate permission. | Ben could consider each proposed adaptation, including how it presents the advice. | Permission requests take time. This is not open source. Public visibility still lets people study the rules. |
| **2. Permissive reuse.** MIT for code and executable rules, CC BY 4.0 for advice. | Others could adapt and distribute a checker, including commercially, keeping the software notices and crediting the advice, linking its licence and marking changes. | A distributor could keep its improvements private. An old copy could keep giving advice that KeepWise has withdrawn. |
| **3. Share changes to covered files.** MPL 2.0 for code and executable rules, CC BY 4.0 for advice as above. | Distributors would make the source of covered files, including their changes, available to recipients under the same software licence. Others could inspect those changes. | More work to identify covered files and supply source. It would not require every surrounding app to be open or anyone to send fixes back. |

Before choosing, ask the solicitor to check ownership, contributor permissions, how to treat the rule data,
third-party rights and the notices needed for each file. Keep any use of the KeepWise name or logo separate.

## What must pass first?

**Stage B is unproven.** The [SC5 ledger](../ultimate/ledger/FIN-SC5.md) records a proposed scoring method
and a closed G-HOLDOUT gate. There is no single pass percentage. The following evidence is needed before publication.

1. **Fix the pass marks in advance.** Under [SC7](../ultimate/FIN-00-RECEIPT.md#sc7-evaluation-gates-and-claims),
   accountable reviewers must agree error limits and redesign triggers for each proposed claim. The ledger
   gives no numerical limits. Hold publication until reviewers record the limits and show that the candidate meets them.
2. **Preserve the blind test.** Before final tuning, an isolated author freezes and hashes 120 fictional cases,
   category counts and scoring criteria. An independent check confirms that templates differ from development cases.
   A [separate Stage B evaluator](../ultimate/cards/FIN-SC5.md#evaluation), independent of author and builders,
   checks the seal before and after one read-only run and records the exact SC1–3 versions and candidate hash.
3. **Compare results with the agreed limits.** Record counts and denominators by category. Review missed requests,
   false alarms and exact highlights for consequential requests, legitimate messages and counterexamples.
   Describe ambiguous and out-of-scope cases separately. Review uncertainty, suggested actions, understanding
   of no-match results and privacy alongside the scores.
4. **Require all hard checks.** Tests must find no input sent out or saved by default. Every highlight must match
   the displayed source exactly. Block any assurance of safety, unreviewed consequential advice or unsafe
   automated action. Fix and retest every serious advice error. No tuning from sealed cases or automatic rerun.
   A new evaluation needs separate authority and a fresh independent pack for any new generalisation claim.

A pass alone would leave adult testing, content approval and Ben’s release decision outstanding.

## How could someone report a missed case?

Propose **Report a missed case** beside the version details, using the [Trust corrections contact](../../app/trust/page.tsx)
at `/trust` (support email, or the contact on `/privacy` if absent). Confirm the route and who will monitor it
before inviting reports. This would be feedback on the checker, separate from incident reporting.

Ask for the version, broad request type, what the checker showed and what was missing or wrongly highlighted.
For example, “It highlighted a warning as a request.” Never attach input automatically or ask for an original
message, screenshot, link, code, personal details or child material. Keep reports out of public issues.

## How could publication be abused?

- **Gaming the rules.** Scammers could test variations against a public copy. Use fresh fictional challenge cases,
  keep the independent test sealed and check that a silent result never reassures the reader.
- **Manipulating reports.** Repeated false reports could pressure editors to weaken a rule. Reproduce the issue
  privately with invented text, check the cited guidance and require independent review before changing anything.
  Add confirmed examples to development tests only.
- **Misleading copies.** A modified checker could look official or use stale advice. Identify the reviewed version
  and date. Follow the [corrections process](CORRECTIONS.md) to correct or withdraw published advice and log the
  change at `/trust/corrections` without exposing the report. A withdrawal cannot recall third-party copies.
