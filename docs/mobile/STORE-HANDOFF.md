# KeepWise store handoff for Ben

**Held after sale. Internal testing only when authorised.** No submission, public rollout or live charging.
Keep the checker off. Do not open its preview or use the checker copy or reviewer notes in
[LISTING.md](LISTING.md) or [RELEASE.md](RELEASE.md). This checklist uses repository records.
Confirm the current console prompts, fees, eligibility and agreements yourself before accepting anything.

## 1. Enrol as the owner

1. Confirm who will legally publish the apps. Match the verified seller record, authority to sign,
   contact details and domain. Have the organisation's D-U-N-S details ready if applicable.
   Check for existing accounts and identifiers first. Stop on a mismatch or unavailable ID.
2. With your own two-factor Apple Account, start [Apple Developer Program enrolment](https://developer.apple.com/programs/enroll/).
   Choose the verified entity type, supply the requested identity and organisation evidence, complete verification,
   review the agreement and authorise the fee yourself. Wait for active membership and App Store Connect access.
   Keep the team ID privately with the account record.
3. Sign in to [Google Play Console](https://play.google.com/console/) with the owner account and enable two-step verification.
   Select the correct account type, complete identity, organisation, public contact and device verification as prompted,
   review the agreement and authorise the registration fee yourself. Wait for console access. Record any closed-test
   and production-access requirements shown for this account. Internal testing alone does not clear them.

## 2. Reserve identifiers and create private records

4. In Apple Developer → Certificates, Identifiers & Profiles → Identifiers, register explicit App IDs for
   `uk.keepwise.app` (App) and `uk.keepwise.app.CheckThis` (future share extension). Register the App Group
   `group.uk.keepwise.app`, enable App Groups for both IDs and assign that group to both.
   Compare with [the Xcode project](../../mobile/ios/App/App.xcodeproj/project.pbxproj) and both targets' entitlements.
   Only checker-enabled archives embed the extension. It has no separate listing.
5. In App Store Connect → Apps → New App, choose iOS, the main bundle ID, the agreed name and language,
   a unique private SKU you choose and restricted team access. Save the draft.
6. In Play Console → Create app, choose the agreed name and language, app type and free download.
   Review each declaration before accepting. Check the package on the first bundle against
   [applicationId](../../mobile/android/app/build.gradle) `uk.keepwise.app` before binding it to this record.
   Keep both stores' listings unpublished.

## 3. Prepare and sign the internal builds yourself

7. Use a reviewed revision with passing [mobile CI](../../.github/workflows/mobile.yml), including Android unit tests
   and iOS AppTests. CI produces no signed store uploads. From `mobile/` run `npm ci`, `npm test`,
   `node scripts/configure.mjs --launch` (the January store build: accounts, offline plan and Apple purchases on,
   checker off; never commit its changes), then `npx cap sync`. Verify `https://keepwise.uk`, `KW_ACCOUNTS = true`,
   `KW_PLAN_OFFLINE = true` and the checker switch false in `www/site.js`, KWAppleIAP true and KWCheckerLive false in
   the iOS Info.plist, the checker false in Android strings, and no live billing. Stop on any drift (roll-112 Q02 J01-1).
8. On your Mac open `mobile/ios/App/App.xcodeproj`. In Signing & Capabilities select the verified team for App and
   CheckThis, use automatic signing and verify the profiles include the shared group. Match version and build
   numbers on both targets and increment the build for each upload. Select App and a device destination,
   Product → Archive, then validate the archive in Organizer. Check the signed App ID and privacy manifest.
   Stop if the OFF archive contains `CheckThis.appex` or the `keepwise` wake-up scheme.
9. Open `mobile/android` in Android Studio. Check the release version and use an unused, increasing versionCode.
   Choose Build → Generate Signed Bundle / APK → Android App Bundle → app → release. Use your existing upload key
   or create one privately for a first enrolment. Keep an encrypted backup outside the checkout, with credentials
   stored separately. Retain the signed .aab privately. Never send keys or passwords to a chat or put them in Git.
   No API key, service account or signing CI setup is needed for this manual route.

## 4. Test privately on real devices

10. In Organizer choose Distribute App → App Store Connect → Upload for internal TestFlight testing.
    After processing, answer compliance prompts from the actual archive, then in TestFlight create an internal
    group, add authorised team testers and assign the build. Install through TestFlight on iPhone and iPad.
11. In Play Console → Testing → Internal testing, select a private tester list and create a release. Confirm
    Play App Signing and check the upload certificate against your key. Upload the signed .aab, inspect the
    package and version, resolve warnings, and roll out **only to internal testing**. Give the opt-in link only
    to approved testers. Install via Play on Android. Stop if either console requires an unverified declaration.
12. Record revision, build number, device, OS, tester, date and result for each check. Use synthetic accounts only.
    If sign-in is unavailable, keep the signed-in check open. Make no real calls, payments or message shares.
    - Cold-start offline, open Who to contact, return home and reconnect. Check notification denial, scheduling,
      delivery, opening the reminder and switching it off. The checker input must stay hidden.
    - Walk signed out and signed in, including expired access. Check the header, recommendations, library and
      account on first paint and reload, including an Android WebView with late injection. Go from Account to
      Terms and back, then start on Terms and navigate to Account. Check Back and Forward both ways.
      Expect no sales prices, purchase, upgrade or gift controls. Verify pricing, checkout, gift and billing
      destinations are refused. Check the renewal amount, date, cancellation, paid gift receipt and the
      notice of future price changes stay visible where applicable.
    - Follow [the deletion handoff](RELEASE.md#real-device-handoff-pending) on both platforms. Verify the
      offline notice, reconnect, same-session R1 confirmation page and website submission with a test account.

## 5. Review listing drafts — pending-ben

Use only after Ben approves the exact text and device checks support it. Existing name for both stores is KeepWise.
Take fresh screenshots of the actual builds without personal data, buying prompts or unavailable features.
Complete age, audience, content, ads and reviewer-access questionnaires from that build. Verify the support
and privacy pages at `https://keepwise.uk/trust` and `https://keepwise.uk/privacy` before entering them.

| Field | Draft text | Claim |
| --- | --- | --- |
| Apple subtitle | Family check-in reminders | CLM-167 |
| Google Play short description | Read UK contact numbers offline. Calls, texts and websites need service. | CLM-168 |
| Apple description and Google Play full description | Choose a reminder for a family check-in every month or every three months. Read UK contact numbers offline. Calls, texts and websites need service. | CLM-169 |

## 6. Complete App Privacy and Data safety — provisional, pending-ben

The item-by-item answers for version 1 are in [STORE-PACK-V1.md section 4](STORE-PACK-V1.md#4-privacy-answers-pre-filled-provisional).

Include the embedded website. Match the sign-in, membership and sharing switches on the tested release to
[the privacy notice](../../app/privacy/page.tsx), [native behaviour](README.md#privacy) and
[reminder code](../../mobile/www/app.js). Use these working answers to check both consoles before attesting.

| Data flow | Apple App Privacy | Google Play Data safety |
| --- | --- | --- |
| Bundled contacts and reminder choice | No collection for these local features. | No collection or sharing for local reminders or reading the bundled page. Notification permission is optional. |
| Checker off | No extension or wake-up scheme ships. If a stale extension runs, iOS records a request ID and time locally before checking the flag. The extension returns without reading the shared text or image. Nothing is sent to the checker. | No SEND alias ships. If a stale intent arrives, Android reads shared text and the stream URI if present, then clears the intent before checking the flag. It stops before reading image bytes. Nothing is sent to the checker. Reassess before any change. |
| Web requests, including signed out | IP, page and time for delivery and security. Confirm retention and linkability before classifying identifiers and usage data. | Check device identifiers and app activity, transient processing and security use with the host. |
| Adult sign-in if available | Email address, user ID and account activity linked to the account for app functionality. | Email, user IDs and sign-in activity collected for account management and security. Required for sign-in only. |
| Membership if available | Review linked purchase history for entitlement and refunds. No card entry in the app. | Review purchase history and renewal status for account functionality. Distinguish existing web records from data sent by the app. |
| Optional website features | Check linked email choices, support correspondence and, if enabled, encrypted household content and browser identifiers. | Review optional communications, user content, device identifiers and sharing with invited adults. Include delivery records if enabled. |

- Working answer for tracking and advertising is **No** based on the shell and notice. Verify the final SDKs,
  website requests and cookies. Check HTTPS on every transfer before answering encryption in transit.
  Leave third-party sharing unresolved until each provider's role, transfers and applicable store exclusions are checked.
- Run `node scripts/provider-record-status.mjs` at the root. The [verification record](../../lib/privacy-verification.ts)
  is blank. Exit 0 can mean empty. Follow [the provider checklist](../launch/PROVIDER_RECORD.md) for logs, retention,
  transfers and deletion jobs. Have the complete record reviewed together. Never infer a retention period or deletion URL.
- **Stop before submission.** Ben and Team 2 must verify support, privacy, account deletion in the app and on the web,
  and the shared upgrade endpoint below. Require final disclosure and copy approval, device evidence, reviewer access
  and any account-specific testing gates. Keep the separate B3, S1 and S5 holds in [RELEASE.md](RELEASE.md) open.
  Public release needs a separate decision.

### Privacy evidence checklist

Keep the evidence private. Record the date, reviewer and release for each check. Leave the ten text fields
and the retention number blank until Ben can supply the complete record for one reviewed PR.

- [ ] **Request logging and export**. Check the live Cloudflare settings for this site. Save evidence that
  Workers Logs, Logpush and all other request log exports are off.
- [ ] **Retention periods**. Check the applicable terms for the maximum days Cloudflare keeps request data.
  Compare each provider’s periods with the notice. Check the 24-month account rule, including last sign-in
  and household cover, and document how retained payment records will be removed after six years.
- [ ] **Hosting (Cloudflare)**. Confirm its role, processing locations, subprocessors and safeguards for transfers
  of request data outside the UK.
- [ ] **Database and sign-in**. Confirm the provider, role, regions, subprocessors and transfer safeguards
  for accounts and sign-in data.
- [ ] **Email sender**. Confirm the sender, role, processing locations, subprocessors and transfer safeguards
  for addresses, messages and delivery records.
- [ ] **Payments (Stripe)**. Check its role, processing locations, subprocessors and transfer safeguards for
  payment references and billing events. Confirm the retained billing event records exclude unnecessary personal
  data (such as raw webhook email or address fields) and note the provider's own retention after account deletion.
  Use UK-only wording only where supported by evidence.
- [ ] **Retention job**. If the notice says automated monthly deletion is running, verify the monthly schedule
  for `POST /api/ops/retention` in erase mode, the presence of the timer's secret (`RETENTION_TIMER_SECRET`) and `RETENTION_ERASE=1`. Otherwise
  verify the live notice says automated deletion is not running yet. Keep secrets out of the evidence.
- [ ] **Store privacy disclosures**. Confirm the Apple App Privacy labels and the Google Play Data safety form
  match the live privacy notice and the enabled app switches, including Purchase History for retained payment
  records and the web deletion URL.
- [ ] **Completed erasure**. Check dated run history and redacted results for a synthetic account. Confirm
  removal of account and sign-in records, resolution of pending provider work and retention of the expected
  financial records. A dry run or a configuration flag alone cannot show that deletion finished.

## Purchase audit exceptions

- A marker on a containing element hides its descendants. BuyBox marks the paid link so free help stays visible.
  StartSafetyCheck marks only its checkout recommendation so the emergency link remains available.
- The upgrade form on `/account` must be marked. Its POST to `/api/account/membership` is the sole path exception.
  Blocking that entire route would also prevent cancellation, refund and renewal management. The marker hides the
  control but cannot reject a direct upgrade POST. Require a separate Team 2 action-level check before release.
  Receipts and existing renewal terms describe an existing commitment and must remain readable.
