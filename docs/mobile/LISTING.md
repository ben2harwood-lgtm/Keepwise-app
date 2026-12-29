# Store listing drafts (App Store and Google Play), version 1

Status: draft v3, 28 Dec 2026, after the outside review Q06 (Astra, findings J01-1 to J01-21). Not submitted.
The store text to use is the **version 3** section below. Every new or changed public line in it is marked
**pending Ben + Astra** with a claim id (CLM-9300 to CLM-9318, registered as pending-ben in content/claims/register.json).
The subtitle, the 999 line and the copyright line are registered as CLM-9319, CLM-9320 and CLM-9321 (pending-ben). Lines kept word for word from
version 2 keep their ids (CLM-5404, CLM-5407, CLM-5410) and are still pending Ben; CLM-5405 stays pending, held for Ben.
The version 2 lines that version 3 replaces (CLM-5402, 5403, 5406, 5408, 5409, 5411, 5412, 5413) are withdrawn in the register. The version 2
text is kept further down only as a record and must not be pasted. The old minimal fallback (CLM-167 to CLM-169) is
retired: there is one January release with the full feature set (STORE-PACK-V1.md section 1), not a smaller one.

What changed from version 2 and why: the iPhone and iPad app sells the membership as an Apple auto-renewing
subscription (Apple 3.1.1; built on the Apple subscriptions branch, commit 0ccfd42ee, which joins the launch build
before submission; switched by `KEEPWISE_APPLE_IAP` through `appleIapEnabled()`, and sales open only when
`appleSalesOpen` adds the release and holding-page checks), so the
App Store text must say which parts need a membership and how it renews (Apple 2.3.2), and must carry Terms of Use and
privacy links. The Android app sells nothing (Google Play consumption-only), so its text says memberships can't be
bought in the app. Emergency wording: the Who to contact section is removed from version 3 pending Ben, and no new emergency claim is added (see
"Emergency wording held for Ben" below). The content rules still apply: no "safe", "protected" or "guarantee", no
claim to detect fakes or scams, no prices in the listing text, and nothing on Android that leads to buying elsewhere.
Checked by `tests/mobile/listing.test.ts`, which reads only the version 3 text.

**Only describe what the submitted build does.** Each description section depends on something being live at
submission. Drop the section (and its keyword) if its dependency isn't met:

| Section | Needs at submission |
| --- | --- |
| Who to contact, code word, first hour, reminders, guides | Ships today (bundled pages and free site) |
| Face ID or fingerprint on the code word and plan | A3 merged (PR 370) |
| Family course | The course released on keepwise.uk (held today; it may open early). If it ever does not ship (it ships in January), drop the course (the v2 no-course block below is not used): guides heading "GUIDES", its text ending after "AI.", no `course` keyword, no Course session screenshot |
| Your household plan, offline plan | Sign-in live on keepwise.uk (R0m or R1) and A4 merged |
| Home Screen widgets | A5 merged (Android) and N5 built (iPhone, in 2351a56b8). Each listing keeps it out until STORE-PACK-V1.md section 6 step 9 passes on that store's signed build |
| Members' features in "Your household plan" | Each one actually switched on in the release at submission (on 3 Jan planned: this week's steps, family check-in, family updates, keep a copy of your plan). If Ben chooses a free-first iPhone app (not decided), drop the section there |

Never describe, on 3 Jan: sharing between adults, breach checks, a message, link or photo checker, AI answers,
The Light, the under-16 plan or the research hub. The code word is the spoken word only.

See [STORE-PACK-V1.md](STORE-PACK-V1.md) for privacy answers, review risks, reviewer notes and the release order.

Version 3 rule (Q06 J01-5): the table above says what must be merged; that is not enough. Each version 3 section
also names the real-device step in STORE-PACK-V1.md section 6 that proves it on the **same signed release build**.
A section, and any keyword or caption for it, stays out of the listing until that step has passed and is recorded.
Widgets: iPhone Home Screen widgets are built (N5, WidgetKit extension `uk.keepwise.app.Widgets`, in commit
2351a56b8), so the "(Android)" limits commit c7ef4389 added here and to the reviewer note are dropped. The rule above
still applies: the iPhone listing leaves widgets out until the iPhone widget step in section 6 passes on a device; until
then the App Store copy leaves the HOME SCREEN WIDGETS section out (it is marked conditional in the version 3 text below).

## Both stores

- **Name:** KeepWise. Ben confirms the name is free to use in both stores before the app records are made: an
  unrelated "Keepwise" reminder app is already on Google Play (Q06 answer 1).
- **Developer name:** The company's full registered name from `NEXT_PUBLIC_LEGAL_NAME` (Ben checks it matches the
  verified developer account; a trading name only through Apple's developer-name process).
- **Category:** Lifestyle (primary), Education (secondary). Play: Lifestyle. Never the Kids category, never "Made for
  Kids". Play target audience: Ben decides from the assessment in STORE-PACK-V1.md section 2 (adults only, or adults
  and children together with Google's Families rules).
- **Support URL:** https://keepwise.uk/trust · **Privacy policy:** https://keepwise.uk/privacy · **Terms of Use:**
  https://keepwise.uk/terms (open each signed out on a phone before submission; none may show the holding page)
- **Age rating:** No rating is predicted here. Ben (or the person he names) answers Apple's and Google's
  questionnaires from the full January build, with every launch page on (household sharing is off at launch), and uses the
  rating they give (STORE-PACK-V1.md section 2, "Age rating"). RELEASE.md no longer fixes 4+ once commit c7ef4389
  is merged.

## Version 3 store text (28 Dec 2026, pending Ben + Astra)

<!-- store-text v3 start -->

### App Store (iPhone and iPad)

- **Subtitle (30 max):** Family safety for the AI age
- **Copyright:** 2026 FRM SYSTEMS LTD
- **Promotional text (170 max):** A code word card, check-in reminders, step-by-step guides and a family course in one calm place. Member lessons need a paid membership.
- **Keywords (100 max):** family,parents,scam,deepfake,code word,online,guides,course,phone,fraud,grandparent,check-in
- **Description:**

> Voices, faces and texts can now be faked with AI. KeepWise gives your family one plan for it: what to check, who to call and what to agree together, from a child's first phone to a grandparent's landline.
>
> A FAMILY CODE WORD
> Agree a private family code word. If someone asks for money, pause and check using a number you already trust. On iPhone and iPad you can keep your code word card and saved plan behind Face ID, Touch ID or your device passcode.
>
> THE FIRST HOUR AFTER A SCAM
> What to do, in order, if money has moved or an account has been taken over.
>
> GUIDES AND A FAMILY COURSE
> Step-by-step guides for phones, apps, games and AI, and a family course to work through together. Some guides are free. The full guide library and member course lessons need a paid membership.
>
> YOUR HOUSEHOLD PLAN
> Sign in with an active membership to see your family's plan and check-ins. With the lock on, a plan you've opened on this device can be read without a connection: for up to seven days if you chose to stay signed in on this device, or for an hour after signing in if you didn't.
>
> QUIET CHECK-IN REMINDERS
> Choose a reminder for a ten-minute family check-in every month or every three months. It's set on this device.

*Conditional: the HOME SCREEN WIDGETS section below goes into each store's description only once STORE-PACK-V1.md
section 6 step 9 has passed on that platform's signed release build (iPhone and iPad for the App Store, Android for
Google Play). Until then, delete it, as the note at the top of this file says.*

> HOME SCREEN WIDGETS
> Add a widget to open Who to contact or go to your family code word card.
>
> MEMBERSHIP
> KeepWise is free to download. Who to contact, the code word card, check-in reminders and some guides work without signing in. The full guide library, member course lessons and your household plan need an active paid membership. You can subscribe in the app through Apple. Subscriptions renew automatically, and you keep paying, until you cancel. You can cancel at any time in your Apple Account settings, with no notice period. To avoid the next payment, it’s best to cancel at least 24 hours before the renewal date, because Apple may take the payment up to 24 hours early. Cancelling later doesn’t take away your legal rights. If you already have a membership, sign in to use it.
>
> PRIVATE BY DESIGN
> No ads, and no tracking across other companies' apps or websites.
>
> Terms of Use: https://keepwise.uk/terms. Privacy notice: https://keepwise.uk/privacy.
>
> Apple's standard licence agreement (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/.
>
> KeepWise doesn't handle emergencies. If someone is in immediate danger, call 999.

The Who to contact section of the description is **held for Ben** (emergency wording; see below). Until he decides,
the section is removed from the version 3 description; nothing above adds a new emergency claim.

No "What's New" text: App Store Connect doesn't offer that field for a first version (Q06 J01-6).

App Store Connect **License Agreement**: Apple's standard EULA only, for January (roll-117 Q01 J01-2), linked in the
description and on the purchase screen. No custom EULA. /terms must contain the subscription terms before the
purchase journey is tested (Q06 J01-2; STORE-PACK-V1.md section 5, steps 5 and 8).

### Google Play (Android)

- **Short description (80 max):** A code word card, check-in reminders, step-by-step guides and a family course.
- **Full description:** the App Store description above, with these changes:
  1. In A FAMILY CODE WORD, the last sentence reads: "You can keep your code word card and saved plan behind your fingerprint, face or screen lock, where your phone supports it."
  2. The MEMBERSHIP section reads: "KeepWise is free to download. Who to contact, the code word card, check-in reminders and some guides work without signing in. The full guide library, member course lessons and your household plan need an active paid membership. If you already have a KeepWise membership, sign in to use it. Memberships can't be bought in this app."
  3. Apple's licence agreement line is left out (Android has none), and after the 999 line comes this line (roll-112
     Q03 J01-4, Google's government-information rule; CLM-9323, pending Ben + Astra):
     > KeepWise is independent and doesn't represent the government, the police or the NHS. Official sources for the public service contacts in the app: 999 and 101, police.uk; 111, nhs.uk; CEOP, ceop.police.uk; Report Fraud, reportfraud.police.uk; government help pages, gov.uk, gov.wales, mygov.scot and nidirect.gov.uk.
  4. With the Health apps declaration ticked (STORE-PACK-V1.md section 2), the description ends with this line
     (roll-117 Q05 J01-1; CLM-9325, pending Ben + Astra):
     > KeepWise is not a medical device and does not diagnose, treat, cure or prevent any medical condition. Consult a healthcare professional for medical advice, diagnosis or treatment.
- **Data safety:** STORE-PACK-V1.md section 4, the full-launch inventory. There is no short answer: the website
  inside the app is part of the app for both stores, so sign-in, payment records and security records
  all count. Household sharing is off at launch (Ben, 29 Dec): leave out the lines only sharing collects (Q06 J01-10).

<!-- store-text v3 end -->

### Claim ids for the version 3 lines (all pending Ben + Astra; registered as pending-ben)

| Claim id | Line |
| --- | --- |
| CLM-9300 | App Store promotional text (replaces CLM-5402) |
| CLM-9301 | A FAMILY CODE WORD, first two sentences (replaces the first sentence of CLM-5406) |
| CLM-9302 | A FAMILY CODE WORD, iPhone and iPad lock sentence (Face ID, Touch ID or passcode; the lock uses `deviceOwnerAuthentication`, so it falls back to the passcode) |
| CLM-9303 | A FAMILY CODE WORD, Android lock sentence (`BIOMETRIC_STRONG` or `DEVICE_CREDENTIAL`) |
| CLM-9304 | GUIDES AND A FAMILY COURSE (replaces CLM-5408; drops "ten-session" and "lessons you can read offline" until section 6 proves them) |
| CLM-9305 | YOUR HOUSEHOLD PLAN (replaces CLM-5409). Ben confirms whether the plan needs a membership; if it does, the line says so |
| CLM-9306 | HOME SCREEN WIDGETS (replaces CLM-5411) |
| CLM-9307 | MEMBERSHIP, App Store version (new; Apple 2.3.2) |
| CLM-9308 | MEMBERSHIP, Google Play version (new) |
| CLM-9309 | PRIVATE BY DESIGN (replaces CLM-5412; drops "no third-party analytics" until the archive and network check in STORE-PACK-V1.md section 4 shows it) |
| CLM-9310 | Terms of Use and privacy links line (new; Apple subscription metadata) |
| CLM-9324 | Apple's standard licence agreement (EULA) link, App Store only (roll-112 Q01 J01-2; only with Apple's standard EULA) |
| CLM-9323 | Google Play only: KeepWise is independent of the government, police and NHS, and where its contact details come from (roll-112 Q03 J01-4) |
| CLM-9325 | Google Play only: medical disclaimer at the end of the description (roll-117 Q05 J01-1; needed with the Health apps declaration) |
| CLM-9311 | Google Play short description (replaces CLM-5403) |
| CLM-9312 to CLM-9315 | Screenshot captions (see Screenshots). CLM-9316 is withdrawn (29 Dec) |
| CLM-9317, CLM-9318 | Apple and Google reviewer notes (STORE-PACK-V1.md section 3; replace CLM-5413) |
| CLM-9319 | App Store subtitle (the home page's own line, unchanged) |
| CLM-9320 | The 999 line (existing emergency wording, unchanged) |

Kept word for word, ids unchanged: the opening paragraph (CLM-5404), THE FIRST
HOUR AFTER A SCAM (CLM-5407) and QUIET CHECK-IN REMINDERS (CLM-5410). Kept word for word with new ids: subtitle (the
home page's own line, CLM-9319) and the 999 line (existing emergency wording, unchanged, CLM-9320). Before Ben approves: confirm the opening paragraph's first-phone and landline references are both
covered by the build; check THE FIRST HOUR steps against current police and Action Fraud guidance; and test both the
monthly and the three-monthly reminder, including switching it off (STORE-PACK-V1.md section 6, step 4).

Which parts are free: the MEMBERSHIP lines say the code word, reminders and some guides work without a membership.
Before approval, check this list against the January build's own access rules (`lib/launch.ts` and the member
routes), and add any other free feature only if it is really free.

### Emergency wording held for Ben (not changed here)

The outside review wants these lines changed. They touch emergency help, so nothing here rewrites them; Ben decides
each, with Astra's proposed wording beside it.

1. **Who to contact section (CLM-5405).** Review J01-4: reading an offline list doesn't mean a call can be made
   without signal; an iPad may need an iPhone or another calling service to call; "never sits behind a lock" can't
   cover the device lock or Apple's own app lock. Astra's proposal: "Read UK help contacts without an internet
   connection or KeepWise sign-in. Calls, messages and websites need a suitable connection and device." The
   already-approved CLM-168 ("Read UK contact numbers offline. Calls, texts and websites need service.") is another
   option for Ben.
2. **Promotional text opening "Who to call works with no signal" (CLM-5402).** Version 3's promotional text leaves
   the directory out. Astra's proposal puts it back as "Read UK help contacts offline." Ben decides whether to.
3. **Play short description "Who to call offline" (CLM-5403).** Version 3 leaves it out. Astra's proposal: "UK help
   contacts offline, a family code word and check-in reminders."
4. **Screenshot 2 caption.** It uses the approved CLM-168 unchanged. Astra's wording would change it; Ben decides.
5. **The widget line (CLM-9306) names Who to contact** as somewhere the widget opens. That is navigation, not a
   promise about calls; Ben confirms he is content with it.
6. **The 999 line** is unchanged; Astra passes it.
7. **Reviewer-note statement (CLM-9317, STORE-PACK-V1.md section 3):** "Who to contact opens from the home screen
   without signing in and is bundled in the app. Please don't place real calls or texts." It is a statement about
   emergency help, so Ben approves it with the other emergency lines; it stays in the note only as he approves it.
   The Play note's "Who to contact is bundled in the app and can be read without KeepWise sign-in or an internet
   connection. Calls, texts and websites need a suitable connection and device." line is the same kind (roll-112
   Q03 J01-9: the older "never needs unlocking" wording is withdrawn).

## Superseded version 2 text (21 Dec 2026): a record only, do not paste

Replaced by version 3 above. Kept so the claim history (CLM-5402 to CLM-5413) stays readable.

### App Store (version 2)

- **Subtitle (30 max):** Family safety for the AI age
- **Promotional text (170 max):** Who to call works with no signal. A family code word, check-in reminders, step-by-step guides and a family course, together in one calm place.
- **Keywords (100 max):** family,parents,scam,AI,deepfake,code word,online,guides,course,phone,fraud,grandparent,check-in
- **Description:**

> Voices, faces and texts can now be faked with AI. KeepWise gives your family one plan for it: what to check, who to call and what to agree together, from a child's first phone to a grandparent's landline.
>
> WHO TO CONTACT, EVEN OFFLINE
> Scams, blackmail, images shared without consent, a child in distress: the right UK service for each, with tap-to-call. Read UK help contacts offline without signing in. Calls, messages and websites need a suitable connection and device.
>
> A FAMILY CODE WORD
> Agree a word only your family knows, for any call or message that asks for money. Keep it behind Face ID or your fingerprint.
>
> THE FIRST HOUR AFTER A SCAM
> What to do, in order, if money has moved or an account has been taken over.
>
> GUIDES AND A FAMILY COURSE
> Step-by-step guides for phones, apps, games and AI, and a ten-session course to work through together, with lessons you can read offline.
>
> YOUR HOUSEHOLD PLAN
> Sign in to see your family's plan, this week's actions and check-ins. The plan stays readable with no signal and opens with Face ID or your fingerprint.
>
> QUIET CHECK-IN REMINDERS
> Choose a reminder for a ten-minute family check-in every month or every three months. It's set on this device.
>
> PRIVATE BY DESIGN
> No ads, no tracking, no third-party analytics.
>
> KeepWise doesn't handle emergencies. If someone is in immediate danger, call 999.

- **What's New (1.0):** First release.

**No-course version: NOT USED, never paste.** The course ships in January, and this version-2 block uses held
emergency wording (pending Ben, with CLM-5402 to 5413). A record only:
- Promotional text: Who to call works with no signal. A family code word, check-in reminders and step-by-step guides, together in one calm place.
- Play short description: Who to call offline, a family code word, check-in reminders and guides.

### Google Play (version 2)

- **Short description (80 max):** Who to call offline, a family code word, reminders, guides and a family course.
- **Full description:** the App Store description above, plus this section after QUIET CHECK-IN REMINDERS, only
  if A5 (PR 418, Android widgets) is in the build:

  > HOME SCREEN WIDGETS
  > Who to contact, your next check-in and your code word, one tap from your Home Screen.
- **Data safety:** see STORE-PACK-V1.md section 4. (The version 2 short answer here was wrong and is
  removed: see Q06 J01-10.) Data is encrypted in transit. Users can ask for
  their account to be deleted in the app, at https://keepwise.uk/account/delete, or by emailing support
  (deleted by emailing support at hello@keepwise.uk). Confirm the address works before submission.

## Screenshots (the one specification; SUBMISSION.md follows it)

This is the only screenshot specification (Q06 J01-7). The older nine-image list in SUBMISSION.md is retired.
Draft captures of the restyled app in the project files (store-apps/screenshots-draft) are for layout and caption
planning only. Final store images come from the signed release builds on real devices, by the
[signed-build retake procedure](SUBMISSION.md#retake-and-check-the-screenshots).

| File | Store | Size |
| --- | --- | --- |
| `iphone-6.9-1..6.png` | App Store iPhone 6.9" | 1320 × 2868 |
| `ipad-13-1..6.png` | App Store iPad 13" | 2064 × 2752 |
| `android-phone-1..6.png` | Google Play phone | 1080 × 2340 |
| `play-feature-graphic.png` | Google Play feature graphic | 1024 × 500 |

| # | Screen | Caption (pending Ben + Astra unless marked) |
| --- | --- | --- |
| 1 | Home | CLM-9312: "Your family's plan, in one place", with the line "Household plan requires a paid membership." on the image (Apple 2.3.2; roll-117 Q05 J01-8) |
| 2 | Who to contact, top of the page, with no call or text started, cropped from the 999 band to the sentence "KeepWise can't take reports or send help." and ending straight after it, so no later paragraph or card shows (Apple 2.3.8; roll-117 Q05 J01-6) | CLM-168 (approved, unchanged): "Read UK contact numbers offline. Calls, texts and websites need service." Held for Ben with the emergency wording above |
| 3 | Family code word, locked or with the word hidden | CLM-9313: "A code word card on when to call back" |
| 4 | Guides | CLM-9314: "Step-by-step guides for phones, apps, games and AI". If the screen shows member-only guides, add "Full guide library needs a paid membership." (roll-117 Q05 J01-8) |
| 5 | A course session | CLM-9315: "A family course to work through together". If the session shown needs a membership, add the line "Member lesson: needs a paid membership." |
| 6 | Every device: the reminder screen with a reminder really scheduled on that phone. No public screenshot shows a price (Apple 2.3.7, "screenshots... should not include prices"; roll-112 Q05 J01-1). The Apple purchase screen goes only in each subscription's private review screenshot | CLM-167 (approved, unchanged): "Family check-in reminders". CLM-9316 ("Membership through Apple") is withdrawn and no longer a public caption |

Rules for every image (Apple 2.3.3, 2.3.8, 2.3.9):

- Fictional data only (the reviewer or a test account with made-up household details). No real names, emails,
  children's details or code words. Never show a code word.
- Mark paid content: any screen of member-only content carries the "Member lesson" line or equivalent.
- No simulated states: a reminder shows only if it was really scheduled on that device; never edit screen text.
- No share-to-check (checker) screens: the checker is off in January (STORE-PACK-V1.md section 1).
- No household sharing: no screen, caption or description line shows or mentions sharing a plan with another adult,
  inviting, asking to join or approving (sharing is off at launch, Ben 29 Dec).
- No prices on any device (Apple 2.3.7); Android also no buy buttons and nothing that leads to buying elsewhere.
- Suitable for a general audience: crop out any guide or emergency text that describes abuse in detail. The final
  general-audience check covers the app icons, any in-app purchase icons, the Play feature graphic and every image.
- App Store Connect also needs one **review screenshot of the purchase screen for each subscription** (this goes with
  the subscription, not in the public listing).

`mobile/store/shots.cjs` still frames the old three-image set with version 2 captions. Engineering updates it to
this six-image set once Ben and Astra approve the captions; until then it must not be used for the final images.
