# ULT-S0 curriculum and asset crosswalk

Source snapshot `4c14f9246fe6270a8f95ad56aff39ea6c4f1d3e2`, KeepWise Ultimate plan dated 27 November 2026, Part B production inventory and six applied labs. Source identifiers below are from the pinned Git tree. A course lesson's suffix uses the zero-based key produced by the member loader.

The inventory contains 16 courses and 48 lessons, including 15 courses with 45 lessons returned by the loader and one held course with three lessons. The remaining inventory contains 30 practice conversations, 10 tools and 50 platform guides, including 19 MDX guides and 31 JSON guides. Eight earlier draft scenarios, 32 other MDX records and relevant workbook, print and media sources appear below. The catalogue and course routes require library access. Reachability in source establishes neither customer release nor a review verdict for the expanded curriculum.

**Keep** retains the existing course, guide, tool or other component for reuse in its recorded role. **Extend** adapts a named source into one or more target records. **Replace** means the target exercise needs a newly staged example while the existing source remains in place. **Missing** means the scoped baseline inventory yielded no mapped source for that target. Candidate and reference links are authoring inputs. The new target records still need exact source mapping, role applicability, versioned state, accessibility evidence and acceptance under the plan. A setup tick remains an adult-confirmed action. Observed checks require their own acquired and scoped result.

## Courses

Source [courses.json](../../lib/member/data/courses.json), [member loader](../../lib/member/content.ts) and [course page](../../app/library/courses/%5Bslug%5D/page.tsx). Keep the existing course journeys as sources. The target columns identify reuse from their individual lessons.


| Course ID | Title | Loader state | Target IDs | Disposition |
| --- | --- | --- | --- | --- |
| `their-first-tablet` | Their First Tablet | Returned by loader | `CUR-01-L1`, `CUR-06-L2`, `CUR-18-L1`, `MIS-01-A`, `MIS-06-A`, `MIS-18-A` | Keep |
| `their-first-phone` | Their First Phone | Returned by loader | `CUR-01-L6`, `CUR-06-L2`, `MIS-01-A`, `MIS-06-A`, `MIS-12-B` | Keep |
| `starting-secondary-school` | Starting Secondary School | Returned by loader | `CUR-01-L4`, `CUR-06-L1`, `CUR-09-L3`, `MIS-01-A`, `MIS-01-B`, `MIS-18-B` | Keep |
| `understanding-gaming` | Understanding Gaming | Returned by loader | `CUR-06-L1`, `CUR-06-L4`, `CUR-09-L5`, `CUR-17-L1`, `MIS-09-A`, `MIS-17-A` | Keep |
| `group-chats-and-messaging` | Group Chats and Messaging | Returned by loader | `CUR-06-L1`, `CUR-06-L2`, `CUR-06-L5`, `CUR-08-L2`, `CUR-09-L3` | Keep |
| `screen-routines` | Screen Routines That Fit Your Family | Returned by loader | `CUR-09-L2`, `CUR-09-L3`, `CUR-09-L5`, `CUR-09-L6`, `MIS-09-A`, `MIS-09-B` | Keep |
| `social-media-and-online-pressure` | Social Media and Online Pressure | Returned by loader | `CUR-06-L5`, `CUR-08-L2`, `CUR-09-L2`, `CUR-09-L4`, `CUR-09-L5`, `MIS-06-B` | Keep |
| `privacy-photos-and-digital-footprints` | Privacy, Photos and Digital Footprints | Returned by loader | `CUR-08-L1`, `CUR-08-L2`, `CUR-08-L3`, `CUR-16-L1`, `MIS-08-B`, `MIS-09-B` | Keep |
| `ai-explained-for-parents` | AI Explained for Parents | Returned by loader | `CUR-02-L1`, `CUR-02-L2`, `CUR-02-L4`, `CUR-02-L5`, `MIS-02-A` | Keep |
| `ai-and-homework` | AI and Homework: Keeping the Thinking | Returned by loader | `CUR-02-L5`, `CUR-02-L6`, `MIS-02-A` | Keep |
| `ai-companions` | AI Companions and Emotional Boundaries | Returned by loader | `CUR-01-L4`, `CUR-14-L1` | Keep |
| `scams-deepfakes-and-persuasive-content` | Scams, Deepfakes and Persuasive Content | Returned by loader | `CUR-01-L2`, `CUR-03-L3`, `CUR-03-L5`, `CUR-03-L6`, `CUR-04-L1`, `MIS-03-A` | Keep |
| `conversations-without-the-lecture` | Conversations Without the Lecture | Returned by loader | `CUR-01-L4`, `CUR-05-L6`, `CUR-10-L2`, `MIS-01-B`, `MIS-09-B`, `MIS-10-B` | Keep |
| `recognising-pressure-and-manipulation` | Recognising Pressure and Manipulation | Held, omitted by loader | `CUR-05-L2`, `CUR-05-L5`, `CUR-05-L6`, `CUR-10-L1`, `CUR-10-L2`, `CUR-10-L4`, `MIS-05-B`, `MIS-10-A`, `MIS-10-B` | Keep held |
| `more-independence-less-guesswork` | More Independence, Less Guesswork | Returned by loader | `CUR-18-L3`, `MIS-06-B`, `MIS-18-B` | Keep |
| `getting-more-from-technology` | Getting More from Technology | Returned by loader | `CUR-01-L1`, `CUR-01-L6`, `CUR-02-L5`, `CUR-09-L6`, `CUR-13-L1` | Keep |

## Individual lessons

Outputs distinguish the current lesson boundary from the planned activity. A held mapping does not change the source course’s loader state.

| Source lesson key | Lesson | Existing output | Target IDs | Disposition | Adaptation |
| --- | --- | --- | --- | --- | --- |
| `their-first-tablet:0` | Choose what the tablet is for | A first-week use list and shared location. | `CUR-01-L1`, `MIS-01-A` | Extend | Keep the collaborative first-use goal and bounded starter list. Add an example about what information the activity needs. |
| `their-first-tablet:1` | Set up the device before the apps | A dated tablet checklist showing what is done and what remains open. | `CUR-06-L2`, `MIS-06-A` | Extend | Adapt the dated setup checklist to one named platform and current version. Keep setup ticks self-confirmed. |
| `their-first-tablet:2` | Make handover a shared activity | A set-up and handover plan for the first tablet. | `CUR-18-L1`, `MIS-18-A` | Extend | Reuse the handover plan and add a session and notification hand-back rehearsal. |
| `their-first-phone:0` | Make the first-week plan | An ordered first-week phone plan. | `CUR-01-L6`, `MIS-01-A` | Extend | Reuse the ordered first-week plan and add a household-level choice and review trigger. |
| `their-first-phone:1` | Try the set-up together | A dated set-up checklist with open items visible. | `CUR-06-L2`, `MIS-06-A` | Extend | Reuse walkthrough and open-item display. Scope the mission to a declared supported control and evidence type. |
| `their-first-phone:2` | Make a handover pack | A finished handover pack with checklist, agreement, opener and 30-day re-check date. | `CUR-01-L6`, `MIS-12-B` | Extend | Reuse the printable layout and recheck date. Adapt the contents to broad checking habits and support routes. |
| `starting-secondary-school:0` | Map the first week | A short list of first-week situations and contact arrangements. | `CUR-01-L4`, `MIS-01-A` | Extend | Adapt the first-week contact arrangements to roles and household categories without personal contacts. |
| `starting-secondary-school:1` | Agree the after-school routine | A travel, homework and chat routine. | `CUR-06-L1`, `CUR-09-L3` | Extend | Reuse the routines and distinguish contact surfaces from the quiet-hours decision. |
| `starting-secondary-school:2` | Run one rehearsal | A transition plan for the first weeks of secondary school. | `MIS-01-B`, `MIS-18-B` | Extend | Reuse the structured transition rehearsal. Add chosen supports, a review and a trusted route without saving personal disclosures. |
| `understanding-gaming:0` | See what the game involves | A map of play, chat and spending for one game. | `CUR-06-L1`, `CUR-06-L4` | Extend | Reuse the play, chat and spending map. Extend the contact map to posts, invites and friend requests. |
| `understanding-gaming:1` | Put purchases in pounds | A spending plan with a limit, approval rule and purchase example. | `CUR-06-L4`, `CUR-17-L1`, `MIS-17-A` | Extend | Retain the ordinary-currency purchase example. Add fictional currency conversion and explicit assumptions. |
| `understanding-gaming:2` | Plan the end of a session | A gaming agreement and spending plan. | `CUR-09-L5`, `MIS-09-A` | Extend | Reuse the agreed ending and add a reversible trial with an explicit review. |
| `group-chats-and-messaging:0` | Decide which chats matter | A list of permitted chat types and invite rules. | `CUR-06-L1`, `CUR-06-L2` | Extend | Reuse the invitation and participant choices. Add distinct contact surfaces and current platform scope. |
| `group-chats-and-messaging:1` | Make leaving an ordinary option | Two chat openers and a quiet-hours rule. | `CUR-06-L5`, `CUR-09-L3` | Extend | Reuse quiet hours in general wellbeing. Keep adaptations about group pressure held. |
| `group-chats-and-messaging:2` | Agree what stays in the group | House messaging rules and conversation openers. | `CUR-06-L5`, `CUR-08-L2` | Extend | Reuse the audience and forwarding choices. Keep adaptations about group pressure held. |
| `screen-routines:0` | Choose the thing you want more room for | One clear goal for the weekly routine. | `CUR-09-L2`, `CUR-09-L5` | Extend | Reuse the useful-activity goal. Add a non-diagnostic way to check whether a change helps. |
| `screen-routines:1` | Make the next action easy | A weekday routine, adult commitment and agreed exception. | `CUR-09-L3`, `MIS-09-B` | Extend | Reuse the practical routine, exception and adult commitment. Link the latter to the family agreement. |
| `screen-routines:2` | Adjust after a real week | A weekly screen routine with an exception and review date. | `CUR-09-L6`, `MIS-09-A` | Extend | Reuse the week-long trial. Record only the broad change and date, and capture benefit or inconvenience without blame. |
| `social-media-and-online-pressure:0` | Find the reason behind the request | A written app decision with the reason behind it. | `CUR-09-L2`, `MIS-06-B` | Extend | Reuse the purpose question. Add supported alternatives and a trial or decline decision. |
| `social-media-and-online-pressure:1` | Look at audience and prompts | A discussion plan for audience, notifications and social pressure. | `CUR-06-L5`, `CUR-08-L2`, `CUR-09-L4` | Extend | Reuse audience and notification prompts. Add sponsored and curated content examples. Keep group-pressure adaptations held. |
| `social-media-and-online-pressure:2` | Set a date to talk again | A decision and discussion plan for one social app. | `CUR-09-L5`, `MIS-06-B` | Extend | Reuse the review plan and extend it to a supported comparison, a reversible trial and a review date. |
| `privacy-photos-and-digital-footprints:0` | See what a photo gives away | A family photo checklist covering details and audience. | `CUR-08-L1`, `CUR-08-L3`, `CUR-16-L1` | Extend | Reuse visible-clue examples. Add a synthetic metadata example and an explicit combined-disclosure comparison. |
| `privacy-photos-and-digital-footprints:1` | Choose a rule everyone can apply | A short rule for permission, audience and identifying details. | `CUR-08-L2`, `MIS-08-B` | Extend | Reuse the audience, permission and identifying-detail rule. Link it to one versioned setting. |
| `privacy-photos-and-digital-footprints:2` | Include the adults | House sharing rules with an adult promise and review date. | `MIS-08-B`, `MIS-09-B` | Extend | Reuse the adult promise and review date and add an agreed way to revisit the setting. |
| `ai-explained-for-parents:0` | See what the tool is doing | A simple explanation of why polished output still needs judgement. | `CUR-02-L1`, `CUR-02-L2` | Extend | Reuse the polished-output explanation. Add a separate factual claim and primary-source check. |
| `ai-explained-for-parents:1` | Choose a low-stakes use | A low-stakes AI example with a clear human decision. | `CUR-02-L5` | Extend | Reuse the small creative task and distinct human decision. Add cases requiring accountable expertise. |
| `ai-explained-for-parents:2` | Talk about what stays private | A plain explanation and family discussion guide. | `CUR-02-L4`, `MIS-02-A` | Extend | Reuse the data discussion. Add a fictional editing task and only structured family choices. |
| `ai-and-homework:0` | Find the rule for this task | A task-specific starting rule and independent first step. | `CUR-02-L6` | Extend | Reuse the policy-first independent step. Add authorship and acknowledgement examples. |
| `ai-and-homework:1` | Give help a clear stopping point | Examples of allowed help, out-of-bounds help and a learning follow-up. | `CUR-02-L5`, `CUR-02-L6` | Extend | Reuse the separate practice and substitution examples. Add an accountable decision and relevant school-policy boundary. |
| `ai-and-homework:2` | Write the homework agreement | An AI homework agreement with limits, examples and a fallback. | `CUR-02-L6`, `MIS-02-A` | Extend | Reuse the worksheet and fallback. Add privacy and human-help choices without saving schoolwork. |
| `ai-companions:0` | Notice how the tool presents itself | A short way to explain a conversational tool. | `CUR-14-L1` | Extend | Use the conversational-tool explanation for adult material. Hold child and teen variants. |
| `ai-companions:1` | Agree what belongs with a person | A list of human support options and a boundary for private details. | `CUR-01-L4`, `CUR-14-L1` | Extend | Use the human support boundary for an adult example. Hold Lab 14 child and teen variants. |
| `ai-companions:2` | Plan an ordinary follow-up | A boundaries discussion plan for AI companions. | `CUR-14-L1` | Extend | Reuse an ordinary follow-up as an adult example. Write separate permissions and data cleanup lessons. Hold child and teen variants. |
| `scams-deepfakes-and-persuasive-content:0` | Notice the pressure to act | A short pause rule for urgent requests. | `CUR-01-L2`, `CUR-04-L1` | Extend | Reuse the pause cue. Add a fictional message where the learner isolates the exact requested action. |
| `scams-deepfakes-and-persuasive-content:1` | Find a separate route to the source | A separate-source verification step for the checking routine. | `CUR-03-L3`, `CUR-03-L5`, `MIS-03-A` | Extend | Reuse separate-source checking. Add dated origin tracing and a familiar-voice example. |
| `scams-deepfakes-and-persuasive-content:2` | Make forwarding a decision | A reusable checking routine for messages, clips and offers. | `CUR-03-L6`, `MIS-03-A` | Extend | Reuse the forwarding decision and add language for unknown evidence and an offline agreed routine. |
| `conversations-without-the-lecture:0` | Start when things are going well | An opener you can use during an ordinary week. | `CUR-01-L4`, `MIS-01-B` | Extend | Reuse opening language with generic trusted roles and an alternative way to ask. |
| `conversations-without-the-lecture:1` | Try two ways of responding | A practised first response and follow-up. | `CUR-10-L2`, `MIS-01-B`, `MIS-10-B` | Extend | Keep ordinary rehearsal material as a source. Hold the harmful-behaviour and sensitive-help variants. |
| `conversations-without-the-lecture:2` | Make an adult promise you can keep | Practised wording for an opener, first response and adult promise. | `CUR-05-L6`, `MIS-09-B`, `MIS-10-B` | Extend | Reuse an ordinary adult commitment. Hold sensitive adaptations and preserve limits on promises. |
| `recognising-pressure-and-manipulation:0` | Name the behaviour | A plain-language recognition prompt for an adult reference card. | `CUR-05-L2`, `CUR-10-L1` | Extend after review, held | Held source. Subject and safeguarding review precede adaptation for either target. |
| `recognising-pressure-and-manipulation:1` | Practise an opening line | A calm opening and question for the reference card. | `CUR-05-L6`, `CUR-10-L2`, `MIS-10-B` | Extend after review, held | Held source. Rework the adult-only prompt with a competent reviewer before adapting any audience. |
| `recognising-pressure-and-manipulation:2` | Know where official help is | An adult reference card with recognition language and official help routes. | `CUR-05-L5`, `CUR-10-L4`, `MIS-05-B`, `MIS-10-A` | Extend after review, held | Held source. Validate official routes, applicability and no-disclosure boundaries before reuse. |
| `more-independence-less-guesswork:0` | Choose one responsibility to hand over | One responsibility, one shared job and an agreed source of support. | `CUR-18-L3`, `MIS-18-B` | Extend | Reuse a bounded responsibility and chosen support. Add a reversible trial with no automatic access. |
| `more-independence-less-guesswork:1` | Review age and account changes | An age-change reminder based on the services your household uses. | `CUR-18-L3`, `MIS-06-B` | Extend | Reuse the review trigger. Check service-specific facts and keep the trial independent of age or eligibility rules. |
| `more-independence-less-guesswork:2` | Look for something you can observe | An independence plan with a trial, support option and review date. | `CUR-18-L3`, `MIS-18-B` | Extend | Reuse the observable review. Avoid readiness scores and automatic changes to access. |
| `getting-more-from-technology:0` | Choose an outcome someone can see | A small project brief with a clear finished output. | `CUR-01-L1`, `CUR-13-L1` | Extend | Reuse the finished output. Add audience selection and fictional exposure minimisation if the project will be shared. |
| `getting-more-from-technology:1` | Use help for a specific part | A completed first version and a reason for one decision. | `CUR-02-L5`, `CUR-13-L1` | Extend | Reuse the bounded-help example. Add reasons to minimise personal detail and choose accountable help. |
| `getting-more-from-technology:2` | Keep one habit that helped | A positive-use plan with a project, a next date and one habit to keep. | `CUR-01-L6`, `CUR-09-L6` | Extend | Reuse the next-date and habit review. Keep the project-led course as its own user journey. |

## Practice conversations

Source [conversations.json](../../lib/member/data/conversations.json). These are authored response choices with next steps. Simulations still need the finite graph, bounded feedback and exit for each planned scenario.

| Source ID | Conversation | Target IDs | Disposition | Adaptation |
| --- | --- | --- | --- | --- |
| `phone-before-box` | The first phone is in the box | `MIS-01-A`, `MIS-06-A` | Extend | Reuse task and boundary selection. Add explicit device prerequisites before treating it as a mission. |
| `phone-first-week` | The first week went differently | `CUR-01-L6`, `MIS-09-A` | Extend | Reuse the review habit and choose one fictional reversible adjustment. |
| `tablet-take-turns` | One tablet and two turns | `MIS-18-A`, `SIM-18-A` | Extend | Reuse the shared-tablet situation. Add session and notification surfaces with simulated state. |
| `tablet-watch-together` | The tablet goes on to another video | `CUR-09-L1`, `CUR-09-L5` | Extend | Reuse the autoplay example and the deliberate stop as an activity. |
| `secondary-school-group` | The new school group chat | `CUR-06-L1`, `MIS-06-B` | Extend | Keep the distinct school information and social contact channels. Add the supported option comparison. |
| `school-notifications` | Homework alerts and homework time | `CUR-09-L3`, `MIS-09-A` | Extend | Use a narrow homework notification experiment and a review trigger. |
| `gaming-last-match` | One more match | `SIM-09-A` | Extend | Reuse the coordination dilemma and stopping point. Write finite outcomes and alternatives. |
| `gaming-season-pass` | The pass ends tonight | `CUR-17-L1`, `MIS-17-A`, `SIM-17-A` | Extend | Reuse the fictional urgency and currency example. Add exact amounts and calculation feedback. |
| `gaming-voice-chat` | Voice chat with a team | `CUR-06-L1`, `CUR-06-L5` | Extend | Reuse voice-contact choices. Retain the review hold for group-pressure adaptations. |
| `chat-noisy-night` | The chat keeps lighting up | `CUR-09-L3`, `SIM-09-B` | Extend | Reuse the quiet-period dilemma. Add a declared contact need and tested settings alternatives. |
| `chat-joke-different` | The joke lands differently | `CUR-06-L5`, `CUR-10-L2` | Extend | Reuse a communication example only within reviewed wording. Both adaptations remain held. |
| `chat-leaving-group` | Stepping away from a group | `CUR-06-L5` | Extend | Reuse the leaving and review choices. Keep the mapped lesson held. |
| `app-everyone-has-it` | Everyone else has the app | `CUR-09-L2`, `MIS-06-B` | Extend | Reuse the app decision. Add two supported options, trial or decline and a review date. |
| `app-asks-permissions` | An app asks to see your contacts | `CUR-08-L4`, `SIM-08-C` | Extend | Reuse the permissions situation. Make all permission grants fictional and explain optional access. |
| `app-revisit-later` | Revisiting an earlier no | `MIS-06-B`, `MIS-18-B` | Extend | Reuse the changed-evidence question and bounded trial condition. |
| `ai-homework-start` | AI and the blank page | `CUR-02-L6`, `MIS-02-A` | Extend | Reuse the independent first step. Add clear attribution and privacy choices. |
| `ai-source-claim` | The AI answer has a convincing source | `CUR-02-L2`, `MIS-02-B`, `SIM-02-A` | Extend | Reuse the claimed source comparison. Add a fictional answer with a fabricated reference and bounded feedback. |
| `ai-private-context` | A real problem as a chatbot prompt | `CUR-02-L4`, `SIM-02-B` | Replace target example | Reuse the invented-example alternative. Replace the idea of pasting actual messages with a wholly synthetic exercise. |
| `ai-companion-role` | A chatbot feels easy to talk to | `CUR-14-L1`, `SIM-14-A` | Extend | Use the trusted-person boundary in an adult variant. Keep child and teen adaptations held and add the distinct fictional exit decisions. |
| `ai-fake-announcement` | A convincing school announcement | `CUR-03-L3`, `CUR-03-L6`, `SIM-03-A` | Extend | Reuse independent school confirmation. Add a dated source pack and an old-media context branch. |
| `photos-ask-first` | Ask before posting a photo | `CUR-08-L2`, `MIS-08-B` | Extend | Reuse the permission discussion and link to one supported setting without using actual photos. |
| `photos-adult-example` | An adult’s post about the child | `CUR-08-L6`, `MIS-09-B`, `SIM-08-B` | Extend | Reuse the non-sensitive photo and adult commitment. Add proportionate options and clear limits to removal. |
| `routine-night-charging` | A charging place for the whole household | `MIS-09-A`, `MIS-09-B` | Extend | Reuse the practical exception and adult modelling in the reviewable trial. |
| `routine-weekend-shift` | The weekday rule at the weekend | `CUR-09-L6`, `MIS-09-A` | Extend | Reuse the weekend variation and the planned check-in. |
| `trust-come-to-me` | What if I broke a rule? | `CUR-10-L2`, `MIS-01-B`, `MIS-10-B` | Extend | Reuse the simple phrase and listening for an ordinary rehearsal. Hold adaptations for bullying or abuse. |
| `trust-show-me` | Let them show you something they like | `CUR-01-L1`, `CUR-12-L1` | Extend | Reuse the voluntary conversation as an example of asking what help or participation is wanted. |
| `independence-review` | A teenager wants a later finish | `CUR-18-L3`, `MIS-18-B`, `SIM-18-B` | Extend | Reuse the proposed trial, observable outcome and agreed review. Write a finite fictional route for the simulation. |
| `independence-footprint` | A profile for a first application | `CUR-08-L5`, `CUR-11-L3`, `CUR-13-L1` | Extend | Reuse the public profile choices. Add separate reporting, job-offer verification and creator minimisation where relevant. |
| `caregiver-two-homes` | Two homes, different rules | `CUR-15-L3` | Extend | Use the adult-owned handover wording as a source. Shared access and live helper authority require separate implementation. |
| `caregiver-grandparent` | An afternoon with another caregiver | `CUR-15-L3`, `SIM-15-B` | Extend | Reuse the short scoped handover. Simulate a missing organiser without credentials or real invitations. |

## Tools

Source [tools.json](../../lib/member/data/tools.json) and [tool route](../../app/library/tools/%5Bslug%5D/page.tsx). The first three link to existing routes. The other seven use structured fields or printable output. Reuse a relevant tool through the mission interface.

| Source ID | Tool | Target IDs | Disposition | Adaptation |
| --- | --- | --- | --- | --- |
| `household-plan` | Household Plan Builder | `MIS-01-A` | Keep | Keep the first-phone planner and import/export path. The broader mission needs general household categories and an agreed next action. |
| `setup-navigator` | Setup Navigator | `MIS-06-A` | Keep | Keep the existing first-phone walkthrough for supported steps. Use self-confirmed ticks and current guide scope. |
| `family-agreement` | Family Agreement Maker | `MIS-08-B`, `MIS-09-B`, `MIS-12-B` | Keep | Keep the printable agreement and use its components for photo and adult commitments and the card layout. |
| `ai-homework-agreement` | AI Homework Agreement Maker | `MIS-02-A` | Extend | Extend the local form with separate privacy and human-help choices while preserving its school-policy branch. |
| `new-app-decision` | New-App Decision Builder | `MIS-06-B`, `MIS-18-B` | Extend | Extend the existing purpose and decision fields with versioned alternatives, trial support and review. |
| `gaming-spending` | Gaming Spending Planner | `CUR-06-L4`, `MIS-17-A` | Extend | Reuse approval and limit fields. Add fictional ordinary-currency totals and stated assumptions. |
| `first-device-decision` | First-Device Decision Planner | `MIS-01-A`, `MIS-18-B` | Keep | Keep the first-use and smallest-trial workflow. Integrate only the linked parts into the new mission. |
| `screen-routine` | Screen-Routine Builder | `MIS-09-A`, `MIS-09-B` | Extend | Extend the structured local routine with an explicitly reversible trial and separate adult commitment. |
| `caregiver-sheet` | Caregiver and Two-Home Sheet | `CUR-15-L3`, `SIM-15-B` | Keep | Keep the printable handover as a source. Use a wholly fictional permission boundary in the simulation. |
| `independence-review` | Independence Review Planner | `CUR-18-L3`, `MIS-18-B` | Extend | Extend the current structured decision with chosen supports, reversible limits and an agreed trial review. |

## Platform guides

Sources [MDX platform guides](../../content/platforms) and [app-guides.json](../../lib/member/data/app-guides.json). The [catalogue](../../lib/catalogue.ts) merges these sources by distinct slugs. Use approved guides as linked references for the relevant target. Recheck platform, version, locale and account scope before reusing settings steps. The JSON route expressly records that no device testing is captured for those guides.

| Source ID | Guide | Source | Target IDs | Disposition | Reuse scope |
| --- | --- | --- | --- | --- | --- |
| `ai-chatbots` | AI chatbots — ChatGPT, Gemini and My AI | [MDX](../../content/platforms/ai-chatbots.mdx) | `CUR-02-L4`, `CUR-02-L6`, `CUR-14-L1` | Keep as reference | Older overview overlaps newer service-specific guides. Use its general framing through an adult source check and hold Lab 14 child and teen adaptations. |
| `apple-screen-time` | Apple Screen Time — set this one first | [MDX](../../content/platforms/apple-screen-time.mdx) | `CUR-06-L2`, `MIS-06-A` | Keep as reference | Prioritise the versioned setup and existing troubleshooting. Document precise scope and self-confirmation. |
| `broadband-router` | Broadband and router — the home network layer | [MDX](../../content/platforms/broadband-router.mdx) | `CUR-01-L5` | Keep as reference | Use network-layer context only. The supported Mac test and receipt require their own sources and evidence. |
| `discord` | Discord — the settings that matter | [MDX](../../content/platforms/discord.mdx) | `CUR-06-L1`, `CUR-06-L2`, `CUR-06-L6` | Keep as reference | Use the community, contact and reporting distinctions. Check account and region differences. |
| `fortnite` | Fortnite and Epic Games — the settings that matter | [MDX](../../content/platforms/fortnite.mdx) | `CUR-06-L2`, `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use the Epic-specific purchase and communication example. Preserve platform and device distinctions. |
| `game-consoles` | Game consoles — PlayStation, Xbox and Switch | [MDX](../../content/platforms/game-consoles.mdx) | `CUR-06-L2`, `CUR-06-L4` | Keep as reference | Keep as an overview and use individual console guides for versioned tasks. |
| `google-family-link` | Google Family Link — set this one first | [MDX](../../content/platforms/google-family-link.mdx) | `CUR-06-L2`, `MIS-06-A` | Keep as reference | Prioritise the scope and existing troubleshooting. Check eligibility and device/version before prescribing steps. |
| `instagram` | Instagram — the settings that matter | [MDX](../../content/platforms/instagram.mdx) | `CUR-06-L2`, `CUR-08-L2`, `CUR-09-L4` | Keep as reference | Use privacy and feed discussion. Recheck regional and account-specific defaults. |
| `minecraft` | Minecraft — the settings that matter | [MDX](../../content/platforms/minecraft.mdx) | `CUR-06-L1`, `CUR-06-L2`, `CUR-06-L6` | Keep as reference | Use the difference between multiplayer surfaces and the supported reporting route. |
| `pinterest-bereal` | Pinterest and BeReal — the settings that matter | [MDX](../../content/platforms/pinterest-bereal.mdx) | `CUR-08-L1`, `CUR-08-L2`, `CUR-09-L4` | Keep as reference | Keep the existing joint overview and verify each service separately if cited in a lesson. |
| `reddit` | Reddit — the settings that matter | [MDX](../../content/platforms/reddit.mdx) | `CUR-06-L2`, `CUR-06-L6` | Keep as reference | Use current privacy and reporting reference material with region and account applicability. |
| `roblox` | Roblox — the settings that matter | [MDX](../../content/platforms/roblox.mdx) | `CUR-06-L2`, `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use the current chat and spending steps only for the declared account/device configuration. |
| `school-devices` | School devices — the managed-device layer | [MDX](../../content/platforms/school-devices.mdx) | `CUR-01-L5`, `CUR-02-L6` | Keep as reference | Use the school-managed authority distinction. Avoid implying a family can change managed settings. |
| `snapchat` | Snapchat — the settings that matter | [MDX](../../content/platforms/snapchat.mdx) | `CUR-06-L1`, `CUR-06-L2`, `CUR-08-L3` | Keep as reference | Use contact and location choices from current official instructions. |
| `steam` | Steam — Family settings that matter | [MDX](../../content/platforms/steam.mdx) | `CUR-06-L4`, `CUR-06-L6`, `MIS-06-A` | Keep as reference | Use purchase and reporting references. Specify Steam versus game-specific settings. |
| `tiktok` | TikTok — the settings that matter | [MDX](../../content/platforms/tiktok.mdx) | `CUR-06-L2`, `CUR-09-L3`, `CUR-09-L4` | Keep as reference | Use privacy, notification and feed distinctions after service-specific source checks. |
| `twitch` | Twitch — the settings that matter | [MDX](../../content/platforms/twitch.mdx) | `CUR-06-L1`, `CUR-09-L4` | Keep as reference | Use the streaming chat and creator context. Keep safety-sensitive examples separate. |
| `whatsapp` | WhatsApp — the settings that matter | [MDX](../../content/platforms/whatsapp.mdx) | `CUR-06-L1`, `CUR-06-L2`, `CUR-06-L6` | Keep as reference | Use messaging, privacy and block/report examples with current account applicability. |
| `youtube` | YouTube — the settings that matter | [MDX](../../content/platforms/youtube.mdx) | `CUR-06-L2`, `CUR-09-L1`, `CUR-09-L4` | Keep as reference | Keep the overview alongside the two account-mode guides. Cite one current source per claim. |
| `xbox` | Xbox | JSON | `CUR-06-L2`, `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use console-specific family controls and purchasing. Preserve Microsoft account and console scope. |
| `playstation` | PlayStation | JSON | `CUR-06-L2`, `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use the family-manager distinction, then verify spending and communication separately. |
| `nintendo-switch` | Nintendo Switch | JSON | `CUR-06-L2`, `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use device-profile and store-rule distinctions. Verify model-specific conditions. |
| `windows-family-safety` | Windows and Microsoft Family Safety | JSON | `CUR-06-L2`, `MIS-06-A` | Keep as reference | Use account-specific device settings and distinguish a managed school device. |
| `netflix` | Netflix | JSON | `CUR-08-L2`, `MIS-06-B` | Keep as reference | Use viewing profile and audience choices as decision context. |
| `disney-plus` | Disney+ | JSON | `CUR-08-L2`, `MIS-06-B` | Keep as reference | Use profile settings as a comparison example. Avoid treating a profile choice as a receipt. |
| `prime-video` | Prime Video | JSON | `CUR-06-L4`, `MIS-06-B` | Keep as reference | Use the distinction between viewing and purchase approval and check device/account scope. |
| `apple-tv` | Apple TV 4K | JSON | `CUR-06-L4`, `MIS-06-B` | Keep as reference | Use the difference between device restrictions and third-party app settings. |
| `youtube-kids` | YouTube Kids | JSON | `CUR-06-L2`, `CUR-09-L1`, `MIS-06-B` | Keep as reference | Use the separate child-profile example and keep search and recommendation choices distinct. |
| `youtube-supervised` | Supervised YouTube | JSON | `CUR-06-L2`, `CUR-09-L4`, `MIS-06-B` | Keep as reference | Use the supervised-account choice as the other mode. Check current official eligibility. |
| `google-play` | Google Play | JSON | `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use the purchase request and approval path with current family account conditions. |
| `apple-ask-to-buy` | Apple Ask to Buy | JSON | `CUR-06-L4`, `MIS-06-A` | Keep as reference | Use one supported purchase approval flow and identify known exclusions. |
| `google-photos` | Google Photos | JSON | `CUR-08-L2`, `CUR-16-L2`, `MIS-16-B`, `SIM-16-B` | Keep as reference | Use a fictional album to distinguish named recipients from link sharing. |
| `google-maps-sharing` | Google Maps location sharing | JSON | `CUR-08-L3`, `CUR-16-L2`, `MIS-16-B` | Keep as reference | Use a purpose, recipient and time choice with fictional details. Follow the current platform-specific stop-sharing route. |
| `google-meet` | Google Meet | JSON | `CUR-06-L1`, `CUR-08-L4` | Keep as reference | Use a fictional meeting to distinguish recipient, link and camera/microphone permission. |
| `signal` | Signal | JSON | `CUR-06-L1`, `CUR-06-L2` | Keep as reference | Use expected-group and invitation conditions with a declared account context. |
| `telegram` | Telegram | JSON | `CUR-06-L1`, `CUR-06-L2` | Keep as reference | Use channel/group and phone visibility distinctions with current provider documentation. |
| `chatgpt` | ChatGPT | JSON | `CUR-02-L4`, `CUR-14-L3`, `MIS-14-B` | Keep as reference | Use current account-specific settings as a source. Separate distinct data surfaces and hold Lab 14 child and teen variants. |
| `gemini` | Google Gemini | JSON | `CUR-02-L4`, `CUR-02-L6`, `CUR-14-L3` | Keep as reference | Use the personal, supervised and school account distinction. Hold Lab 14 child and teen variants. |
| `microsoft-copilot` | Microsoft Copilot | JSON | `CUR-02-L5`, `CUR-02-L6` | Keep as reference | Use purpose and account distinctions. Link to the relevant school-policy condition. |
| `khanmigo` | Khanmigo | JSON | `CUR-02-L5`, `CUR-02-L6` | Keep as reference | Use hint versus answer as an example and verify current supervision options. |
| `ea-account` | EA accounts and games | JSON | `CUR-06-L1`, `CUR-06-L4`, `MIS-06-B` | Keep as reference | Use title, platform and device distinctions. Check console/store rules independently. |
| `ubisoft-connect` | Ubisoft Connect | JSON | `CUR-06-L1`, `CUR-06-L4`, `MIS-06-B` | Keep as reference | Use title-specific eligibility with separate device and store references. |
| `supercell-games` | Supercell games | JSON | `CUR-06-L1`, `CUR-06-L4`, `MIS-06-B` | Keep as reference | Use the exact title and check team, club and purchase boundaries separately. |
| `spotify` | Spotify | JSON | `CUR-09-L2`, `CUR-09-L3`, `MIS-06-B` | Keep as reference | Use an account/profile and listening-routine choice. Verify the current managed-account conditions. |
| `google-drive` | Google Drive | JSON | `CUR-16-L2`, `MIS-16-B` | Keep as reference | Use an inert sample-file access prediction with named recipients and link access. |
| `teams-education` | Microsoft Teams for Education | JSON | `CUR-02-L6`, `CUR-06-L1` | Keep as reference | Use as a managed-school account example. Ask for applicable school policy before any exercises assume permissions. |
| `amazon-kids` | Amazon Kids on Fire tablets | JSON | `CUR-06-L2`, `MIS-06-A` | Keep as reference | Use a declared Fire tablet profile and its setup boundaries. |
| `chromebook` | Chromebooks | JSON | `CUR-06-L2`, `MIS-06-A` | Keep as reference | Use the managed versus personal distinction. Keep school-admin authority separate. |
| `google-classroom` | Google Classroom | JSON | `CUR-01-L4`, `CUR-02-L6` | Keep as reference | Use the school's homework and help routing distinction with fictional examples. |
| `gmail` | Gmail | JSON | `CUR-04-L1`, `CUR-04-L4`, `MIS-04-B` | Keep as reference | Use fictional messages and the current provider report and contact routes. Do not open example links. |

## Other MDX material

These age-band packs, playbooks and modules provide source material distinct from the 50-guide tracked catalogue. Existing presence does not lift any Ultimate hold. Any sensitive reuse stays within the plan’s review gate.

| Pinned source | Target IDs | Disposition | Reuse scope |
| --- | --- | --- | --- |
| [content/agebands/11-12.mdx](../../content/agebands/11-12.mdx) | `CUR-06-L1`, `CUR-18-L3`, `MIS-01-A` | Keep as reference | Use age-appropriate first-device context and separate transitions from individual readiness. |
| [content/agebands/13-14.mdx](../../content/agebands/13-14.mdx) | `CUR-06-L1`, `CUR-06-L2`, `CUR-10-L5` | Keep as reference | Use neutral contact context where supported. Hold sensitive strands. |
| [content/agebands/15-16.mdx](../../content/agebands/15-16.mdx) | `CUR-18-L3`, `MIS-18-B` | Keep as reference | Use collaborative-autonomy context with appropriate role boundaries. Hold any sensitive strand separately. |
| [content/agebands/17-18.mdx](../../content/agebands/17-18.mdx) | `CUR-12-L1`, `CUR-18-L3` | Keep as reference | Use the adult-transition discussion. Review current service scope and permission transitions. |
| [content/agebands/5-10.mdx](../../content/agebands/5-10.mdx) | `CUR-01-L1`, `MIS-01-A` | Keep as reference | Use supervised first-use activity framing. Do not turn an age-band reference into an eligibility rule. |
| [content/conversations.mdx](../../content/conversations.mdx) | `MIS-01-B`, `MIS-09-B`, `MIS-10-B` | Keep as reference | Reuse neutral openers. Hold the specialist-support variants. |
| [content/currency/whats-changing.mdx](../../content/currency/whats-changing.mdx) | `CUR-06-L6`, `CUR-09-L6` | Keep as reference | Use the review trigger as a source. Check each dated service claim separately. |
| [content/playbooks/age-up-cards.mdx](../../content/playbooks/age-up-cards.mdx) | `CUR-06-L6`, `CUR-18-L3` | Keep as reference | Use as an annual review prompt rather than a universal eligibility rule. |
| [content/playbooks/ai-companions.mdx](../../content/playbooks/ai-companions.mdx) | `CUR-14-L1`, `SIM-14-A` | Keep as reference | Prior adult material only as a review lead. Keep child and teen Lab 14 variants held. |
| [content/playbooks/ai-nudify.mdx](../../content/playbooks/ai-nudify.mdx) | `CUR-10-L5`, `SIM-10-C` | Keep as reference | Held sensitive source. Route-only and age-appropriate adaptation need specialist and legal review. |
| [content/playbooks/ai-schoolwork.mdx](../../content/playbooks/ai-schoolwork.mdx) | `CUR-02-L3`, `CUR-02-L6`, `SIM-02-A` | Keep as reference | Separate neutral source-check and school-policy material from specialist image-risk content, which stays held. |
| [content/playbooks/critical-thinking.mdx](../../content/playbooks/critical-thinking.mdx) | `CUR-01-L3`, `CUR-03-L1`, `CUR-03-L3`, `MIS-03-B` | Keep as reference | Use origin and claim checks as source material. Add a dated source pack with admitted uncertainty. |
| [content/playbooks/crypto-finance.mdx](../../content/playbooks/crypto-finance.mdx) | `CUR-11-L4` | Keep as reference | Use as an adult-only review lead. Verify regulated sources and avoid investment advice. |
| [content/playbooks/cyberbullying.mdx](../../content/playbooks/cyberbullying.mdx) | `CUR-10-L1`, `CUR-10-L2`, `CUR-10-L4` | Keep as reference | Held track material. Current support routes and age suitability need specialist review. |
| [content/playbooks/dark-patterns.mdx](../../content/playbooks/dark-patterns.mdx) | `CUR-04-L5`, `CUR-09-L1`, `CUR-17-L2` | Keep as reference | Use persuasive design examples. Replace investment or affordability implications with explicit fictional assumptions. |
| [content/playbooks/disclosure-scripts.mdx](../../content/playbooks/disclosure-scripts.mdx) | `CUR-05-L6`, `CUR-10-L2`, `MIS-10-B` | Keep as reference | Held adaptation. Preserve a supportive response without incident entry or a promise of secrecy. |
| [content/playbooks/doxxing-swatting.mdx](../../content/playbooks/doxxing-swatting.mdx) | `CUR-08-L5`, `CUR-10-L5` | Keep as reference | Use neutral public-footprint context only. Keep threats and incident guidance held. |
| [content/playbooks/gambling-loot-boxes.mdx](../../content/playbooks/gambling-loot-boxes.mdx) | `CUR-06-L4`, `CUR-17-L1`, `SIM-17-A` | Keep as reference | Use device spending distinctions and inert examples. Keep vulnerability-specific advice out of the baseline lesson. |
| [content/playbooks/grooming.mdx](../../content/playbooks/grooming.mdx) | `CUR-05-L2`, `SIM-05-A` | Keep as reference | Held sensitive source. Reuse only after specialist review approves the exact adaptation. |
| [content/playbooks/is-this-normal.mdx](../../content/playbooks/is-this-normal.mdx) | `CUR-09-L2`, `MIS-06-B` | Keep as reference | Use proportionate discussion framing. Recheck all population figures before citing them. |
| [content/playbooks/livestreaming.mdx](../../content/playbooks/livestreaming.mdx) | `CUR-06-L1`, `CUR-13-L3` | Keep as reference | Use neutral audience and comment boundaries. Keep coercion content held. |
| [content/playbooks/online-challenges.mdx](../../content/playbooks/online-challenges.mdx) | `CUR-03-L1`, `CUR-03-L6` | Keep as reference | Use general source checking and non-amplification. Keep dangerous or threat material outside draft exercises. |
| [content/playbooks/parasocial.mdx](../../content/playbooks/parasocial.mdx) | `CUR-05-L1`, `CUR-09-L4` | Keep as reference | Use general feed and creator-context concepts. Keep relationship-risk variants held. |
| [content/playbooks/pornography.mdx](../../content/playbooks/pornography.mdx) | `CUR-01-L5`, `CUR-10-L5` | Keep as reference | Hold sensitive material. Use benign sources for general check-scope teaching. |
| [content/playbooks/privacy-footprint.mdx](../../content/playbooks/privacy-footprint.mdx) | `CUR-08-L1`, `CUR-08-L5`, `CUR-16-L1` | Keep as reference | Use neutral visibility and location examples. Show combined clues only with synthetic inputs. |
| [content/playbooks/radicalisation.mdx](../../content/playbooks/radicalisation.mdx) | `CUR-10-L4` | Keep as reference | Held specialist review lead for official-route context only. |
| [content/playbooks/room-by-room.mdx](../../content/playbooks/room-by-room.mdx) | `CUR-01-L5`, `MIS-01-A` | Keep as reference | Use shared device categories and explain what each setting does. No network test follows from a checklist completion. |
| [content/playbooks/scams-money-muling.mdx](../../content/playbooks/scams-money-muling.mdx) | `CUR-04-L1`, `CUR-13-L2`, `SIM-13-B` | Keep as reference | Use defensive recognition cues with inert examples and independently checked next steps. |
| [content/playbooks/screen-time-sleep.mdx](../../content/playbooks/screen-time-sleep.mdx) | `CUR-09-L2`, `CUR-09-L3`, `MIS-09-A` | Keep as reference | Use routine and notification ideas as reversible choices. Review claims before reuse. |
| [content/playbooks/self-harm.mdx](../../content/playbooks/self-harm.mdx) | `CUR-10-L4` | Keep as reference | Held signposting lead only. Do not use it to write a new assessment or infer a learner's situation. |
| [content/playbooks/sexting-nudes.mdx](../../content/playbooks/sexting-nudes.mdx) | `CUR-10-L5`, `SIM-10-C` | Keep as reference | Held sensitive reference. Keep all incident material outside input and use only specialist-reviewed non-graphic routes. |
| [content/playbooks/sextortion.mdx](../../content/playbooks/sextortion.mdx) | `CUR-10-L5`, `SIM-10-C` | Keep as reference | Held safeguarding and jurisdiction review lead. Preserve the canonical signposting boundary. |

## Earlier scenario drafts

Sources [scenario data](../../lib/ai-safety-scenarios.ts) and [scenario pack](../../63_AI_Safety_Course_Scenario_Trainer_Content.md). All eight source scenarios are held for safeguarding, with additional legal review for the Image Pressure Route-Out scenario. The draft trainer has no public route in this baseline. The review states belong to the actual authored scenarios and carry over until the exact adaptations are cleared.

| Source ID | Scenario | Target IDs | Disposition | Adaptation |
| --- | --- | --- | --- | --- |
| `SCN-VBT-001` | Confident AI Answer | `CUR-02-L2`, `SIM-02-A` | Extend after review, held | Reuse source-check choices as a draft. Add the specific fictional homework reference and alternative rationale after review. |
| `SCN-PRI-001` | Private Disclosure Into Chatbot | `CUR-02-L4`, `SIM-02-B` | Extend after review, held | Use a new synthetic example and retain the privacy-preserving branching structure. Keep all incident disclosure strands held. |
| `SCN-AIC-001` | Companion-Style Attachment | `CUR-14-L1`, `SIM-14-A` | Extend after review, held | Retain the authored boundary feedback as a gated source. Keep child and teen Lab 14 variants held. |
| `SCN-SMI-001` | Convincing Generated Media | `CUR-03-L1`, `SIM-03-A` | Extend after review, held | Use the verification structure for a dated contextual mismatch and inert media. The historical scenario needs review. |
| `SCN-SMI-002` | Image Pressure Route-Out | `CUR-10-L5`, `SIM-10-C` | Extend after review, held | Held for safeguarding and legal review. Use only non-graphic, no-disclosure wording approved for the target. |
| `SCN-GRM-001` | Move-Apps Secrecy Pressure | `CUR-05-L2`, `SIM-05-A` | Extend after review, held | Held for safeguarding review. Keep the pressure topic and route entirely outside a live surface. |
| `SCN-SCF-001` | Urgent Money Or Code Request | `CUR-04-L1`, `CUR-04-L4`, `SIM-04-A` | Extend after review, held | Use the independent-check idea. Write the target's specific fictional parcel request and never attach a live action. |
| `SCN-HCM-001` | Upsetting Or Harmful Content | `CUR-10-L4`, `SIM-10-B` | Extend after review, held | Held for safeguarding review. Retain only the reviewed non-amplification and route choices after review. |

## Workbook, printable and media sources

Keep these as linked references or presentation components. Canonical activity wording should have one owner even where the older packs overlap.

| Pinned source | Target IDs | Disposition | Reuse scope |
| --- | --- | --- | --- |
| [51_AI_Readiness_Lab_Curriculum_Spec.md](../../51_AI_Readiness_Lab_Curriculum_Spec.md) | `CUR-02-L1`, `CUR-02-L5`, `CUR-02-L6` | Keep as reference | Curriculum and age-band scope. Reuse objectives and adapt to the 18-pathway structure. |
| [52_AI_Readiness_Lab_Lesson_Plans.md](../../52_AI_Readiness_Lab_Lesson_Plans.md) | `CUR-02-L1`, `CUR-02-L4`, `CUR-02-L6`, `CUR-03-L1`, `CUR-14-L2` | Keep as reference | Facilitator plans and authored family activities. Adapt to the declared role and turn prompts into bounded inert examples where needed. |
| [53_AI_Readiness_Lab_Parent_Workbook.md](../../53_AI_Readiness_Lab_Parent_Workbook.md) | `MIS-02-A`, `MIS-02-B`, `MIS-03-B` | Keep as reference | Worksheets 1 and 4 support the use agreement. Worksheet 6 supports corroboration. Check current sources and use fictional input. |
| [54_AI_Readiness_Lab_Offer_and_Taster.md](../../54_AI_Readiness_Lab_Offer_and_Taster.md) | `CUR-02-L5` | Keep as reference | Taster as an editorial lead for a small learning activity. Derive claims from accepted content and user evidence. |
| [55_AI_Readiness_Lab_Complete_Course_Pack.md](../../55_AI_Readiness_Lab_Complete_Course_Pack.md) | `CUR-02-L2`, `CUR-02-L5`, `CUR-03-L1`, `CUR-14-L2`, `MIS-02-A`, `MIS-02-B` | Keep as reference | Complete pack overlaps the spec, facilitator plans and workbook. Reuse a single authoritative activity per objective after comparing versions. |
| [63_AI_Safety_Course_Scenario_Trainer_Content.md](../../63_AI_Safety_Course_Scenario_Trainer_Content.md) | `SIM-02-A`, `SIM-02-B`, `SIM-03-A`, `SIM-04-A`, `SIM-05-A`, `SIM-10-B`, `SIM-10-C`, `SIM-14-A` | Keep as reference | Historical companion prose for the eight scenario IDs above. Preserve review holds and avoid separate drifting variants. |
| [32_AgeBand_Cards_and_Weekend_Checklists.md](../../32_AgeBand_Cards_and_Weekend_Checklists.md) | `MIS-01-A`, `MIS-06-A` | Keep as reference | Source prompts for a printable starter map and one adult-confirmed step. Verify applicability and remove duplicate instructions. |
| [33_Printable_AgeBand_Cards.html](../../33_Printable_AgeBand_Cards.html) | `MIS-01-A`, `MIS-06-A` | Keep as reference | Existing printable layout and card structure. Source instructions separately. |
| [81_AI_Safety_Course_Founding_Pilot_Printable_Pack.html](../../81_AI_Safety_Course_Founding_Pilot_Printable_Pack.html) | `MIS-02-A`, `MIS-05-B`, `MIS-10-A` | Keep as reference | Draft print structure and worksheet ideas. Keep sensitive routes outside customer material until specialist review. |
| [app/checklist/page.tsx](../../app/checklist/page.tsx) | `MIS-01-A`, `MIS-06-A` | Keep as reference | Existing printable checklist route. Reuse print presentation with the new mission data boundary. |
| [app/library/first-phone/pack/page.tsx](../../app/library/first-phone/pack/page.tsx) | `MIS-06-A`, `MIS-09-B`, `MIS-12-B` | Keep as reference | Existing dated checklist, agreement, conversation and recheck pack. Reuse components and do not treat any setup tick as a technical receipt. |
| [blocks/action/action.family-agreement.all.mdx](../../blocks/action/action.family-agreement.all.mdx) | `MIS-08-B`, `MIS-09-B` | Keep as reference | Existing family-agreement action material. Use one source-linked adult commitment and photo-sharing choice. |
| [blocks/conversation/conversation.first-phone.11-12.mdx](../../blocks/conversation/conversation.first-phone.11-12.mdx) | `MIS-01-B` | Keep as reference | Existing first-phone conversation fragment. Retain the applicable content review gate before adaptation. |
| [lib/media-manifest.ts](../../lib/media-manifest.ts) | `SIM-03-B` | Keep as reference | Keep the existing bounded audio integrity and transcript-pairing mechanism as an implementation reference. The pinned tree has no committed WAV, MP3, M4A, WebM or MP4 recordings. The familiar-voice asset still needs consent, rights, transcript and accessibility evidence. |

## Coverage and authoring gaps

The plan defines 174 target records across 18 tracks, comprising 90 lessons, 48 simulations and 36 missions. 80 have candidate learning, practice, tool or earlier scenario source material. 20 have reference material only and still need a new exercise. 74 have no scoped source mapping and are marked missing. Candidate learning material can be a partial concept or reusable activity and does not establish a completed target. Review holds apply across all three columns.

| Track | Candidate adaptation source | Reference only | Missing |
| --- | --- | --- | --- |
| 01 Foundations | `CUR-01-L1`, `CUR-01-L2`, `CUR-01-L4`, `CUR-01-L6`, `MIS-01-A`, `MIS-01-B` | `CUR-01-L3`, `CUR-01-L5` | `SIM-01-A`, `SIM-01-B`, `SIM-01-C` |
| 02 Using AI | `CUR-02-L1`, `CUR-02-L2`, `CUR-02-L4`, `CUR-02-L5`, `CUR-02-L6`, `MIS-02-A`, `MIS-02-B`, `SIM-02-A`, `SIM-02-B` | `CUR-02-L3` | `SIM-02-C` |
| 03 Media and provenance | `CUR-03-L1`, `CUR-03-L3`, `CUR-03-L5`, `CUR-03-L6`, `MIS-03-A`, `SIM-03-A` | `MIS-03-B`, `SIM-03-B` | `CUR-03-L2`, `CUR-03-L4`, `SIM-03-C` |
| 04 Scams | `CUR-04-L1`, `CUR-04-L4`, `SIM-04-A` | `CUR-04-L5`, `MIS-04-B` | `CUR-04-L2`, `CUR-04-L3`, `CUR-04-L6`, `MIS-04-A`, `SIM-04-B`, `SIM-04-C` |
| 05 Relationships | `CUR-05-L2`, `CUR-05-L5`, `CUR-05-L6`, `MIS-05-B`, `SIM-05-A` | `CUR-05-L1` | `CUR-05-L3`, `CUR-05-L4`, `MIS-05-A`, `SIM-05-B`, `SIM-05-C` |
| 06 Gaming and messaging | `CUR-06-L1`, `CUR-06-L2`, `CUR-06-L4`, `CUR-06-L5`, `MIS-06-A`, `MIS-06-B` | `CUR-06-L6` | `CUR-06-L3`, `SIM-06-A`, `SIM-06-B`, `SIM-06-C` |
| 07 Accounts and devices | — | — | `CUR-07-L1`, `CUR-07-L2`, `CUR-07-L3`, `CUR-07-L4`, `CUR-07-L5`, `CUR-07-L6`, `MIS-07-A`, `MIS-07-B`, `SIM-07-A`, `SIM-07-B`, `SIM-07-C` |
| 08 Privacy | `CUR-08-L1`, `CUR-08-L2`, `CUR-08-L3`, `CUR-08-L4`, `CUR-08-L5`, `CUR-08-L6`, `MIS-08-B`, `SIM-08-B`, `SIM-08-C` | — | `MIS-08-A`, `SIM-08-A` |
| 09 Wellbeing | `CUR-09-L1`, `CUR-09-L2`, `CUR-09-L3`, `CUR-09-L4`, `CUR-09-L5`, `CUR-09-L6`, `MIS-09-A`, `MIS-09-B`, `SIM-09-A`, `SIM-09-B` | — | `SIM-09-C` |
| 10 Getting help | `CUR-10-L1`, `CUR-10-L2`, `CUR-10-L4`, `CUR-10-L5`, `MIS-10-A`, `MIS-10-B`, `SIM-10-B`, `SIM-10-C` | — | `CUR-10-L3`, `CUR-10-L6`, `SIM-10-A` |
| 11 Adult money and work | `CUR-11-L3` | `CUR-11-L4` | `CUR-11-L1`, `CUR-11-L2`, `CUR-11-L5`, `CUR-11-L6`, `MIS-11-A`, `MIS-11-B`, `SIM-11-A`, `SIM-11-B`, `SIM-11-C` |
| 12 Relatives | `CUR-12-L1`, `MIS-12-B` | — | `CUR-12-L2`, `CUR-12-L3`, `CUR-12-L4`, `CUR-12-L5`, `CUR-12-L6`, `MIS-12-A`, `SIM-12-A`, `SIM-12-B`, `SIM-12-C` |
| 13 Creating and earning | `CUR-13-L1` | `CUR-13-L2`, `CUR-13-L3`, `SIM-13-B` | `MIS-13-A`, `MIS-13-B`, `SIM-13-A` |
| 14 AI companions and permissions | `CUR-14-L1`, `SIM-14-A` | `CUR-14-L2`, `CUR-14-L3`, `MIS-14-B` | `MIS-14-A`, `SIM-14-B` |
| 15 Household resilience | `CUR-15-L3`, `SIM-15-B` | — | `CUR-15-L1`, `CUR-15-L2`, `MIS-15-A`, `MIS-15-B`, `SIM-15-A` |
| 16 Changing access | `CUR-16-L1` | `CUR-16-L2`, `MIS-16-B`, `SIM-16-B` | `CUR-16-L3`, `MIS-16-A`, `SIM-16-A` |
| 17 Purchase commitments | `CUR-17-L1`, `MIS-17-A`, `SIM-17-A` | `CUR-17-L2` | `CUR-17-L3`, `MIS-17-B`, `SIM-17-B` |
| 18 Shared devices and independence | `CUR-18-L1`, `CUR-18-L3`, `MIS-18-A`, `MIS-18-B`, `SIM-18-A`, `SIM-18-B` | — | `CUR-18-L2` |


## Carry-forward decisions

- Keep the first-phone plan, set-up walkthrough and handover pack as the implementation of their existing journeys. The new Mac setup and interpretation targets require the proposed test scope, three outcomes and receipt. The router and phone guidance supply background.
- Keep the console overview and individual console references. A versioned exercise should cite the precise console source. Keep the general YouTube guide and the Kids and Supervised records where they cover different modes. For ChatGPT and Gemini, prefer the appropriate account-specific source for steps and use the overview for context.
- Reuse the authored source-check and private-example activities across Track 02 and the relevant Track 03 lesson without copying the same objective into separate live variants. Reference existing tool and guide IDs from mission records.
- Keep Tracks 05 and 10, `CUR-06-L5`, `SIM-06-B`, the child and teen variants of Lab 14, and `CUR-16-L3` held. Keep material on grooming, threats, intimate images, self-harm and coercion held across adjacent targets as well. The historical held course and draft scenarios retain their review status.
- Keep platform, payment, helper and account actions in simulations inert. For any practical adult-controlled mission, document the official action route, stop conditions, observable outcome and data boundary. A user-confirmed step never becomes an observed device or service result.
- Before any target is published, validate exact sources, recorded scope and release approvals and include the underlying mechanism evidence where needed. Track 07's initial Mac items and Track 04's initial checker items keep their prototype and human-evidence gates.

## KW168 guidance mapping

The tables above record reuse in the original plan. This separate inventory tracks work still needed to compare the curriculum with RSHE and UKCIS guidance. A row records neither release nor external review.

Use one row per [numbered Academy track](../../content/academy/), [age track](../../lib/academy/tracks.ts), [household programme](../../lib/programmes/catalogue.ts) and session of [AI, Fakes & What to Trust](../../lib/course/sessions.ts). Numbered tracks include draft and held material across all variants.

Keep `mapping needed` and both dashes until the outcome has been checked. Then enter the guidance title and specific outcome, the edition (including its year or version number) and the guidance publication date (`YYYY-MM-DD`).

| KW168 item | ID | Guidance outcome | Guidance edition | Guidance date |
| --- | --- | --- | --- | --- |
| Track | `01` | mapping needed | — | — |
| Track | `02` | mapping needed | — | — |
| Track | `03` | mapping needed | — | — |
| Track | `04` | mapping needed | — | — |
| Track | `05` | mapping needed | — | — |
| Track | `06` | mapping needed | — | — |
| Track | `07` | mapping needed | — | — |
| Track | `08` | mapping needed | — | — |
| Track | `09` | mapping needed | — | — |
| Track | `10` | mapping needed | — | — |
| Track | `11` | mapping needed | — | — |
| Track | `12` | mapping needed | — | — |
| Track | `13` | mapping needed | — | — |
| Track | `14` | mapping needed | — | — |
| Track | `15` | mapping needed | — | — |
| Track | `16` | mapping needed | — | — |
| Track | `17` | mapping needed | — | — |
| Track | `18` | mapping needed | — | — |
| Age track | `8-10` | mapping needed | — | — |
| Age track | `11-12` | mapping needed | — | — |
| Age track | `13-14` | mapping needed | — | — |
| Age track | `15-16` | mapping needed | — | — |
| Age track | `17-18` | mapping needed | — | — |
| Age track | `adults` | mapping needed | — | — |
| Programme | `new-device` | mapping needed | — | — |
| Programme | `first-ai-app` | mapping needed | — | — |
| Programme | `secondary-school` | mapping needed | — | — |
| Programme | `relative-online` | mapping needed | — | — |
| Programme | `travel` | mapping needed | — | — |
| Programme | `new-console` | mapping needed | — | — |
| Session | `the-voice-and-the-ask` | mapping needed | — | — |
| Session | `ai-writes-it-doesnt-know` | mapping needed | — | — |
| Session | `a-source-can-exist` | mapping needed | — | — |
| Session | `what-never-goes-in` | mapping needed | — | — |
| Session | `ai-and-schoolwork` | mapping needed | — | — |
| Session | `real-changed-or-cant-tell-yet` | mapping needed | — | — |
| Session | `who-posted-it-first` | mapping needed | — | — |
| Session | `the-code-on-your-phone` | mapping needed | — | — |
| Session | `when-you-cant-tell` | mapping needed | — | — |
| Session | `our-family-plan` | mapping needed | — | — |
