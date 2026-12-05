# KeepWise Ultimate capability crosswalk

Source baseline `4c14f9246fe6270a8f95ad56aff39ea6c4f1d3e2` on `main`. Scope and job IDs follow the amended 27 November 2026 plan.

Built means the baseline implements the full amended capability in the stated scope. Part-built means a narrower implementation or planned workflow content is available for reuse. Missing means the intended mechanism is absent from the inspected baseline. A source in a Missing row is a reuse lead. The classifications come from source inspection. Runtime, device, provider, editorial and release evidence remain separate.

Of 136 capabilities, 0 meet their complete amended scope in this inspection, 83 are part-built and 53 lack the intended mechanism. Existing narrower work is credited below. Every new customer release requires G-RELEASE. G-REVIEWER applies to the sensitive topics and variants named in the plan.

The four parked branches remain separate from this baseline. ULT-M1 owns reconciliation after switch-on.

- KW-ERASE at `831bfe3ed6caddb67c474f0e65b1801dad90e88d`
- KW-EMAILS at `de246add07e0c9e1e4301d7ab8f5954d03e773bd`
- KW-CONVERGE at `bb94bb67c91914963949b522b8837051cfa4fbb8`
- KW-RENEW-REHEARSAL at `613c438032ecfec64da2533933888e27746fb2ae`

The existing lockfile is tracked at the baseline. The root dependencies and development dependencies match the manifest.

## Household home and plan

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW001 Personal family programme | Part-built | [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts), [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx) | ULT-H1. Extend the first-phone plan with editable, explainable multi-topic actions and unsupported needs. |
| KW002 Next-action home | Part-built | [`app/library/page.tsx`](../../app/library/page.tsx), [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx) | ULT-H1. Choose one useful next action from actual plans and progress, with relevant updates and optional practice. |
| KW003 Protection record | Part-built | [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts), [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx) | ULT-H1. Keep dated self-reported ticks; add actor, source version and labelled observations. |
| KW004 Private and shared spaces | Part-built | [`lib/auth/session.ts`](../../lib/auth/session.ts), [`lib/household/contracts.ts`](../../lib/household/contracts.ts), [`lib/member/browser.ts`](../../lib/member/browser.ts) | ULT-M3 and W22. Bind local choices to the signed-in adult after switch-on. Hold grants for separate privacy design. |
| KW005 Life-event programmes | Part-built | [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-H1. Reuse maintained first-phone, tablet and school components in distinct event programmes. |
| KW006 Data and account controls | Part-built | [`app/account/page.tsx`](../../app/account/page.tsx), [`app/api/account/export/route.ts`](../../app/api/account/export/route.ts), [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`lib/billing/refund.ts`](../../lib/billing/refund.ts) | ULT-M1 and ULT-M4. Reuse KW-ERASE after switch-on; complete retention and scoped export. Explicit sharing remains held. |

## Scams, transactions and requests

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW007 Message scam assistant | Missing | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx) | ULT-SC1–SC5. Reuse guidance as editorial input; build the deterministic local text checker. Release requires G-HOLDOUT and G-ADULTS. |
| KW008 Link reputation check | Missing | — | W47 held. Obtain a licensed threat signal and prove constrained requests, outage handling and an explicit unknown outcome. |
| KW009 QR decoder and destination preview | Missing | — | ULT-T2. Decode supported codes on device and show the inert destination or action before any deliberate use. |
| KW010 Lookalike-domain explainer | Missing | — | ULT-T2. Explain the supplied host and expected host with tested Unicode, subdomain and scheme handling. |
| KW011 Website and seller due-diligence helper | Part-built | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx), [`lib/ai-safety-scenarios.ts`](../../lib/ai-safety-scenarios.ts) | ULT-H3. Turn advice and fictional exercises into a structured seller check with independent routes and explicit unknowns. |
| KW012 Payment-request verification workflow | Missing | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx) | ULT-H3. Add a new-payee and changed-instructions workflow with independent confirmation. Keep transfers outside the tool. |
| KW013 Offer and advert checker | Part-built | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx), [`content/playbooks/crypto-finance.mdx`](../../content/playbooks/crypto-finance.mdx) | ULT-H3. Add decision paths for job, rental, shopping and investment claims with sourced checking routes. |
| KW014 Call-verification assistant | Missing | — | ULT-H3. Build an accessible callback workflow with a separately obtained contact route. |
| KW015 Catfishing and manipulation check | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`content/playbooks/grooming.mdx`](../../content/playbooks/grooming.mdx) | ULT-H3. Add a structured adult check for requests, pressure and inconsistencies. Hold sensitive content for G-REVIEWER. |
| KW016 Explain the result | Part-built | [`components/FirstPhonePlan.tsx`](../../components/FirstPhonePlan.tsx), [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts) | ULT-S4 with ULT-P5 and ULT-SC3. Extract the existing limitation pattern into a shared result with observations, unknowns and next steps. |

## AI, media and evidence

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW017 Content Credentials reader | Missing | — | ULT-T7. Add a bounded, local C2PA reader with distinct absent, invalid, unsupported and error states. |
| KW018 Source and context tracing | Part-built | [`content/playbooks/critical-thinking.mdx`](../../content/playbooks/critical-thinking.mdx), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-T7. Extend editorial source-check prompts with dated, supported context-tracing steps and explicit limits. |
| KW019 Claim corroboration workspace | Part-built | [`content/playbooks/critical-thinking.mdx`](../../content/playbooks/critical-thinking.mdx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-T7. Add an evidence worksheet for competing claims, primary sources and disagreements. |
| KW020 Deepfake analysis signal | Missing | — | W53 held. Require an independently evaluated signal for declared media types before any product claim. |
| KW021 AI-answer verification trainer | Part-built | [`lib/ai-safety-scenarios.ts`](../../lib/ai-safety-scenarios.ts), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-T7 plus academy practice. Reuse held scenario concepts and add unseen citation, date and calculation checks. |
| KW022 Prompt privacy check | Part-built | [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json), [`content/platforms/ai-chatbots.mdx`](../../content/platforms/ai-chatbots.mdx) | ULT-T6. Add deliberate local selection and editable privacy highlights to the existing private-context practice. |
| KW023 Family impersonation rehearsal | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-L2a and ULT-L2b with ULT-C04. Add an inert urgent-request rehearsal and a family checking output. |

## Devices and protection

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW024 Supported-device walkthroughs | Part-built | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts), [`content/platforms/game-consoles.mdx`](../../content/platforms/game-consoles.mdx) | ULT-H6. Extend only declared walkthroughs and record device, version, account type and observed test. |
| KW025 Settings troubleshooting | Part-built | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts), [`components/FirstPhonePlan.tsx`](../../components/FirstPhonePlan.tsx) | ULT-H6. Expose existing pairing limitations and extend menu and version alternatives where evidence exists. |
| KW026 Native parental-control connector | Missing | — | W49 held. Native actions need platform-specific permission, approval, evidence and revocation. |
| KW027 Control-status checks | Missing | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts) | ULT-P1–P5. Reuse the distinction between a dated tick and evidence; add the scoped system-DNS observation. Require G-MAC and G-ADULTS for release. |
| KW028 Protection-change notices | Missing | — | W49 held. Add consented, versioned observation and explicit stale/disconnected states after supported integration proof. |
| KW029 Filtering-provider connection | Part-built | [`content/platforms/broadband-router.mdx`](../../content/platforms/broadband-router.mdx), [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts) | ULT-P1–P5 for setup guidance and the Mac experiment. Require G-MAC and G-ADULTS. Keep native connector work under W49. |
| KW030 New-device and travel checklist | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-H6. Extend first-device preparation with recovery, backup and travel-specific actions and completion methods. |

## Accounts and identity

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW031 Adult breach alerts | Missing | — | W50 held. Requires licensed breach evidence, adult ownership checks and minimal notification data. |
| KW032 Breach-to-repair workflow | Missing | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx) | ULT-H4. Map supported exposure evidence to manual, source-backed repair tasks without assuming compromise. |
| KW033 Authentication setup | Part-built | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts) | ULT-H4. Extend existing account and passcode preparation with manager, passkey and multifactor instructions for supported services. |
| KW034 Recovery readiness planner | Part-built | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts), [`lib/member/data/tools.json`](../../lib/member/data/tools.json) | ULT-H4. Add local recovery-readiness tasks and pointers to secure storage without collecting secrets. |
| KW035 Account-permission review | Part-built | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H4. Extend app and device settings guidance into an adult connected-app, session and recovery review. |
| KW036 Identity restoration route | Missing | [`app/emergency/page.tsx`](../../app/emergency/page.tsx) | W52 held. Confirm official or contracted restoration routes by jurisdiction, scope, eligibility and availability. |

## Privacy and sharing

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW037 Photo metadata cleaner | Missing | [`content/playbooks/privacy-footprint.mdx`](../../content/playbooks/privacy-footprint.mdx) | ULT-T1. Add local photo metadata inspection and export, preserving the original and checking the output. |
| KW038 Local redaction tools | Missing | — | ULT-T1. Add manual crop and redaction with flattened local export and recoverability tests. |
| KW039 Sharing check | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-T1. Turn existing photo privacy practice into a deliberate pre-share checklist for audience, clues and permission. |
| KW040 Supported privacy-setting reviews | Part-built | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts), [`lib/catalogue.ts`](../../lib/catalogue.ts) | ULT-H8. Group visibility, contact, location and advert reviews by supported account type and version. |
| KW041 Digital footprint and removal planner | Part-built | [`content/playbooks/privacy-footprint.mdx`](../../content/playbooks/privacy-footprint.mdx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H8. Add a private own-exposure task list with current official removal routes and uncertain outcomes. |
| KW042 Connected-home privacy guide | Part-built | [`content/playbooks/room-by-room.mdx`](../../content/playbooks/room-by-room.mdx), [`content/platforms/broadband-router.mdx`](../../content/platforms/broadband-router.mdx) | ULT-H8. Extend household equipment guidance to declared camera, speaker and TV privacy settings. |

## Children, teens and supported independence

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW043 Platform safety catalogue | Part-built | [`lib/catalogue.ts`](../../lib/catalogue.ts), [`app/library/platforms/page.tsx`](../../app/library/platforms/page.tsx) | ULT-H6. Reuse the merged 50-guide catalogue. Populate separately sourced eligibility, contact and controls for supported profiles. |
| KW044 Before-you-allow-it comparison | Part-built | [`components/PlatformExplorer.tsx`](../../components/PlatformExplorer.tsx), [`lib/catalogue/chooser.ts`](../../lib/catalogue/chooser.ts), [`lib/member/data/tools.json`](../../lib/member/data/tools.json) | ULT-H6. Reuse comparison and new-app decision tools. Add dated comparable facts and an explicit rule-change preview. |
| KW045 Gaming and spending setup | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`content/platforms/game-consoles.mdx`](../../content/platforms/game-consoles.mdx), [`content/playbooks/gambling-loot-boxes.mdx`](../../content/playbooks/gambling-loot-boxes.mdx) | ULT-H6. Extend spending sheets with supported chat, gifting and account controls and platform-specific evidence. |
| KW046 Group-chat and relationship activities | Part-built | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-L2a and ULT-L2b with ULT-C05 and ULT-C06. Extend fictional chat branches with reviewed relationship activities; preserve G-REVIEWER holds. |
| KW047 Independence Ladder | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-H11. Turn the independence review sheet into explicit preparation, practice, adult decision and review stages. |
| KW048 Supportive conversation builder | Part-built | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json), [`content/conversations.mdx`](../../content/conversations.mdx) | ULT-H11. Reuse fixed phrases, adding a concern selector and supported follow-up. |

## Academy

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW049 Twelve-course curriculum | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx) | ULT-C01–C18 and ULT-L1. Reuse the 15 visible courses and dated lesson renderer; map 12 core tracks and six labs to the new reviewed inventory. |
| KW050 Role-appropriate learning routes | Part-built | [`app/library/age/[band]/page.tsx`](../../app/library/age/%5Bband%5D/page.tsx), [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx) | ULT-L4. Link age-band guidance to explicit role and depth variants and a no-names local mode. |
| KW051 Practical learning missions | Part-built | [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-L3 and track jobs. Make course outputs into versioned missions and record the resulting practical action. |
| KW052 Accessible lesson formats | Part-built | [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx), [`components/GuidanceAudio.tsx`](../../components/GuidanceAudio.tsx), [`lib/media-manifest.ts`](../../lib/media-manifest.ts) | ULT-H10 and ULT-L1. Add equivalent easy-read and printable versions. Use audio and transcripts only for the reviewed source version. |
| KW053 Refreshers and unseen checks | Missing | [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx), [`lib/member/state.ts`](../../lib/member/state.ts) | ULT-L3. Add spaced, fresh skill checks beyond dated completion, without a family score. |
| KW054 Completion and sharing | Part-built | [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx) | ULT-L3. Keep private dated progress and add narrowly worded completion output without implying accreditation. |

## Practice

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW055 Scam inbox simulator | Missing | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`lib/ai-safety-scenarios.ts`](../../lib/ai-safety-scenarios.ts) | ULT-L2a and ULT-L2b with ULT-C04. Build a fictional inbox covering suspicious, benign and ambiguous requests. |
| KW056 Voice and video rehearsal | Missing | — | Media rehearsal held. Secure approved fictional media, equivalent alternatives and rights evidence before delivery. |
| KW057 Gaming and relationship branches | Part-built | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-L2a and ULT-L2b with ULT-C05 and ULT-C06. Extend one-choice practice into authored branches and exits; hold sensitive topics. |
| KW058 Family cooperative sessions | Part-built | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx) | ULT-L2b. Reuse shared first-phone discussion prompts and add facilitator play without exposing private learning. |
| KW059 Targeted practice selection | Missing | [`lib/member/state.ts`](../../lib/member/state.ts), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-L3. Choose a next exercise from observed skill practice without inferring a sensitive profile. |
| KW060 Recovery rehearsal | Missing | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx) | ULT-L2a and ULT-L2b with ULT-C07 and recovery tools. Add inert lost-phone, locked-account and impersonation decisions. |

## Household coordination

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW061 Living household agreement | Part-built | [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx), [`components/FamilyAgreementBuilder.tsx`](../../components/FamilyAgreementBuilder.tsx) | ULT-H2. Reuse printable commitments and add deliberate, replayable agreement revisions. |
| KW062 Responsibility board | Part-built | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts) | ULT-H2. Add chosen responsibility and revisit dates to existing task state. Keep cross-account permissions held. |
| KW063 Short family review | Part-built | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx) | ULT-H2. Generalise the dated first-phone check-in into a resumable session with a relevant update and useful action. |
| KW064 Two-home coordination | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H2 for private two-home worksheets. W22 grants held pending consent, revocation and copy boundaries. |
| KW065 Temporary carer brief | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`components/MemberTool.tsx`](../../components/MemberTool.tsx) | ULT-H2 for printable carer briefs. W22 authenticated delivery needs recipient binding, expiry and revocation. |
| KW066 Decision history | Missing | [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts), [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx) | ULT-H2. Add a minimal versioned decision history with scoped correction, export and clearing. |

## Relatives and trusted help

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW067 Simple adult interface | Part-built | [`components/MemberCourse.tsx`](../../components/MemberCourse.tsx), [`components/GuidanceAudio.tsx`](../../components/GuidanceAudio.tsx) | ULT-H10. Add a plain, large-control path through the same tasks and validate equivalent outcomes. |
| KW068 Trusted-helper invitations | Missing | [`lib/auth/session.ts`](../../lib/auth/session.ts) | W22 held. Specify task-level adult grants, expiry, revocation and forwarding limits. |
| KW069 Ask a trusted person | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`components/MemberTool.tsx`](../../components/MemberTool.tsx) | ULT-H11. Build an explicit, redacted local export preview. Hold recipient delivery and tracking for W22. |
| KW070 Help without taking over | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H11. Extend caregiver guidance into paired actions. Keep progress grants separately gated under W22. |
| KW071 Family verification card | Part-built | [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-H2. Produce a printable independent-check routine with no saved shared secret. |

## Help and recovery

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW072 Situation-based help | Part-built | [`app/emergency/page.tsx`](../../app/emergency/page.tsx), [`lib/signpost.ts`](../../lib/signpost.ts) | ULT-H5. Add public navigation for supported non-emergency situations around the pinned emergency route. |
| KW073 Account-takeover recovery guide | Missing | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts) | ULT-H5. Add evidence-backed, provider-specific takeover response and accountable support routes. |
| KW074 Lost-device response guide | Missing | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts) | ULT-H5. Add current official locate/lock routes and uncertainty without acting on a device. |
| KW075 Fraud response navigator | Part-built | [`app/emergency/page.tsx`](../../app/emergency/page.tsx), [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx) | ULT-H5. Add jurisdiction-aware official and provider routes without making a reimbursement claim. |
| KW076 Bullying and harmful-contact support | Part-built | [`app/emergency/page.tsx`](../../app/emergency/page.tsx), [`content/playbooks/cyberbullying.mdx`](../../content/playbooks/cyberbullying.mdx) | ULT-H5. Preserve current signposting. Put sensitive additions through competent review and keep incident uploads out. |
| KW077 Personal recovery task list | Missing | [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`lib/member/state.ts`](../../lib/member/state.ts) | ULT-H5. Add private structured recovery tasks and dates without incident or credential storage. |
| KW078 Aftercare and follow-up | Missing | [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts) | ULT-H5. Add opt-in rechecks, recovery-scam awareness and completion states for the recovery flow. |

## Keeping guidance and protection current

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW079 Changed-for-you engine | Part-built | [`components/MemberChanges.tsx`](../../components/MemberChanges.tsx), [`lib/member/matching.ts`](../../lib/member/matching.ts), [`lib/member/changes.ts`](../../lib/member/changes.ts) | ULT-H9. The current matcher filters source consultations. Add source-version changes tied to genuinely affected actions and households. |
| KW080 Correction and withdrawal delivery | Part-built | [`lib/blocks/publish.ts`](../../lib/blocks/publish.ts), [`lib/derived-assets.ts`](../../lib/derived-assets.ts) | ULT-H9. Reuse withdrawal/version primitives; propagate corrections to live paths and explain existing download limits. |
| KW081 Useful briefings | Missing | [`components/MemberChanges.tsx`](../../components/MemberChanges.tsx), [`lib/ai-safety-update-stream.ts`](../../lib/ai-safety-update-stream.ts) | ULT-H9. Turn in-app consultations and held update-stream material into opt-in, deduplicated briefings. |
| KW082 Version and coverage notices | Part-built | [`lib/catalogue.ts`](../../lib/catalogue.ts), [`lib/derived-assets.ts`](../../lib/derived-assets.ts), [`lib/member/changes.ts`](../../lib/member/changes.ts) | ULT-H9. Surface unsupported setup, stale source and withdrawn scope at the point of use. |
| KW083 Event-based review programmes | Part-built | [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts), [`lib/member/data/courses.json`](../../lib/member/data/courses.json) | ULT-H9. Extend first-phone recheck dates with chosen move, school, app and travel triggers. |
| KW084 Transparent provider health | Missing | — | ULT-H9. Render expiry, cost and unknown/outage states only for actual connector evidence. Connector setup remains separately held. |

## AI at home and school

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW085 AI-use agreement | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`components/FamilyAgreementBuilder.tsx`](../../components/FamilyAgreementBuilder.tsx) | ULT-H7. Reuse the AI homework worksheet and add privacy, attribution, reliance and review choices. |
| KW086 School-policy translation | Part-built | [`content/playbooks/ai-schoolwork.mdx`](../../content/playbooks/ai-schoolwork.mdx), [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/ai-safety-routing-card.ts`](../../lib/ai-safety-routing-card.ts) | ULT-H7. Produce plain rule cards from sourced permissions, including an explicit unknown state. W51 policy publishing stays held. |
| KW087 AI-service chooser | Part-built | [`content/platforms/ai-chatbots.mdx`](../../content/platforms/ai-chatbots.mdx), [`lib/member/data/app-guides.json`](../../lib/member/data/app-guides.json) | ULT-H7. Compare declared services using dated eligibility, capabilities and limits while preserving editorial distinctions. |
| KW088 Safe creative projects | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`content/platforms/ai-chatbots.mdx`](../../content/platforms/ai-chatbots.mdx) | ULT-H7. Expand AI-use exercises into capability-linked fictional creative projects without accounts or uploads. |
| KW089 AI permission check | Part-built | [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json), [`lib/ai-safety-routing-card.ts`](../../lib/ai-safety-routing-card.ts) | ULT-H7. Build a manual capability checklist for read, write, send and spend. Link ULT-T10 for rehearsal. |
| KW090 Misinformation discussion kit | Part-built | [`content/playbooks/critical-thinking.mdx`](../../content/playbooks/critical-thinking.mdx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H7. Package existing prompts into a family kit for evidence, uncertainty and manipulation. |

## Access and delivery

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW091 Browser check button | Missing | — | W48 held. Require a proven useful checker, permission review and minimal deliberate browser selection. |
| KW092 Mobile share-to-check | Missing | — | W48 held. Require OS/store approval, deliberate sharing and redaction before analysis. |
| KW093 Voice navigation | Missing | [`components/GuidanceAudio.tsx`](../../components/GuidanceAudio.tsx), [`lib/media-manifest.ts`](../../lib/media-manifest.ts) | Voice navigation held. Existing playback can serve reviewed recordings. Spoken controls require a separate bounded interface. |
| KW094 Offline household pack | Part-built | [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx), [`app/library/downloads/page.tsx`](../../app/library/downloads/page.tsx) | ULT-H10. Combine selected dated guides, agreements and help cards into a readable offline pack. |
| KW095 Reviewed multilingual delivery | Part-built | [`lib/locales.ts`](../../lib/locales.ts), [`components/LanguageChoice.tsx`](../../components/LanguageChoice.tsx) | Reviewed translation delivery held. Keep language fallback and exact source-version checks; obtain approved translations. |
| KW096 Low-bandwidth and interruption recovery | Part-built | [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`lib/member/browser.ts`](../../lib/member/browser.ts) | ULT-H10. Reuse local progress and backup; add smaller content paths, honest interruption state and private-cache boundaries. |

## Schools, employers and communities

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW097 Group access codes | Missing | [`app/api/schools/route.ts`](../../app/api/schools/route.ts) | W51 held. Implement scoped organisation sponsorship redemption only after the money lane and first paying family. |
| KW098 Facilitator packs | Part-built | [`13_School_PTA_Outreach_Pack.md`](../../13_School_PTA_Outreach_Pack.md), [`55_AI_Readiness_Lab_Complete_Course_Pack.md`](../../55_AI_Readiness_Lab_Complete_Course_Pack.md) | W51 held. Inventory available material and complete reviewed, runnable facilitator sessions after prerequisites. |
| KW099 Authorised policy publishing | Missing | [`app/for-schools/page.tsx`](../../app/for-schools/page.tsx) | W51 held. Add authorised versioned organisation policy publishing with separate tenant authority. |
| KW100 Privacy-preserving participation reporting | Missing | [`lib/events.ts`](../../lib/events.ts) | W51 held. Design necessary cohort totals with privacy thresholds and no incident or concern data. |
| KW101 Organisation access administration | Part-built | [`app/for-schools/page.tsx`](../../app/for-schools/page.tsx), [`app/api/schools/route.ts`](../../app/api/schools/route.ts) | W51 held. Existing enquiry can remain separate; add authorised billing, invitation and admin tooling later. |
| KW102 Co-branded programme delivery | Missing | [`lib/brand.ts`](../../lib/brand.ts), [`13_School_PTA_Outreach_Pack.md`](../../13_School_PTA_Outreach_Pack.md) | W51 held. Secure organisation permission and maintain agreement-scoped branding over one content source. |

## Specialist services

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW103 Expert protection setup | Part-built | [`app/concierge/page.tsx`](../../app/concierge/page.tsx), [`app/api/concierge/route.ts`](../../app/api/concierge/route.ts) | W52 held. Enquiry is reusable context. Require a named qualified provider, scope, capacity and clear terms. |
| KW104 Specialist incident assistance | Missing | [`app/emergency/page.tsx`](../../app/emergency/page.tsx), [`app/api/concierge/route.ts`](../../app/api/concierge/route.ts) | W52 held. Keep current official routing; contracted assistance needs availability and consent evidence. |
| KW105 Managed data removal | Missing | [`content/playbooks/privacy-footprint.mdx`](../../content/playbooks/privacy-footprint.mdx) | W52 held. Establish a contracted removal service, terms, eligibility and recurring cost before any handoff. |
| KW106 Insurance or restoration bundle | Missing | — | W52 held. Require jurisdiction, provider agreement, remuneration, eligibility and appropriate regulatory responsibility. |

## Additional capabilities

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW107 Recovery dependency map and loss simulator | Missing | [`lib/household/contracts.ts`](../../lib/household/contracts.ts) | ULT-T3. Add a local graph that exposes cycles, independent fallback and missing evidence without collecting credentials. |
| KW108 Harmless backup-restoration drill | Missing | [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`lib/member/state.ts`](../../lib/member/state.ts) | ULT-T4. Generate a harmless sample and compare a restored copy locally; an import mechanism alone gives no backup evidence. |
| KW109 Phone-number and email migration planner | Missing | — | ULT-H13. Use the recovery map to order changes and preserve the last working factor through interruption. |
| KW110 Device Handover Studio | Part-built | [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx), [`lib/member/data/tools.json`](../../lib/member/data/tools.json) | ULT-H14. Reuse handover material in separate donor and recipient routes with benign boundary rehearsal and current vendor steps. |
| KW111 Protection compatibility and cost planner | Part-built | [`lib/catalogue/chooser.ts`](../../lib/catalogue/chooser.ts), [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts), [`lib/member/data/tools.json`](../../lib/member/data/tools.json) | ULT-T12. Combine known compatibility, user costs, constraints and built-in routes. Require ULT-X3 for factual claims. |
| KW112 Device support-life tracker | Missing | [`lib/catalogue.ts`](../../lib/catalogue.ts) | ULT-T12. Add model-specific manufacturer support dates and unknown states. Require ULT-X3 for facts. |
| KW113 Local privacy export compiler | Missing | — | ULT-T8 after ULT-T1. Validate local transformed exports with seeded metadata, layers and orientation cases. |
| KW114 Combined-disclosure rehearsal | Part-built | [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`content/playbooks/privacy-footprint.mdx`](../../content/playbooks/privacy-footprint.mdx) | ULT-T8. Extend privacy discussion into a local fictional combined-clue rehearsal with reversible edits. |
| KW115 AI Agent Permission Lab | Missing | [`lib/ai-safety-scenarios.ts`](../../lib/ai-safety-scenarios.ts) | ULT-T10. Build an inert permission sandbox with distinct read, draft and send/spend outcomes. |
| KW116 AI memory and disclosure lifecycle planner | Missing | [`content/platforms/ai-chatbots.mdx`](../../content/platforms/ai-chatbots.mdx) | ULT-H16. Add manual memory, file and sharing control review by surface with current source dates. |
| KW117 AI companion boundaries and exit practice | Part-built | [`content/playbooks/ai-companions.mdx`](../../content/playbooks/ai-companions.mdx), [`lib/member/data/courses.json`](../../lib/member/data/courses.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H16. Reuse existing companion guidance in authored boundary and exit practice. Hold child and teen variants for G-REVIEWER. |
| KW118 Creator Studio | Missing | [`content/playbooks/livestreaming.mdx`](../../content/playbooks/livestreaming.mdx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H17. Build a fictional publication exercise with audience, detail, comment and sponsorship choices. |
| KW119 First Earnings Lab | Part-built | [`content/playbooks/scams-money-muling.mdx`](../../content/playbooks/scams-money-muling.mdx), [`content/playbooks/crypto-finance.mdx`](../../content/playbooks/crypto-finance.mdx) | ULT-H17. Turn educational material into a fictional job/gig assessment with legitimate and uncertain cases. |
| KW120 Real Cost Lab and subscription exit desk | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`content/playbooks/dark-patterns.mdx`](../../content/playbooks/dark-patterns.mdx) | ULT-T5. Reuse the gaming cost sheet; add an inert shop, entered commitments and explicit cancellation states. |
| KW121 Shared-device boundary check and hand-back routine | Part-built | [`app/account/BrowserPrivacy.tsx`](../../app/account/BrowserPrivacy.tsx), [`lib/member/browser.ts`](../../lib/member/browser.ts) | ULT-T11. Reuse current clearing controls in a synthetic shared-device routine, including OS/browser limits. |
| KW122 Permission expiry and access map | Missing | [`lib/first-phone/facts.ts`](../../lib/first-phone/facts.ts) | ULT-T3 for the local access graph and expiry review. W68 real grants and revocation stay held. |
| KW123 Household continuity pack and substitute drill | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H13. Adapt caregiver guidance into secret-free handover cards and a substitute drill. |
| KW124 Help Handshake | Part-built | [`components/FirstPhonePack.tsx`](../../components/FirstPhonePack.tsx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H11. Link existing come-to-me commitments to an adult rehearsal and optional private printable phrase. |
| KW125 Practice Before Freedom | Part-built | [`lib/member/data/tools.json`](../../lib/member/data/tools.json), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-H11. Add a reversible trial, two fictional challenges, adult commitments and a review decision. |
| KW126 Household maintenance session builder | Part-built | [`components/MemberChanges.tsx`](../../components/MemberChanges.tsx), [`lib/first-phone/progress.ts`](../../lib/first-phone/progress.ts) | ULT-H15. Assemble a short session from chosen goals, aged evidence and relevant actions; explain why each item appears. |
| KW127 Consensual household reset, with a separate specialist support route | Missing | [`lib/household/contracts.ts`](../../lib/household/contracts.ts), [`app/account/BrowserPrivacy.tsx`](../../app/account/BrowserPrivacy.tsx) | W68 held. Require distinct grant, revocation, copy and specialist-support design. |
| KW128 Portable household readiness pack | Part-built | [`components/MemberHousehold.tsx`](../../components/MemberHousehold.tsx), [`lib/member/state.ts`](../../lib/member/state.ts) | ULT-T13. Extend all-or-nothing backup into selected versioned export/import with conflict, ownership and stale-state preview. |
| KW129 Settings practice sandbox | Part-built | [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-T14. Reuse inert choice mechanics in a settings-specific simulation with alternatives and dated source links. |
| KW130 Becoming an independent account owner | Missing | [`lib/household/contracts.ts`](../../lib/household/contracts.ts), [`lib/billing/account.ts`](../../lib/billing/account.ts) | W68 held. Keep payment entitlement distinct from new adult ownership and future scoped grants. |
| KW131 Audience preview and scoped sharing test | Missing | [`lib/member/data/conversations.json`](../../lib/member/data/conversations.json) | ULT-T9 for inert audience-permission rehearsal. W70 observed sharing checks require separate approval and secret-link handling. |
| KW132 My Way to Do It | Part-built | [`components/FirstPhoneWalkthrough.tsx`](../../components/FirstPhoneWalkthrough.tsx), [`components/MemberPractice.tsx`](../../components/MemberPractice.tsx), [`components/GuidanceAudio.tsx`](../../components/GuidanceAudio.tsx) | ULT-H10. Reuse step, example and audio patterns across real tasks with equivalent outcomes and explicit preferences. |

## November amendments

| Capability | Baseline | Source or reuse lead | Smallest residual and delivery owner |
| --- | --- | --- | --- |
| KW133 Find it. | Part-built | [`components/PlatformExplorer.tsx`](../../components/PlatformExplorer.tsx), [`lib/member/content.ts`](../../lib/member/content.ts) | ULT-T15. Extend platform-only discovery to a browser index of published guides, lessons and tools with access boundaries preserved. |
| KW134 Calendar reminders. | Missing | [`lib/first-phone/assemble.ts`](../../lib/first-phone/assemble.ts) | ULT-T16. Add deliberate local calendar-file export for a selected dated review. |
| KW135 First ten minutes. | Part-built | [`components/FirstPhoneQuestions.tsx`](../../components/FirstPhoneQuestions.tsx), [`components/FirstPhonePlan.tsx`](../../components/FirstPhonePlan.tsx), [`app/sample/page.tsx`](../../app/sample/page.tsx) | ULT-H18. Reuse current intake-to-plan output and add a guided start with one practical output for each supported path. |
| KW136 Under-16 rules change programme. | Missing | [`content/currency/whats-changing.mdx`](../../content/currency/whats-changing.mdx) | ULT-C19. The generic update page is reusable. Keep the new programme held until the owner lifts the wording restriction. |
