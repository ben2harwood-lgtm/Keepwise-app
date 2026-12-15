# Editorial calendar

Each week, run the report and assign checks due in the next fortnight. Start with overdue items. Bring a check forward if a source changes or a reader flags a problem.

Run the read-only report from the repository root with Node 24. The first command uses today's UTC date. The second evaluates the current files against a chosen day.

```sh
node scripts/content/stale-report.mjs
node scripts/content/stale-report.mjs 2026-12-13
```

## Editorial capacity and currency

Use the **Exposed articles** total to plan work for the ordinary release lists. It counts a platform article once even when its summary appears on a public app page and its body is in the member library. Check both copies. A separate free guide with the same slug has its own row. The group totals and final annual figure also include off-list articles. These are route checks against the checkout, with no deployment or access check.

**Team 8 Content** owns the review queue. Assign a named editor before relying on capacity. Include first reviews for every `UNKNOWN` item and time for corrections in addition to the annual projection. Ben still needs to confirm staffing and cover. If the team cannot cover an item, flag it to Ben for a scope decision before further exposure.

**Evidence** counts source links with valid consultation dates on or before the chosen day. Attributions alone give no consultation date. A missing, invalid or future article date leaves the schedule unknown. Neither a consultation nor an edit proves that someone checked every step. The report flags open rechecks and failed fetches from the current watcher files, even on upcoming rows. A quiet or absent watcher run provides no assurance.

**Withdrawal** follows the [Team 10 corrections process](../trust/CORRECTIONS.md). Investigate overdue items, evidence gaps, watcher flags and reader reports. If advice is unsupported and there is no sourced correction, withdraw the affected step or article through a reviewed change, including any public summary. The row highlights what to look for by guide kind. Log published corrections and withdrawals with Team 10. The report changes no pages or release settings.

## Work to schedule on 13 December 2026

| When | Work | Items |
| --- | --- | ---: |
| Overdue since August | Member AI articles | 5 |
| Overdue since September | Member setup and scam articles | 11 |
| By 17 December | Family articles dated 20 June | 13 |
| By 18 December | Family articles dated 21 June | 7 |
| 9–10 February 2027 | First free guide reviews, starting with `ai-companions` and `nudify-apps` | 5 |
| 7–13 March 2027 | Public setup and scam guides plus December platform updates | 35 |
| 1–11 June 2027 | Family guides and member articles updated in December | 12 |

These are the next deadlines for the 37 public guides and 51 member MDX articles. Of the 16 overdue member articles, ten also supply public app summaries. Rerun the report after each round to pick up repeat checks.

**Annual workload** for 13 December 2026 through 12 December 2027 is 337 checks, split between 146 public and 191 member checks. The projection counts one catch-up today per overdue article, then repeats at the full window. Other checks start on the due date. It counts no missed cycles retrospectively.

The **31 additional [member app guides](../../lib/member/data/app-guides.json)** record when someone consulted a provider page but have no `updatedAt`. The report lists these as `UNKNOWN` and excludes them from the projection. Arrange a first review with the catalogue owner.

## The 11 June-dated platform and age-band articles

Ten platform articles are overdue. The 17–18 pack is still within its window on 13 December.

| Member article | updatedAt | Days | Next due | Status on 13 December |
| --- | --- | ---: | --- | --- |
| [AI chatbots](../../content/platforms/ai-chatbots.mdx) | 2026-06-21 | 60 | 2026-08-20 | Overdue |
| [Apple Screen Time](../../content/platforms/apple-screen-time.mdx) | 2026-06-20 | 90 | 2026-09-18 | Overdue |
| [Fortnite](../../content/platforms/fortnite.mdx) | 2026-06-20 | 90 | 2026-09-18 | Overdue |
| [Google Family Link](../../content/platforms/google-family-link.mdx) | 2026-06-20 | 90 | 2026-09-18 | Overdue |
| [Roblox](../../content/platforms/roblox.mdx) | 2026-06-20 | 90 | 2026-09-18 | Overdue |
| [Broadband router](../../content/platforms/broadband-router.mdx) | 2026-06-21 | 90 | 2026-09-19 | Overdue |
| [Game consoles](../../content/platforms/game-consoles.mdx) | 2026-06-21 | 90 | 2026-09-19 | Overdue |
| [Minecraft](../../content/platforms/minecraft.mdx) | 2026-06-21 | 90 | 2026-09-19 | Overdue |
| [School devices](../../content/platforms/school-devices.mdx) | 2026-06-21 | 90 | 2026-09-19 | Overdue |
| [Steam](../../content/platforms/steam.mdx) | 2026-06-21 | 90 | 2026-09-19 | Overdue |
| [Ages 17–18](../../content/agebands/17-18.mdx) | 2026-06-20 | 180 | 2026-12-17 | Upcoming |

Across the whole library, **36** member files still carry June dates. The other 25 are 17 playbooks, six modules, the conversation library and the currency update. The report includes them all.

## How to check an article

1. Open the source pages and compare each instruction and claim with the current advice. Record changes and unresolved points in the [guide QA log](guides-qa-2026-12.md) or the member article's review record.
2. Correct the text and links where needed. Only advance `updatedAt` after completing the check. A file edit or an automated link check alone does not count.
3. Rerun the report and confirm the new deadline. A missing or invalid date needs investigation.

The report uses the [Trust Centre windows](../../lib/trust/freshness.ts). Add 60 calendar days for AI, 90 for Setup or Scam and 180 for Family. An item is due on that day and overdue from the following day.

Public guides use their declared `kind`. Member MDX files lack that field, so the report applies these rules in order. Topics `ai` or `ai-*` take AI, `scams` or `fraud` take Scam, platforms and the `setup` topic take Setup, and the remaining articles take Family. Additional app guides use AI for the AI category and Setup otherwise.
