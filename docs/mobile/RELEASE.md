# Releasing the apps

Status (7 Dec 2026): code and unsigned CI builds ready. Store accounts not created yet (Ben).

## What Ben does (spends money or signs agreements)

1. Apple Developer Program, £79 a year. As an organisation (needs a D-U-N-S number, free, 1 to 2 weeks) if FRM
   Systems is a limited company, so the store shows the company name; otherwise as an individual (shows his name).
2. Google Play Console, US$25 once. Personal accounts made after 13 Nov 2023 must run a closed test with at least 12
   testers opted in for 14 days in a row before production. Organisation accounts (D-U-N-S) skip that.
3. Create the App Store Connect API key and the Play service account, and add them as GitHub repository secrets
   (names below). Claude can't hold these.

## Repository secrets for signed builds (added later, by Ben)

| Secret | What |
| --- | --- |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | App Store Connect API key (App Manager role): lets CI sign with cloud-managed certificates and upload to TestFlight |
| `APPLE_TEAM_ID` | 10-character team id |
| `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | Upload key for Play App Signing (generated once; keep a copy offline) |
| `PLAY_SERVICE_ACCOUNT_JSON` | Play Console service account with release rights to upload to the internal / closed track |

The release workflow that uses them (`mobile-release.yml`, manual run only, `contents: read`) is added in a
follow-up PR once the accounts exist, and needs Ben's OK because it holds signing secrets.

## Identifiers

- Bundle id / application id: `uk.keepwise.app`; share extension `uk.keepwise.app.CheckThis`
- App group: `group.uk.keepwise.app` (register in the Apple developer portal for both ids)
- URL scheme: `keepwise://` (only `keepwise://check`, used by the share extension)

## Store listing facts (drafts; copy goes through the claims and content rules)

- Name: KeepWise. Subtitle (30 chars max): "Family safety for the AI age".
- Category: Lifestyle (primary), Utilities (secondary). Age rating: 4+ / Everyone (the app itself has no
  user-generated content; the emergency page names services for sexual abuse, so answer the rating questionnaire
  honestly: "infrequent/mild mature themes" if asked).
- Privacy labels (iOS) and Data safety (Play): the website collects an email address and purchase history for
  members (Team 2 to confirm). The app itself collects nothing, no tracking, no third-party SDKs.
- Support URL `https://keepwise.uk/trust` or a contact page; privacy policy `https://keepwise.uk/privacy`.
- Account deletion: reachable in the app at `/account` (Apple rule 5.1.1(v)).

## Notes for Apple's reviewer (paste in App Review Information)

> KeepWise helps UK families handle scams and online risks. In the app: share any text or link from another app with
> "Check with KeepWise" to open it in our scam checker; set a family check-in reminder (local notification); and the
> emergency contacts page works offline with tap-to-call. Memberships are bought on our website; the app has no
> purchases and shows no prices. Demo member sign-in: [created before submission].

## Checks before each submission

- [ ] `/library/check` (the scam checker, Team 5 PR 41, with its `kw:share-image` listener) is live and on the launch
      list of the site the build points at. Only then configure with `node scripts/configure.mjs https://keepwise.uk
      --checker-live`. Until then the apps say "checking opens soon" for every share, and the listing must not
      claim share-to-check (see LISTING.md).
- [ ] Share a screenshot on a real iPhone and Android phone: it reaches the checker; a second share while the
      checker is open replaces the first; turning the phone off for a minute mid-share shows "couldn't check the
      picture" and never the old picture; a share that can't be read shows the home-screen note


Named holds from Astra's PR 75 review (round 6). Each must be closed before `--checker-live` is switched on:

- [ ] **HOLD iPad B3:** on an iPad in Split View or Slide Over, with picture A waiting on the checker and KeepWise
      still in the foreground, start a share B from the other app that fails (and, in a test build, make B's
      request marker unwritable and unremovable). A must never be delivered. Add a native test for this case.
- [ ] **HOLD Android S1:** exercise a provider that ignores cancellation: the share is reported as failed at about
      16 seconds, its late result is dropped, and with all eight workers stuck a ninth share shows the failure note.
- [ ] **HOLD S5:** close the remaining replacement-test gaps Astra listed (the B3 foreground case above; Android
      saturation).

Before store submission (with or without the checker):

- [ ] The web `/emergency` page matches the offline copy (PR 71: 999 first, 101 separate, threshold before listening
      services, police before school, NSPCC email hours).
- [ ] The live support, privacy and account-deletion contacts work (no "to be confirmed" placeholder).

- [ ] Every buy element on the site carries `data-kw-buy` (walk the app signed out and signed in: no £, no buy button)
- [ ] Share from Messages, WhatsApp, Mail and Safari on a real iPhone and Android phone opens the checker with the text
- [ ] Reminder fires (set the phone clock forward) and opens the household plan
- [ ] Airplane mode: home and emergency pages work, links say "You're offline"
- [ ] `npm test` green; offline page matches `app/emergency/page.tsx`
- [ ] Native unit tests green in CI (Android JUnit + Robolectric, iPhone AppTests)
- [ ] Screenshots: 6.9" iPhone and 13" iPad (iOS); phone + 7"/10" tablet (Play)
