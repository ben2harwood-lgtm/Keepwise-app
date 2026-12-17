# Store listing drafts (App Store and Google Play)

Status: drafts, 8 Dec 2026. Not submitted. Ben approves the wording before the first submission. The copy follows
the content rules: no "safe", "protected" or "guarantee", no claim to detect fakes or scams. It also leaves out
prices, memberships and buying, because Apple doesn't allow app metadata to point to purchases made outside the app
(rule 3.1.3). Checked by `tests/mobile/listing.test.ts` against the gate's never-claims.

**Hold:** the share-to-check lines (promotional text, "CHECK SOMETHING BEFORE YOU ACT", the short description and
What's New) describe the scam checker at `/library/check`, which isn't live yet (Team 5 PR 41). Don't submit them until
the checker is live on keepwise.uk and the app is built with `--checker-live` (RELEASE.md). If the apps go first,
use the emergency, check-in and code word lines only.

**Submission held.** The deletion wording in Data safety below is unverified draft copy. The bundled app
shows an unavailable notice only. No deletion URL or support process has been verified for submission.
Follow the [real-device handoff](RELEASE.md#real-device-handoff-pending) and verify support and privacy
on the release site before submission.

## Both stores

- **Name:** KeepWise
- **Developer name:** Use the company's full name from `NEXT_PUBLIC_LEGAL_NAME` for the company account.
- **Category:** Lifestyle (primary), Utilities (secondary). Play: Lifestyle
- **Support URL:** https://keepwise.uk/trust · **Privacy policy:** https://keepwise.uk/privacy
- **Age rating:** 4+ / PEGI 3. There's no user-generated content. The offline emergency page names services for sexual
  abuse and blackmail, so answer the questionnaire's "mature or suggestive themes" item honestly ("infrequent/mild").

## App Store

- **Subtitle (30 max):** Family safety for the AI age
- **Promotional text (170 max):** Got a message you're not sure about? Share it to KeepWise from any app and check it before you reply. Who to call in a crisis works even with no signal.
- **Keywords (100 max):** scam,check,text,message,family,parent,fraud,phishing,AI,deepfake,grandparent,code word,online
- **Description:**

> Fake texts, cloned voices and "Hi Mum" messages are getting harder to tell from real ones. KeepWise helps your family slow down and check before anyone replies, pays or clicks.
>
> CHECK SOMETHING BEFORE YOU ACT
> Share a message, link or screenshot to KeepWise from Messages, WhatsApp, Mail, Safari or Photos. It opens in the KeepWise checker, which reads it on your phone and shows the warning signs to look for, and what to do next.
>
> WHO TO CALL, EVEN OFFLINE
> Scams, blackmail, images shared without consent, a child in distress: the right UK service for each, with tap-to-call. It works without a connection.
>
> A QUIET FAMILY CHECK-IN
> Set a reminder for a ten-minute family check-in, monthly or every three months. It's set on your phone, with no account needed.
>
> FAMILY CODE WORD AND THE FIRST HOUR AFTER A SCAM
> Agree a word only your family knows, for calls that ask for money. If the worst happens, follow the first hour step by step.
>
> PRIVATE BY DESIGN
> What you share to check stays on your phone. No ads, no tracking, no third-party analytics.
>
> KeepWise doesn't handle emergencies. If someone is in immediate danger, call 999.

- **What's New (1.0):** First release: share-to-check for messages, links and screenshots, offline emergency contacts and family check-in reminders.

## Google Play

- **Short description (80 max):** Check a suspicious message, link or screenshot before you reply.
- **Full description:** same as the App Store description above.
- **Data safety:** the app's own screens (home, emergency page, reminders) collect nothing and share nothing. A
  shared message or screenshot is checked on the phone by the website's checker and isn't sent to KeepWise. Signing
  in inside the app is the website's sign-in: it sends the adult's email address to KeepWise's sign-in service to
  email a code, and the account is covered by the privacy policy. Data is encrypted in transit. Users can ask for
  their account to be deleted by emailing support (the account page gives the address). Before submission, confirm
  that address works and that this wording still matches the account page.

## Screenshots

Hold the old screenshots and project copies. Follow the [signed-build retake procedure](SUBMISSION.md#retake-and-check-the-screenshots)
before using `mobile/store/shots.cjs` to frame the new captures.

| File | Store | Size |
| --- | --- | --- |
| `iphone-6.9-1..3.png` | App Store iPhone 6.9" | 1320 × 2868 |
| `ipad-13-1..3.png` | App Store iPad 13" | 2064 × 2752 |
| `android-phone-1..3.png` | Google Play phone | 1080 × 2340 |
| `play-feature-graphic.png` | Google Play feature graphic | 1024 × 500 |

Add a screenshot of the checker showing a result once PR 41 is live on keepwise.uk (taken on a real phone).
