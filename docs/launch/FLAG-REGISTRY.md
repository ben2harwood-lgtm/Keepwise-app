# KeepWise release flags

**Live charging is closed. The scam checker stays closed, including preview.** This is an inventory for release review. No row grants permission. Defaults describe this checkout with optional settings absent, before any deployment overrides.

- [Builds and access](#builds-and-access) · [Availability](#availability) · [Money](#money) · [Email and data](#email-and-data) · [Routes](#routes) · [Capabilities](#capabilities)
- Ben gives the release-specific go. The owner supplies evidence on the exact candidate, including closed paths and rollback. Follow [lane ownership and review tiers](../LANES.md). **T2** means independent Tier 2 review by a different model. Child-facing material needs the relevant safeguarding and audience checks. Emergency wording always needs the separate human check in LANES.
- PR numbers identify related work in Keepwise-app. **Base** means present at the public import `757114f` with no individual introducing PR in this history. FIN codes identify the build thread's [owning cards](../ultimate/FINISH-INDEX.md). Release owns the route decision where a legacy feature has no named lane. Confirm a feature owner before reviving it.
- For each flag change, update the seven cells in the same PR. [The test](../../tests/flag-registry.test.ts) compares first-column keys in both directions, including duplicates. It reads source and manifest metadata without requesting a page. Run `npx vitest run --maxWorkers=1 --minWorkers=1 tests/flag-registry.test.ts`. Review defaults, ownership, checks and approvals by hand.

## Builds and access

[Next config](../../next.config.mjs) rejects explicit R0 or R1 builds combined with preview, study or all-routes QA. [Middleware](../../middleware.ts) checks store-app restrictions first. Preview bypasses the route lists. Otherwise R0 filters to [free paths](../../lib/release.ts) before the [ordinary list](../../lib/launch.ts) and its exceptions. A reachable page can still require sign-in, membership or another gate.

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `KEEPWISE_RELEASE` | Unset, ordinary list | Build selector. R0 narrows to free pages and hides sales. R1 uses the ordinary list | S2 / Team 1 | #159, #165, #171 | Follow the [R0 card](../release/R0-FREE-SITE.md), verify links, denials, monitoring and rollback. Removing R0 widens access. R1 also needs the money checks | Ben per release, independent checkers |
| `LAUNCH_ALL` | Off | All-routes QA and eligible draft capability imports. Requires build and runtime agreement | S2 / Build thread | Base, #165 | Keep absent on releases. Check closed routes and ordinary compiled imports. Broad QA can expose drafts, so do not use for checker work | Ben only, no public use |
| `KEEPWISE_PREVIEW` | Off | Build for browsing unpublished routes with labels hidden. Does not compile dark capabilities by itself | S2 / Team 7 | #23, #165, #171 | Isolate from releases. Check banner, robots and noindex headers, disabled Stripe and sign-in email, no real data | Ben for private preview only |
| `KEEPWISE_STUDY` | Off | Adds the course subtree for invited families | Team 8 / S2 | #29, #165 | Separate study site, isolated auth, test billing only, noindex and no other new routes. Check study protocol and current offer before use | Ben and study owner, no public go |
| `LIBRARY_PREVIEW` | Off | Bypasses library entitlement outside production | Team 2 | Base | Local synthetic data only. Confirm production refuses the bypass and signed-out deep links | No hosted use |
| `ADMIN_LOCAL` | Off | Local block publishing desk when reachable | Build thread / S2 | Base | Keep off hosts. Verify production and hosted-runtime refusals in [admin gate](../../lib/blocks/admin-gate.ts) | Local editorial owner only |
| `PLAN_GENERATION_PAUSED` | Pause off | Stops block-plan delivery. The root file of the same name also pauses it | Build thread / S2 | Base | Exercise [pause and recovery](../../lib/blocks/pause.ts), check both sources before resuming | Release owner, Ben for public resumption |
| `--checker-live` | Absent, false | Mobile share handoff to /library/check. [Configure](../../mobile/scripts/configure.mjs) mirrors it to KW_CHECKER_LIVE, KWCheckerLive and keepwise_checker_live | Team 13 / Team 5 | #44, #54, #75 | Keep false. Requires a separately approved live web checker, real-device privacy and share checks, and [store holds](../mobile/RELEASE.md) cleared | Ben + T2 |

## Availability

The [marketing display](../../components/marketing/served.ts) checks [shared product labels](../../components/marketing/product.ts), held claims and served destinations. These named settings control what can be advertised. They cannot open a route. Individual roadmap copy has no release authority. Search also stays held. [The sitemap](../../app/sitemap.ts) receives a null approved origin and [robots](../../app/robots.ts) disallows crawling. Ben must approve the canonical host and free-page scope separately (#195).

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `availability.checkMessage` | planned | Message check listing | Team 7 / Team 5 | #171, #192 | Keep preview closed. Require independent checker evidence, approved claims and a released destination | Ben + T2 |
| `publication.release` | null | Rules and advice for the isolated checker | Team 5 / FIN-SC3 | Base, #192 | Verify publication versions, independent sealed evaluation and privacy. No preview | Ben + T2 + independent evaluator |
| `availability.householdRadar` | planned | Household radar listing | Team 7 / Build thread | #171 | Verify published issues, corrections, private matching and member destination separately from email | Ben + T2 |
| `availability.pact` | planned | Family Pact listing | Team 7 / Team 6 | #98, #171 | Check child-facing review and release of /family-pact before advertising | Ben + safeguarding |
| `availability.course` | planned | Family course listing | Team 7 / Team 8 | #171, #199 | Preserve the claim hold until independent assessment and ordinary release. Study access is insufficient | Ben + safeguarding |

## Money

See [subscription holds](SUBSCRIPTIONS.md), [pricing](../../lib/pricing.ts), [Stripe configuration](../../lib/billing/fulfilment.ts) and [checkout](../../lib/checkout.ts). Seller readiness, authentication, provider credentials, price validation, wording and timing checks still apply. Verify the page **and** POST. Before live charging, complete the readiness review, approved terms, provider and privacy evidence, migrations and hosted test-clock walks through payment, delivery, renewal, cancellation, failure and refund.

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `SUBSCRIPTION_BILLING_READY` | Code false | Gates live checkout and gifts. Gift purchase stays closed even in test mode | Team 2 | #87, #122, #198 | Separate reviewed change after the 8 January readiness review and hosted evidence above. Prove gift lock, redemption and refund separately | Ben + T2 |
| `BILLING_MODE` | Off if missing or invalid | Stripe test or live adapter with matching key, webhook and system price. Cannot lift the live hold | Team 2 | #11, #78, #198 | Isolate modes, verify signatures, replay handling and all hosted walks above | Ben + T2 |
| `LOCAL_BILLING` | Off | Non-production fake payments | Team 2 | Base | Loopback stack, local service key and explicit off billing mode only. Verify production denial | No hosted use |
| `PLUS_ON_SALE` | Off | New Family Plus offers with the two-tier variant | Team 2 | #131, #137, #142 | Prove separate household year, handover instructions and school kit. Check hidden-plan refusals. [Upgrade](../../lib/billing/upgrade.ts) is separately test-only, including credit and refund checks in #203 | Ben + T2 |
| `PRICING_VARIANT` | two-tier | Family-only comparison suppresses Plus even with the offer flag. Existing receipts retain their plan | Team 2 | #137 | Match build and runtime, verify both displays and submitted plans, keep live charging closed | Ben + T2 |
| `STRIPE_PRICE_SYSTEM` | Unset | Required system price for the adapter and yearly Family | Team 2 | #131, #137 | Verify test price identity, GBP 99 yearly, receipt and renewal | Ben + T2 |
| `STRIPE_PRICE_MONTH` | Unset | Monthly Family checkout price | Team 2 | #131, #137 | Verify GBP 11 monthly, short months and reminder timing | Ben + T2 |
| `STRIPE_PRICE_PLUS_YEAR` | Unset | Annual Plus checkout and test upgrade price | Team 2 | #131, #142 | Verify GBP 199 annual only, offer gate, upgrade credit and recovery | Ben + T2 |
| `STRIPE_PRICE_GIFT` | Unset | One-off gift price behind the gift hold | Team 2 | #87 | Verify one-off configuration, no renewal and locked gift lifecycle | Ben + T2 |
| `MEMBERSHIP_ACCESS_DAYS` | Unset, no legacy expiry | 1–9999 whole days limit legacy access and admit the stay-current route | Team 2 | Base, #82 | Reconcile [legacy access](../../lib/membership.ts), renewal window, refund and retention cover before changing existing access | Ben + T2 |
| `STRIPE_PRICE_MEMBERSHIP` | Unset | Legacy renewal price override. Falls back to system price only with a valid access period | Team 2 | Base | Check legacy price binding and eligibility. Keep separate from recurring subscriptions | Ben + T2 |

## Email and data

See the [notices runbook](../notices/NOTICES.md), [sender](../../lib/notices/provider.ts), [retention route](../../app/api/ops/retention/route.ts) and [sharing decision](../../lib/sync/switch.ts). Secret names below gate entire endpoints or opt-ins. Never record values here.

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `NOTICES_SENDER` | Unset | Local outbox outside production or configured Resend sender | Team 12 | #40, #79 | Validate sender, reply address, API and webhook settings. Verify domain, approved inbox delivery, bounce and recovery | Team 12, Ben + T2 before real mail |
| `NOTICES_JOB_SECRET` | Unset, 404 | Authenticated job for notices, confirmation retries and cancellation recovery | Team 12 / Team 2 | #40, #79, #170 | At least 32 characters, dry run first, verify schedules, duplicate prevention, deadline alerts and recovery | Ben + T2 |
| `NOTICES_TOKEN_SECRET` | Unset | Signed unsubscribe links and opt-in readiness with a sender | Team 12 | #40, #160 | At least 32 characters. Test changed tokens, opt-in, one-click stop and suppression | Ben + T2 |
| `RESEND_WEBHOOK_SECRET` | Unset, 404 | Signed delivery events and sender readiness | Team 12 / Team 2 | #79, #198 | Test invalid signatures, early events, sent vs delivered, bounced, replay and access timing | Ben + T2 |
| `RADAR_ISSUES` | Empty | A valid current issue permits weekly mail to existing opt-ins. New sign-ups remain blocked separately | Teams 6 and 12 | #40, #160 | Named editor, cover, next sourced issue, opt-in and unsubscribe walk. Separate notices review before restoring sign-up | Ben + T2 |
| `RETENTION_JOB_SECRET` | Unset, 404 | Authenticated retention dry run | Team 2 | #47, #60, #82 | At least 32 characters. Verify privacy wording, migrations, protected memberships and dry-run counts | Ben + T2 |
| `RETENTION_ERASE` | Off | Erasure requests with the job secret and erase mode. Also changes privacy wording | Team 2 | #47, #76, #82 | Hosted deletion rehearsal including auth-only records, legacy and shared cover, then monthly schedule together with the switch | Ben + T2 |
| `SYNC_PAUSED` | Off | Leave-only API and continued disclosure after sharing closes. Cannot override a live route, R0 or preview | Team 4 / Team 2 | #38, #76, #83 | Verify leave, denial of other actions, no inherited access, retention and disclosure on both browsers | Ben + T2 |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Unset | Optional external script only when /api/events is listed. First-party visits use the route gate alone | Team 1 / S2 | Base | Review [analytics](../../components/Analytics.tsx), privacy, network traffic and absence of events on held pages | Ben + T2 |
| `PRIVACY_VERIFICATION` | Incomplete | Reviewed [provider record](../../lib/privacy-verification.ts) contributes to removing the privacy draft label | Team 2 | #27, #124, #207 | Verify all fields, actual hosting, retention and transfers, seller and ICO details in a reviewed PR | Ben + T2 |

## Routes

Each key is a page or handler outside the ordinary launch list, including its exact-match restrictions. These rows describe **list decisions**. Brackets denote a route template. The test samples a slug to check prefix coverage. R0 is more restrictive and has a [separate complete list](../release/R0-FREE-SITE.md). A listing change must check both lists, links, deep links and access controls. A closed page does not prove every related endpoint is closed.

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `/account/delete` | Off | Account deletion page | Team 2 / Team 13 | #194, #197 | Test identity, active payments, retry and signed-out receipt. The web POST under /auth has separate guards. Keep both blocked in store apps | Ben + T2 |
| `/admin/blocks` | Off | Publishing desk | Build thread | Base | Keep private and require ADMIN_LOCAL | Local only |
| `/api/check/echo` | Off | Freshness check for DNS tests | Team 9 | Base | Verify fixed challenge, no caching and real-device evidence | Ben + T2 |
| `/api/concierge` | Off | Legacy enquiry handler | S2 / Team 2 | Base | Service retired. Keep closed pending a new offer and data review | Ben + T2 |
| `/api/events` | Off | First-party visit and funnel events | Team 1 | Base | Audit payloads, retention, consent and privacy wording. Verify no child data | Ben + T2 |
| `/api/quiz` | Off | Empty request only, email unavailable | S2 / Team 12 | Base | Keep closed pending an approved purpose, sender and consent flow | Ben + T2 |
| `/api/schools` | Off | School enquiries | S2 / Team 2 | Base | Verify adult-only fields, storage, deletion and follow-up | Ben + T2 |
| `/api/set-up-check/reference` | Off | Browser check reference requests | Team 9 | #43 | Release with browser-check only after [device walks and privacy review](../device-checks/KW162-SPIKE.md) | Ben + T2 |
| `/api/sync` | Off | Encrypted sharing, shared access and disclosures via syncLive() | Team 4 / Team 2 | #38, #76, #82, #83 | Resolve [sharing holds](SUBSCRIPTIONS.md), apply cover and follow-up migrations, rehearse hosted deletion, test two browsers, private edits, restore, recycled IDs, leave and pause | Ben + safeguarding + T2 |
| `/checkout/stay-current` | Off | One-off renewal page via MEMBERSHIP_ACCESS_DAYS | Team 2 | Base | Check expiry, renewal window and POST independently. Live hold still applies | Ben + T2 |
| `/concierge` | Off | Retired-service notice | S2 / Team 2 | Base | Check current offer, links and no enquiry collection | Ben + T2 |
| `/course` | Off | Family course and progress | Team 8 | #29, #98, #165 | Study exception only. Require [independent assessment](../content/course/assessment.md) across audiences, child review and opt-in progress checks | Ben + safeguarding + T2 |
| `/course/[session]` | Off | Session player | Team 8 | #21, #128, #187 | Course checks, age routes, progress and keyboard walk | Ben + safeguarding + T2 |
| `/course/[session]/paper` | Off | Printable sessions | Team 8 | #21, #128 | Course checks and paper parity | Ben + safeguarding |
| `/course/record` | Off | Printable progress record | Team 8 | #21 | Course checks, anonymous print and no persistence | Ben + safeguarding |
| `/course/the-voice-and-the-ask` | Off | First session | Team 8 | #29, #165 | Course checks, independent-call exercise and age variants | Ben + safeguarding |
| `/course/the-voice-and-the-ask/paper` | Off | First session on paper | Team 8 | #29, #165 | Course checks and print parity | Ben + safeguarding |
| `/family-pact` | Off | Family AI and Trust Pact | Team 6 | #6, #98, #165 | Child-facing review, print and family walk | Ben + safeguarding |
| `/for-schools` | Off | School offer and enquiry form | S2 / Team 2 | Base | Approve scope, claims and linked data path | Ben + T2 |
| `/for-schools/family-challenge` | Off | Family week printable activities | S2 / Content | #67 | Verify each destination, child-facing instructions and print | Ben + safeguarding |
| `/library/academy` | Off | Academy home | Team 11 | #39, #98, #199 | Separate Academy reviews by audience. Course evidence cannot substitute | Ben + safeguarding + T2 |
| `/library/academy/[track]` | Off | Age tracks | Team 11 | #39, #165 | Academy checks and age routing | Ben + safeguarding + T2 |
| `/library/academy/[track]/[activity]` | Off | Academy activities | Team 11 | #39, #165 | Academy checks, progress isolation and access | Ben + safeguarding + T2 |
| `/library/age/[band]` | Off | Age-band guidance | Team 8 / Build thread | Base | Reviewed age variants, source checks and member guard | Ben + safeguarding |
| `/library/conversations` | Off | Conversation library | Build thread | Base | Verify approved scripts and member guard | Ben + safeguarding |
| `/library/downloads` | Off | Guidance media | Build thread | Base | Verify rights, transcripts, current versions and access | Ben + content owner |
| `/library/family-agreement` | Off | Standalone agreement builder | Build thread | Base | Check printable agreement, child privacy and other entry points | Ben + safeguarding |
| `/library/playbooks/[slug]` | Off | Incident playbooks | Team 8 / Build thread | Base | Per-topic clearance, official sources, emergency sign-off and access walk | Ben + safeguarding |
| `/library/start` | Off | Worked example plan | Build thread | Base | Check sample labelling, published blocks, pause and member guard | Ben + content owner |
| `/library/whats-changed` | Off | Member guide corrections | Team 8 | #119, #133, #164 | Check correction history, empty state and member access. Distinct from /library/whats-changing | Ben + T2 |
| `/library/x/[feature]` | Off | Capability shell | Build thread / Team 1 | Base | Allow only approved slugs, verify compiled selection, membership and denial of drafts | Ben + relevant reviewer |
| `/quiz` | Off | Readiness check | S2 | Base, #137 | Review questions, results, offer and disabled email | Ben + T2 |
| `/research` | Off | Research index | Research library | #72 | Check evidence, approved links, sitemap and sensitive-topic exclusions | Ben + content owner |
| `/research/[slug]` | Off | Individual research digests | Research library | #72 | Per-claim source review and safeguarding for sensitive topics | Ben + content owner |
| `/skins` | Off | Internal design index | S2 / Style | Base | Keep internal, exclude draft claims | No public use |
| `/skins/[skin]` | Off | Individual design previews | S2 / Style | Base | Keep internal and out of indexing | No public use |
| `/skins/assets/[...assetPath]` | Off | Design preview assets | S2 / Style | Base | Keep internal and verify asset boundaries | No public use |

## Capabilities

`release:<slug>` means the **release** field in `features/<slug>/manifest.ts`. For every row, verify the owning card's acceptance criteria, source IDs, dependencies, suitable content approval (`reviewStatus` published), reviewed release change, ordinary build inclusion, member access and exact route. [Build selection](../../features/_shell/generate-index.mjs) and [catalogue visibility](../../features/_shell/catalogue.ts) exclude held and withdrawn entries even in QA. [Demo availability](../../features/ultimate-demo/availability.ts) reports content, build and route separately. A manifest may describe only a partial implementation.

The checks below are additional prompts for the release reviewer. Use T2 for any sensitive scope under LANES even where the table names only the publication approver. For the checker, the [isolated publication](../../features/request-check/isolated/publication.ts) is also null. A version-matched reviewed bundle, independent sealed evaluation, privacy evidence and Ben's separate decision are outstanding. Keep preview closed.

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `release:academy-missions` | dark | KW051 Learning missions | Team 11 / FIN-L3 | Base, #39, #199 | Test mission progress and a different return example | Ben + safeguarding + T2 |
| `release:academy-roles` | dark | KW050 Choose a learning session | Team 11 / FIN-L4 | Base, #39, #199 | Verify participant roles and accessibility | Ben + safeguarding + T2 |
| `release:accessible-lesson-formats` | dark | KW052 Accessible lesson formats | FIN-H10-FORMATS | Base | Match transcript, print and easy-reading variants | Ben + content owner |
| `release:account-guidance` | dark | KW032 Sign-in and account readiness | FIN-H4 | Base | Check recovery rehearsal stores no credentials | Ben + T2 |
| `release:advice-corrections` | dark | KW080 Corrections and withdrawals | FIN-H9-CORRECTIONS | Base | Rehearse withdrawal and version replacement | Ben + content owner |
| `release:ai-at-home` | dark | KW085 AI at home and school | FIN-H7 | Base | Check age variants and school-rule examples | Ben + safeguarding |
| `release:ai-companion-boundaries` | dark | KW117 AI companion boundaries | FIN-H16-COMPANION | Base | Review sensitive conversations and exit steps | Ben + safeguarding |
| `release:ai-memory-planner` | dark | KW116 AI memory and disclosure planner | FIN-H16 | Base | Separate memory, history and disclosure choices | Ben + content owner |
| `release:ai-permission-lab` | dark | KW115 AI agent permission lab | FIN-T10 | Base | Validate fictional permission boundaries | Ben + content owner |
| `release:ask-trusted-person` | dark | KW069 Ask a trusted person | FIN-H11-EXPORT | Base | Inspect the exported request for private details | Ben + content owner |
| `release:backup-restore-drill` | dark | KW108 Backup restore drill | FIN-T4 | Base | Rehearse restore with a disposable file | Ben + content owner |
| `release:browser-check` | dark | KW029 Browser set-up check | Team 9 | #43, #199 | Filter on, off and broken on real devices, adult walks, reference endpoint and privacy notice | Ben + T2 |
| `release:calendar-reminders` | dark | KW134 Calendar reminders | FIN-T16 | Base | Check calendar dates and exported details | Ben + content owner |
| `release:combined-clues` | dark | KW114 When clues add up | FIN-T8-CLUES | Base | Validate fictional posts and combined disclosures | Ben + safeguarding |
| `release:compatibility-planner` | dark | KW111 Compatibility and device support | FIN-T12 | Base | Verify dated support limits and assumptions | Ben + T2 |
| `release:contact-move` | dark | KW109 Phone number and email move planner | FIN-H13 | Base | Rehearse interrupted moves and recovery | Ben + T2 |
| `release:continuity-pack` | dark | KW123 Household continuity pack | FIN-H13-CONTINUITY | Base | Check handover consent and printed details | Ben + content owner |
| `release:creator-studio` | dark | KW118 Creator Studio | FIN-H17 | Base | Verify audience choice and exported copy | Ben + safeguarding |
| `release:device-handover` | dark | KW110 Device Handover Studio | FIN-H14 | Base | Test owner and recipient checklists separately | Ben + T2 |
| `release:dns-check` | dark | KW027 Set-up check | Team 9 | Base, #199 | Real Mac evidence, stale and unsupported files, adult walks | Ben + T2 |
| `release:event-review` | dark | KW083 Review after a change | FIN-H9-BRIEFING | Base | Test change selection and dated rechecks | Ben + content owner |
| `release:evidence-workspace` | dark | KW019 Evidence workspace | FIN-T7 | Base | Verify local file handling, evidence limits and unsupported media | Ben + T2 |
| `release:first-earnings-lab` | dark | KW119 First Earnings Lab | FIN-H17-EARNINGS | Base | Review fictional work and payment scenarios | Ben + safeguarding |
| `release:first-session` | dark | KW135 Make a first action card | FIN-H18 | Base | Check action and revisit date survive return | Ben + content owner |
| `release:help-handshake` | dark | KW124 Help Handshake | FIN-H11-HANDSHAKE | Base | Review trusted-adult response and fallback | Ben + safeguarding |
| `release:help-without-taking-over` | dark | KW070 Help without taking over | FIN-H11-GUIDANCE | Base | Preserve consent and control in paired walk | Ben + content owner |
| `release:household-briefing` | dark | KW081 Your household briefing | FIN-H9-BRIEFING | Base | Verify relevance, source dates and withdrawals | Ben + content owner |
| `release:household-changes` | dark | KW079 Changes that affect your household | FIN-H9-ROUTING | Base | Check local matching and withdrawn notices | Ben + content owner |
| `release:household-coordination` | dark | KW061 Household coordination | FIN-H2 | Base | Verify roles and access after household changes | Ben + T2 |
| `release:household-data` | dark | KW006 Household browser data | FIN-SHELL | Base | Test export, invalid restore, clearing and sign-out | Ben + content owner |
| `release:household-home` | dark | KW001 Your family plan | FIN-H1 | Base | Check next actions, member isolation and saved choices | Ben + T2 |
| `release:household-maintenance` | dark | KW126 Household maintenance session | FIN-H15 | Base | Rehearse return visit and review scheduling | Ben + T2 |
| `release:independence-ladder` | dark | KW047 Independence Ladder | FIN-H11-TRIAL | Base | Check age suitability and reversible steps | Ben + safeguarding |
| `release:lesson-player` | dark | KW049 Academy lesson preview | Team 11 / FIN-L1 | Base, #39, #199 | Verify approved lessons and reading formats | Ben + safeguarding + T2 |
| `release:library-search` | dark | KW133 Find it | FIN-T15 | Base | Check unavailable and withdrawn results stay hidden | Ben + content owner |
| `release:link-and-qr` | dark | KW009 Link and QR preview | FIN-T2 | Base | Verify local decoding without opening destinations | Ben + T2 |
| `release:low-data-resume` | dark | KW096 Use less data and resume | FIN-H10 | Base | Test interrupted sessions and account changes | Ben + content owner |
| `release:my-way` | dark | KW132 My Way to Do It | FIN-H10 | Base | Keyboard, zoom and support-choice walk | Ben + T2 |
| `release:offline-household-pack` | dark | KW094 Offline household pack | FIN-H10-PACK | Base | Check public-only contents, dates and offline emergency wording | Ben + content owner |
| `release:photo-cleaner` | dark | KW037 Photo detail cleaner | FIN-T1 | Base | Verify local editing, metadata and output preview | Ben + T2 |
| `release:platform-guides` | dark | KW043 Devices, games and app guides | FIN-H6 | Base | Check dated versions and unsupported platforms | Ben + content owner |
| `release:portable-household-pack` | dark | KW128 Portable household pack | FIN-T13 | Base | Test transfer, consent and conflicting imports | Ben + T2 |
| `release:practice-before-freedom` | dark | KW125 Practice Before Freedom | FIN-H11-TRIAL | Base | Review trial limits and stop conditions | Ben + safeguarding |
| `release:privacy-export` | dark | KW113 Prepare a photo copy | FIN-T8 | Base | Inspect exported copy for identifying details | Ben + T2 |
| `release:privacy-review` | dark | KW040 Review privacy settings | FIN-H8 | Base | Check account authority and platform versions | Ben + content owner |
| `release:prompt-privacy` | dark | KW022 Prompt privacy check | FIN-T6 | Base | Verify local processing and disclosure examples | Ben + T2 |
| `release:provider-health` | dark | KW084 Provider connection and cost | FIN-H9-COVERAGE | Base | Verify dated evidence and missing-report fallback | Ben + content owner |
| `release:real-cost-lab` | dark | KW120 Real Cost Lab | FIN-T5 | Base | Check fictional costs and cancellation examples | Ben + safeguarding + T2 |
| `release:recovery-map` | dark | KW107 Recovery and access map | FIN-T3 | Base | Check dependency failures and absence of secrets | Ben + T2 |
| `release:request-check` | dark | KW007 Check a request in a message | Team 5 / FIN-SC3 | Base, #192 | Keep preview closed. Require isolated publication, sealed evaluation and independent review | Ben + T2 + independent evaluator |
| `release:request-workflows` | dark | KW012 Check a request | FIN-H3 | Base | Check independent contact routes and no transmission | Ben + T2 |
| `release:settings-practice` | dark | KW129 Settings practice | FIN-T14 | Base | Verify fictional settings and age-specific decisions | Ben + safeguarding |
| `release:setup-coverage` | dark | KW082 Version and coverage notices | FIN-H9-COVERAGE | Base | Test stale guidance and gaps in coverage | Ben + content owner |
| `release:shared-device-hand-back` | dark | KW121 Shared-device hand-back | FIN-T11 | Base | Check session clearing between users | Ben + content owner |
| `release:simple-adult-view` | dark | KW067 Simple view | FIN-H10 | Base | Adult walk with larger controls and zoom | Ben + content owner |
| `release:simulation-player` | dark | KW058 Academy practice preview | Team 11 / FIN-L2 | Base, #39, #199 | Check co-play, answer feedback and progress privacy | Ben + safeguarding + T2 |
| `release:situation-help` | dark | KW072 Help by situation | FIN-H5 | Base | Recheck official destinations and emergency wording | Ben + safeguarding |
| `release:supportive-conversation` | dark | KW048 Supportive conversation builder | FIN-H11 | Base | Review opening and follow-up by audience | Ben + safeguarding |
| `release:ultimate-demo` | dark | KW002 Try a sample family plan | FIN-H12 | Base | Use fictional data and verify availability against real routes | Ben + content owner |
| `release:who-can-see-this` | dark | KW131 Who can see this? | FIN-T9 | Base | Test audience mismatches without real sharing | Ben + content owner |
