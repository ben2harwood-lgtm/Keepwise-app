# Store listing drafts (App Store and Google Play), version 1

Status: draft v2, 21 Dec 2026, for the redesigned app (full offering, checker off). Not submitted. Every line below is
pending Ben's approval (CLM-5402 to CLM-5413; the subtitle is the home page's own line, "Family safety for the AI age" in app/page.tsx, so it needs no separate claim). The earlier approved minimal text (CLM-167 to CLM-169) stays as
the fallback if a feature below isn't live at submission. The copy follows the content rules: no "safe",
"protected" or "guarantee", no claim to detect fakes or scams. It leaves out prices, memberships and buying,
because Apple doesn't allow app metadata to point to purchases made outside the app (rule 3.1.3). Checked by
`tests/mobile/listing.test.ts` against the gate's never-claims.

**Only describe what the submitted build does.** Each description section depends on something being live at
submission. Drop the section (and its keyword) if its dependency isn't met:

| Section | Needs at submission |
| --- | --- |
| Who to contact, code word, first hour, reminders, guides | Ships today (bundled pages and free site) |
| Face ID or fingerprint on the code word and plan | A3 merged (PR 370) |
| Family course | The course released on keepwise.uk (held today; it may open early). Without it, use the no-course version below: guides heading "GUIDES", its text ending after "AI.", no `course` keyword, no Course session screenshot |
| Your household plan, offline plan | Sign-in live on keepwise.uk (R0m or R1) and A4 merged |
| Home Screen widgets | Widgets built for that store's app. A5 (PR 418) is Android only and not merged on 22 Dec: the App Store description never has the section; Play's adds it only if PR 418 is in the build |
| Members' features in "Your household plan" | Each one actually switched on in the release at submission (on 3 Jan planned: this week's steps, family check-in, family updates, keep a copy of your plan). If Ben chooses a free-first iPhone app (not decided), drop the section there |

Never describe, on 3 Jan: sharing between adults, breach checks, a message, link or photo checker, AI answers,
The Light, the under-16 plan or the research hub. The code word is the spoken word only.

See [STORE-PACK-V1.md](STORE-PACK-V1.md) for privacy answers, review risks, reviewer notes and the release order.

## Both stores

- **Name:** KeepWise
- **Developer name:** Use the company's full name from `NEXT_PUBLIC_LEGAL_NAME` for the company account.
- **Category:** Lifestyle (primary), Education (secondary). Play: Lifestyle. Never the Kids category.
- **Support URL:** https://keepwise.uk/trust · **Privacy policy:** https://keepwise.uk/privacy
- **Age rating:** Answer the questionnaire from the build. The offline emergency page and the guides name
  sextortion, grooming and self-harm services, so answer "mature or suggestive themes" and "medical or treatment
  information" honestly as infrequent. Expect 13+ (Apple) and PEGI 12 or Teen (Play). No user-generated
  content, messaging, social media, advertising or unrestricted web access.

## App Store

- **Subtitle (30 max):** Family safety for the AI age
- **Promotional text (170 max):** Who to call works with no signal. A family code word, check-in reminders, step-by-step guides and a family course, together in one calm place.
- **Keywords (100 max):** family,parents,scam,AI,deepfake,code word,online,guides,course,phone,fraud,grandparent,check-in
- **Description:**

> Voices, faces and texts can now be faked with AI. KeepWise gives your family one plan for it: what to check, who to call and what to agree together, from a child's first phone to a grandparent's landline.
>
> WHO TO CONTACT, EVEN OFFLINE
> Scams, blackmail, images shared without consent, a child in distress: the right UK service for each, with tap-to-call. It opens with no signal and never sits behind a lock.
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
> Choose a reminder for a ten-minute family check-in every month or every three months. It's set on your phone.
>
> PRIVATE BY DESIGN
> No ads, no tracking, no third-party analytics.
>
> KeepWise doesn't handle emergencies. If someone is in immediate danger, call 999.

- **What's New (1.0):** First release.

**No-course version (pending Ben, with CLM-5402 to 5413):**
- Promotional text: Who to call works with no signal. A family code word, check-in reminders and step-by-step guides, together in one calm place.
- Play short description: Who to call offline, a family code word, check-in reminders and guides.

## Google Play

- **Short description (80 max):** Who to call offline, a family code word, reminders, guides and a family course.
- **Full description:** the App Store description above, plus this section after QUIET CHECK-IN REMINDERS, only
  if A5 (PR 418, Android widgets) is in the build:

  > HOME SCREEN WIDGETS
  > Who to contact, your next check-in and your code word, one tap from your Home Screen.
- **Data safety:** see STORE-PACK-V1.md section 4. In short: the app's own screens collect nothing. Signing in
  sends the adult's email address to KeepWise's sign-in service. Data is encrypted in transit. Users can ask for
  their account to be deleted in the app, at https://keepwise.uk/account/delete, or by emailing support
  (deleted by emailing support at hello@keepwise.uk). Confirm the address works before submission.

## Screenshots

Draft captures of the restyled app are in the project files (store-apps/screenshots-draft), for layout and
caption planning only. Final store images must come from the signed builds on real devices: follow the
[signed-build retake procedure](SUBMISSION.md#retake-and-check-the-screenshots) and frame them with
`mobile/store/shots.cjs`.

| File | Store | Size |
| --- | --- | --- |
| `iphone-6.9-1..6.png` | App Store iPhone 6.9" | 1320 × 2868 |
| `ipad-13-1..6.png` | App Store iPad 13" | 2064 × 2752 |
| `android-phone-1..6.png` | Google Play phone | 1080 × 2340 |
| `play-feature-graphic.png` | Google Play feature graphic | 1024 × 500 |

Order: 1 Home, 2 Who to contact, 3 Learn, 4 Course session, 5 Guides, 6 Family code word.
