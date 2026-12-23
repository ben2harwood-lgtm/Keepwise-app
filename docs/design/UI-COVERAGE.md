# KeepWise UI coverage

Source inventory for [Liquid Glass](DESIGN-SYSTEM.md). Regenerate with `node scripts/design-coverage.mjs`.

Scanned **108 pages** and **140 feature UI files**. **1** rows have raw colour matches. **6** pages have a regression guard.

**Pages.** 70 use shared classes or tokens directly. 27 reference glass explicitly and 32 more import UI that does.

**Feature components.** 26 of 98 JSX or TSX files have no shared class or kw token match, even through imports. Start visual review there. The area totals below also include stylesheets and helpers.

A single shared button qualifies as shared styling. Check the main task, dark mode, contrast and small screens before calling a screen finished.

| Area | Files | Shared here or imported | Glass here | Glass via imports only | Raw | Done |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Account | 11 | 10 | 3 | 0 | 0 | 1 |
| Household map and plan | 27 | 20 | 4 | 5 | 0 | 0 |
| Checker | 21 | 9 | 1 | 1 | 1 | 0 |
| Programmes | 23 | 20 | 1 | 6 | 0 | 0 |
| Library | 105 | 81 | 15 | 12 | 0 | 0 |
| Pricing | 1 | 1 | 1 | 0 | 0 | 1 |
| Checkout | 1 | 1 | 1 | 0 | 0 | 1 |
| Gift | 1 | 1 | 1 | 0 | 0 | 1 |
| Other pages | 58 | 58 | 13 | 18 | 0 | 2 |

- **Glass here** counts explicit glass classes and variables. **Brand (glass)** means a shared class such as `button-secondary` uses glass in its CSS. **Brand** shows another shared class or a kw utility. **Token** shows a defined `--kw-*` variable, including spacing. **Alias** shows only legacy variables in that file.
- **Local** means CSS, class or inline styling without a recognised shared reference. A dash means no evidence, which is common in wrappers and helper files. Neither implies a raw colour.
- Examples prioritise glass and flag imported CSS that uses only aliases. Imports follow local static TSX, JSX and CSS, excluding SiteHeader and SiteFooter. A module can contain unused rules. Runtime classes, dynamic imports and the CSS cascade need manual review.
- Raw matches include hex and colour functions, named colours in style properties and Tailwind palette classes. Print-only CSS is excluded. The existing design lint still applies independently.
- **done** means the page source was checked for the listed shared class and raw colours. After source review, add a path and required class to `done` in `scripts/design-coverage.mjs`. Vitest rejects missing pages, lost classes or raw colours, including mixed styles and imported UI.
- Programmes includes academy and course work. Checker includes device checks. Library includes remaining feature UI. Listing a source file says nothing about release status.

## Account

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/account/delete/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | — |
| `app/account/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | done · `card` |
| `app/account/receipt/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | — |
| `app/emails/unsubscribe/page.tsx` | Brand `section` | — | — | — |
| `app/sign-in/page.tsx` | Brand (glass) `button-secondary` | Brand (glass) `button-secondary` in `components/household/ClearSavedChoices.tsx` | — | — |
| `features/account-guidance/ui/account-guidance-with-slices.tsx` | — | Token `--kw-space-2` in `features/account-guidance/ui/account-guidance.module.css` | — | — |
| `features/account-guidance/ui/account-guidance.module.css` | Token `--kw-space-2` | — | — | — |
| `features/account-guidance/ui/account-guidance.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-2` in `features/account-guidance/ui/account-guidance.module.css` | — | — |
| `features/account-guidance/ui/index.tsx` | — | Token `--kw-space-2` in `features/account-guidance/ui/account-guidance.module.css` | — | — |
| `features/privacy-export/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/privacy-export/ui/photo-review.tsx` | Local | — | — | — |

## Household map and plan

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/library/first-phone/pack/page.tsx` | Brand `page-hero` | Brand (glass) `button-secondary` in `components/FirstPhonePack.tsx` | — | — |
| `app/library/first-phone/page.tsx` | Brand (glass) `chip` | Brand (glass) `chip` in `components/FirstPhoneWalkthrough.tsx` | — | — |
| `app/library/household/page.tsx` | Token `--kw-space-8` | Glass `--kw-glass-bg` in `components/household/household.module.css` | — | — |
| `app/library/household/sharing/page.tsx` | — | Glass `--kw-glass-bg` in `components/sync/sharing.module.css` | — | — |
| `app/library/start/page.tsx` | Glass `kw-glass` | Token `--kw-color-urgent-soft` in `app/library/dashboard.module.css` | — | — |
| `app/plan/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | — |
| `app/start/page.tsx` | Brand `page-hero` | Brand (glass) `button-secondary` in `components/FirstPhoneQuestions.tsx` | — | — |
| `features/first-session/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/first-session/ui/session.tsx` | — | — |
| `features/first-session/ui/session.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/household-briefing/ui/index.tsx` | — | — | — | — |
| `features/household-changes/ui/index.tsx` | — | — | — | — |
| `features/household-changes/ui/panel.tsx` | — | — | — | — |
| `features/household-coordination/ui/coordination.module.css` | Token `--kw-space-3` | — | — | — |
| `features/household-coordination/ui/coordination.tsx` | Glass `kw-glass` | Token `--kw-space-3` in `features/household-coordination/ui/coordination.module.css` | — | — |
| `features/household-coordination/ui/index.tsx` | — | Glass `kw-glass` in `features/household-coordination/ui/coordination.tsx` | — | — |
| `features/household-data/ui/household-with-slices.tsx` | — | Brand (glass) `button-secondary` in `components/MemberHousehold.tsx` | — | — |
| `features/household-data/ui/index.tsx` | — | Brand (glass) `button-secondary` in `components/MemberHousehold.tsx` | — | — |
| `features/household-home/ui/home-view.tsx` | Glass `kw-glass` | Token `--kw-space-6` in `features/household-home/ui/home.module.css` | — | — |
| `features/household-home/ui/home.module.css` | Token `--kw-space-6` | — | — | — |
| `features/household-home/ui/home.tsx` | — | Glass `kw-glass` in `features/household-home/ui/home-view.tsx` | — | — |
| `features/household-home/ui/index.tsx` | — | Glass `kw-glass` in `features/household-home/ui/home-view.tsx` | — | — |
| `features/household-maintenance/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/household-maintenance/ui/maintenance.tsx` | — | — |
| `features/household-maintenance/ui/maintenance.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/offline-household-pack/ui/index.tsx` | — | — | — | — |
| `features/offline-household-pack/ui/pack-builder.tsx` | — | — | — | — |
| `features/portable-household-pack/ui/index.tsx` | — | — | — | — |
| `features/portable-household-pack/ui/pack-view.tsx` | Local | — | — | — |

## Checker

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/library/check/page.tsx` | — | Glass `--kw-glass-bg` in `components/check-anything/check-anything.module.css` | — | — |
| `features/browser-check/ui/check.module.css` | Alias `--ink` | — | — | — |
| `features/browser-check/ui/copy.ts` | — | — | — | — |
| `features/browser-check/ui/index.tsx` | Local | Alias `--ink` in `features/browser-check/ui/check.module.css` | — | — |
| `features/browser-check/ui/setup-steps.ts` | — | — | — | — |
| `features/combined-clues/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/dns-check/ui/check.module.css` | Alias `--ink` | — | — | — |
| `features/dns-check/ui/index.tsx` | Local | Alias `--ink` in `features/dns-check/ui/check.module.css` | — | — |
| `features/dns-check/ui/result.ts` | — | — | — | — |
| `features/link-and-qr/ui/index.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-5` in `features/link-and-qr/ui/preview.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/link-and-qr/ui/preview.module.css` | Token `--kw-space-5` | — | — | — |
| `features/request-check/ui/RequestCheck.tsx` | Glass `kw-glass` | Glass `--kw-glass-bg` in `app/tokens.css`<br>Alias `--line` in `features/_kit/result.module.css` | app/tokens.css: #051d18, #082d28, #0d3128, #0b392f, #255646, #1f5a47, #2e7a5f, #3a9a78, #16463b, #8fc0a8, #c6e2d3, #dcebe2, #e9f1eb, #edf2ec, #f6f7f1, #ffffff, #fbfbf3, #113d33, #2d5246, #4a635a, #56695f, #c9d6ce, #dbe4dd, #eed9b0, #f7eedb, #f4d49e, #d9b978, #efd6a7, #8a6a33, #73572a, #4b3f58, #f0edf5, #7d5a1c, #f7efdc, #9e3a30, #f6e7e4, rgba(24, 63, 56, 0.14), rgba(24, 63, 56, 0.26), #43715d, #f6e1b6, #172940, #fff4d7, #f1bd5f, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.86), rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.85), rgba(10, 50, 40, 0.45), rgba(30, 130, 100, 0.6), rgba(60, 175, 135, 0.35), rgba(11, 46, 38, 0.86), rgba(120, 196, 160, 0.42), rgba(238, 205, 140, 0.4), rgba(110, 190, 200, 0.26), #eef3ee, rgba(110, 190, 160, 0.42), rgba(238, 205, 140, 0.5), #e7eee6, rgba(238, 205, 140, 0.42), rgba(110, 190, 160, 0.38), #e9f0ea, rgba(70, 190, 150, 0.34), rgba(238, 205, 140, 0.46), rgba(110, 190, 200, 0.28), #e9efe7, rgba(58, 170, 132, 0.26), rgba(217, 185, 120, 0.16), #d5e2da, #f4d6a5, #0e372e, rgba(255, 255, 255, 0.2), #f4b3a8, rgba(11, 46, 38, 0.72), rgba(8, 38, 31, 0.84), rgba(8, 38, 31, 0.86), rgba(255, 255, 255, 0.24), rgba(255, 255, 255, 0.28), rgba(0, 0, 0, 0.65), rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0.94), rgba(255, 255, 255, 0.47), rgba(4, 25, 22, 0.1), rgba(58, 170, 132, 0.36), rgba(110, 190, 200, 0.3), rgba(60, 175, 135, 0.3), rgba(217, 185, 120, 0.2), rgba(40, 150, 160, 0.24), #07241e, #0a1d18, #f7f8f3, #e6ebe4, rgba(8, 44, 40, 0.47), rgba(4, 25, 21, 0.93), #000, #0f3b31, #fffefa, rgba(255, 255, 255, 0.12), rgba(0, 0, 0, 0.8), rgba(10, 50, 40, 0.05), rgba(10, 50, 40, 0.55), rgba(11, 57, 47, 0.55), #113a30, #dbe6df, #b3c4bb, #9cb0a6, rgba(143, 192, 168, 0.12), rgba(143, 192, 168, 0.2), #a9dcc3, rgba(239, 214, 167, 0.12), #cfc4e0, rgba(207, 196, 224, 0.1), #e6c27f, rgba(230, 194, 127, 0.1), #f0a99f, rgba(240, 169, 159, 0.1), rgba(239, 214, 167, 0.3), rgba(58, 170, 132, 0.22), rgba(58, 170, 132, 0.3), rgba(217, 185, 120, 0.14), #000000, #0f2a23, #1d3c33, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.5) | — |
| `features/request-check/ui/RequestResult.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-5` in `features/request-check/ui/request-check.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/request-check/ui/analysis.worker.ts` | — | — | — | — |
| `features/request-check/ui/present-result.ts` | — | — | — | — |
| `features/request-check/ui/release.ts` | — | — | — | — |
| `features/request-check/ui/request-check.module.css` | Token `--kw-space-5` | — | — | — |
| `features/request-check/ui/selection.ts` | — | — | — | — |
| `features/request-check/ui/use-analysis.ts` | — | — | — | — |
| `features/request-workflows/ui/index.tsx` | Local | Token `--kw-color-text-strong` in `features/request-workflows/ui/workflows.module.css` | — | — |
| `features/request-workflows/ui/workflows.module.css` | Token `--kw-color-text-strong` | — | — | — |

## Programmes

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/course/[session]/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-4` in `components/course/SessionPlayer.module.css` | — | — |
| `app/course/[session]/paper/page.tsx` | Brand `kw-backdrop` | Token `--kw-color-surface` in `components/course/PaperSession.module.css` | — | — |
| `app/course/page.tsx` | Brand `kw-backdrop` | Glass `kw-glass` in `components/course/CoursePath.tsx` | — | — |
| `app/course/record/page.tsx` | Brand `kw-backdrop` | Token `--kw-color-surface` in `components/course/PaperSession.module.css` | — | — |
| `app/course/the-voice-and-the-ask/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-4` in `components/course/SessionPlayer.module.css` | — | — |
| `app/course/the-voice-and-the-ask/paper/page.tsx` | Brand `kw-backdrop` | Token `--kw-color-surface` in `components/course/PaperSession.module.css` | — | — |
| `app/library/academy/[track]/[activity]/page.tsx` | Token `--kw-space-3` | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/academy/[track]/page.tsx` | Local | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/academy/look-closer/page.tsx` | Local | Glass `kw-glass` in `components/academy/LookCloser.tsx` | — | — |
| `app/library/academy/page.tsx` | Local | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/courses/[slug]/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/courses/page.tsx` | Brand `card-grid` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/practice/[slug]/page.tsx` | Glass `kw-glass` | Token `--kw-measure-text` in `app/library/activities.module.css` | — | — |
| `app/library/practice/page.tsx` | Brand `card-grid` | Token `--kw-measure-text` in `app/library/activities.module.css` | — | — |
| `app/library/programmes/page.tsx` | — | Glass `--kw-glass-bg` in `components/programmes/programmes.module.css` | — | — |
| `features/academy-missions/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/academy/mission/view.tsx` | — | — |
| `features/academy-roles/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/academy/roles/view.tsx` | — | — |
| `features/academy/sim/ui/fixture.ts` | — | — | — | — |
| `features/academy/sim/ui/player.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/academy/sim/ui/records.ts` | — | — | — | — |
| `features/accessible-lesson-formats/ui/index.tsx` | Local | — | — | — |
| `features/lesson-player/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/academy/lesson/player.tsx` | — | — |
| `features/simulation-player/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/academy/sim/ui/player.tsx` | — | — |

## Library

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/library/advanced/[track]/[session]/page.tsx` | Token `--kw-space-3` | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/advanced/[track]/page.tsx` | Local | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/advanced/page.tsx` | Local | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/age/[band]/page.tsx` | Brand (glass) `chip` | — | — | — |
| `app/library/app-cards/page.tsx` | — | Glass `kw-glass` in `app/library/app-cards/AppCardsView.tsx` | — | — |
| `app/library/conversations/page.tsx` | Brand `page-hero` | Glass `kw-glass` in `components/ConversationOpeningPicker.tsx` | — | — |
| `app/library/downloads/page.tsx` | Brand `page-hero` | — | — | — |
| `app/library/emails/page.tsx` | Brand `card` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/family-agreement/page.tsx` | — | Brand (glass) `button-secondary` in `components/FamilyAgreementBuilder.tsx` | — | — |
| `app/library/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/household/HouseholdGlance.tsx` | — | — |
| `app/library/platforms/[slug]/page.tsx` | Brand `container` | Brand (glass) `chip` in `components/ContentArticle.tsx` | — | — |
| `app/library/platforms/page.tsx` | — | Brand `section` in `components/PlatformExplorer.tsx` | — | — |
| `app/library/playbooks/[slug]/page.tsx` | — | Brand (glass) `chip` in `components/ContentArticle.tsx` | — | — |
| `app/library/tools/[slug]/page.tsx` | Glass `kw-glass` | Token `--kw-measure-text` in `app/library/activities.module.css` | — | — |
| `app/library/tools/family-worries/page.tsx` | Glass `kw-glass` | Token `--kw-measure-text` in `app/library/activities.module.css` | — | — |
| `app/library/tools/page.tsx` | Glass `kw-glass` | Token `--kw-measure-text` in `app/library/activities.module.css` | — | — |
| `app/library/whats-changed/page.tsx` | — | Brand `text-kw-muted` in `components/guides/MemberGuideChanges.tsx` | — | — |
| `app/library/whats-changing/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/x/[feature]/page.tsx` | Glass `kw-glass` | Glass `--kw-glass-border` in `app/library/x/[feature]/capability.module.css` | — | — |
| `features/advice-corrections/ui/index.tsx` | — | — | — | — |
| `features/ai-apps-compared/ui/compare.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `features/_kit/fact-guide.module.css` | — | — |
| `features/ai-apps-compared/ui/index.tsx` | — | Glass `kw-glass` in `features/ai-apps-compared/ui/compare.tsx` | — | — |
| `features/ai-at-home/ui/choices.tsx` | Brand `card` | — | — | — |
| `features/ai-at-home/ui/index.tsx` | Local | Brand `card` in `features/ai-at-home/ui/choices.tsx` | — | — |
| `features/ai-at-home/ui/layout.module.css` | Local | — | — | — |
| `features/ai-at-home/ui/practice.tsx` | Brand `card` | Brand `card` in `features/ai-at-home/ui/choices.tsx` | — | — |
| `features/ai-companion-boundaries/ui/companion.module.css` | Token `--kw-space-2` | — | — | — |
| `features/ai-companion-boundaries/ui/index.tsx` | Glass `kw-glass` | Token `--kw-space-2` in `features/ai-companion-boundaries/ui/companion.module.css` | — | — |
| `features/ai-memory-planner/ui/index.tsx` | Glass `kw-glass` | Token `--kw-space-3` in `features/ai-memory-planner/ui/planner.module.css` | — | — |
| `features/ai-memory-planner/ui/planner.module.css` | Token `--kw-space-3` | — | — | — |
| `features/ai-permission-lab/ui/index.tsx` | Glass `kw-glass` | Token `--kw-space-3` in `features/ai-permission-lab/ui/lab.module.css` | — | — |
| `features/ai-permission-lab/ui/lab.module.css` | Token `--kw-space-3` | — | — | — |
| `features/ask-trusted-person/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/backup-restore-drill/ui/drill.module.css` | Token `--kw-space-3` | — | — | — |
| `features/backup-restore-drill/ui/index.tsx` | Local | Token `--kw-space-3` in `features/backup-restore-drill/ui/drill.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/calendar-reminders/ui/button.tsx` | Local | — | — | — |
| `features/calendar-reminders/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/check-anything/ui/next-step.ts` | — | — | — | — |
| `features/check-anything/ui/no-ocr-on-server.js` | — | — | — | — |
| `features/check-anything/ui/read-screenshot.ts` | — | — | — | — |
| `features/check-anything/ui/share-image.ts` | — | — | — | — |
| `features/clean-up-whats-public/ui/index.tsx` | — | Glass `kw-glass` in `features/clean-up-whats-public/ui/steps.tsx` | — | — |
| `features/clean-up-whats-public/ui/steps.module.css` | Token `--kw-space-2` | — | — | — |
| `features/clean-up-whats-public/ui/steps.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `features/_kit/fact-guide.module.css` | — | — |
| `features/compatibility-planner/ui/index.tsx` | — | Token `--kw-color-border-strong` in `features/compatibility-planner/ui/planner.module.css` | — | — |
| `features/compatibility-planner/ui/planner.module.css` | Token `--kw-color-border-strong` | — | — | — |
| `features/compatibility-planner/ui/planner.tsx` | Local | Token `--kw-color-border-strong` in `features/compatibility-planner/ui/planner.module.css` | — | — |
| `features/contact-move/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/contact-move/ui/planner.tsx` | — | — |
| `features/contact-move/ui/planner.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/continuity-pack/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/creator-studio/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/device-handover/ui/hand-back.tsx` | Local | Token `--kw-space-3` in `features/device-handover/ui/studio.module.css` | — | — |
| `features/device-handover/ui/index.tsx` | — | Token `--kw-space-3` in `features/device-handover/ui/studio.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/device-handover/ui/studio.module.css` | Token `--kw-space-3` | — | — | — |
| `features/device-handover/ui/studio.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-3` in `features/device-handover/ui/studio.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/event-review/ui/index.tsx` | — | — | — | — |
| `features/evidence-workspace/ui/credential-reader.tsx` | Brand (glass) `button-secondary` | Glass `--kw-glass-border` in `features/evidence-workspace/ui/workspace.module.css` | — | — |
| `features/evidence-workspace/ui/index.tsx` | Brand (glass) `button-secondary` | Glass `--kw-glass-border` in `features/evidence-workspace/ui/workspace.module.css` | — | — |
| `features/evidence-workspace/ui/workspace.module.css` | Glass `--kw-glass-border` | — | — | — |
| `features/first-earnings-lab/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/help-handshake/ui/index.tsx` | Brand `button` | — | — | — |
| `features/help-without-taking-over/ui/index.tsx` | Local | — | — | — |
| `features/independence-ladder/ui/index.tsx` | Local | — | — | — |
| `features/library-search/ui/index.tsx` | — | Glass `kw-glass` in `features/library-search/ui/search.tsx` | — | — |
| `features/library-search/ui/search.module.css` | Token `--kw-space-4` | — | — | — |
| `features/library-search/ui/search.tsx` | Glass `kw-glass` | Token `--kw-space-4` in `features/library-search/ui/search.module.css` | — | — |
| `features/monitoring-apps/ui/guide.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `features/_kit/fact-guide.module.css` | — | — |
| `features/monitoring-apps/ui/index.tsx` | — | Glass `kw-glass` in `features/monitoring-apps/ui/guide.tsx` | — | — |
| `features/my-way/ui/index.tsx` | — | Token `--kw-space-4` in `features/my-way/ui/task.module.css` | — | — |
| `features/my-way/ui/task.module.css` | Token `--kw-space-4` | — | — | — |
| `features/my-way/ui/task.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-4` in `features/my-way/ui/task.module.css` | — | — |
| `features/photo-cleaner/ui/index.tsx` | Brand (glass) `button-secondary` | Token `--kw-color-border` in `features/photo-cleaner/ui/photo.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/photo-cleaner/ui/photo-editor.tsx` | Brand (glass) `button-secondary` | Token `--kw-color-border` in `features/photo-cleaner/ui/photo.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/photo-cleaner/ui/photo.module.css` | Token `--kw-color-border` | — | — | — |
| `features/platform-guides/ui/choices.tsx` | Brand `card` | — | — | — |
| `features/platform-guides/ui/index.tsx` | Local | Brand `section` in `components/PlatformExplorer.tsx` | — | — |
| `features/platform-guides/ui/layout.module.css` | Local | — | — | — |
| `features/practice-before-freedom/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/practice-before-freedom/ui/trial.tsx` | — | — |
| `features/practice-before-freedom/ui/trial-options.ts` | — | — | — | — |
| `features/practice-before-freedom/ui/trial.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/privacy-review/ui/index.tsx` | Brand (glass) `button-secondary` | Token `--kw-color-border-strong` in `features/privacy-review/ui/privacy.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/privacy-review/ui/privacy.module.css` | Token `--kw-color-border-strong` | — | — | — |
| `features/prompt-privacy/ui/index.tsx` | Glass `kw-glass` | Token `--kw-space-3` in `features/prompt-privacy/ui/prompt.module.css` | — | — |
| `features/prompt-privacy/ui/prompt.module.css` | Token `--kw-space-3` | — | — | — |
| `features/provider-health/ui/index.tsx` | — | — | — | — |
| `features/real-cost-lab/ui/commitment-form.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/real-cost-lab/ui/exit-checklist.tsx` | Brand (glass) `button-secondary` | Brand (glass) `button-secondary` in `features/real-cost-lab/ui/commitment-form.tsx` | — | — |
| `features/real-cost-lab/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/real-cost-lab/ui/exit-checklist.tsx` | — | — |
| `features/real-cost-lab/ui/lab.module.css` | Local | — | — | — |
| `features/real-cost-lab/ui/pretend-shop.tsx` | Local | — | — | — |
| `features/recovery-map/ui/editors.tsx` | Local | — | — | — |
| `features/recovery-map/ui/index.tsx` | — | — | — | — |
| `features/recovery-map/ui/results.tsx` | Local | — | — | — |
| `features/recovery-map/ui/screen.module.css` | Local | — | — | — |
| `features/recovery-map/ui/screen.tsx` | Local | — | — | — |
| `features/settings-practice/ui/index.tsx` | Brand (glass) `button-secondary` | Token `--kw-space-2` in `features/settings-practice/ui/practice.module.css` | — | — |
| `features/settings-practice/ui/practice.module.css` | Token `--kw-space-2` | — | — | — |
| `features/setup-coverage/ui/index.tsx` | — | — | — | — |
| `features/situation-help/ui/index.tsx` | Local | — | — | — |
| `features/supportive-conversation/ui/conversation-builder.tsx` | Local | — | — | — |
| `features/supportive-conversation/ui/index.tsx` | — | — | — | — |
| `features/ultimate-demo/ui/demo.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/ultimate-demo/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/ultimate-demo/ui/demo.tsx` | — | — |
| `features/who-can-see-this/ui/index.tsx` | Brand (glass) `button-secondary` | Glass `--kw-glass-border` in `features/who-can-see-this/ui/who.module.css` | — | — |
| `features/who-can-see-this/ui/who.module.css` | Glass `--kw-glass-border` | — | — | — |

## Pricing

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/pricing/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | done · `price-card` |

## Checkout

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/checkout/[tier]/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | done · `chip` |

## Gift

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/gift/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | done · `card` |

## Other pages

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/about/page.tsx` | — | Glass `kw-glass` in `components/trust/People.tsx` | — | — |
| `app/admin/blocks/page.tsx` | Token `--kw-color-text-strong` | — | — | — |
| `app/admin/funnel/page.tsx` | Brand `narrow` | — | — | — |
| `app/app/learn/page.tsx` | Brand `app-learn` | Token `--kw-app-accent` in `app/app/learn/learn.css` | — | — |
| `app/apps/[slug]/page.tsx` | — | Glass `kw-glass` in `components/topics/PlatformEntryPage.tsx` | — | — |
| `app/ask/page.tsx` | Glass `kw-glass` | Brand `emergency-band` in `app/ask/Ask.tsx` | — | — |
| `app/checklist/page.tsx` | Brand `section` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/circle/page.tsx` | Glass `kw-glass` | Brand `container` in `app/circle/Circle.tsx` | — | — |
| `app/code-word/join/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/code-word/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/free-tools/CodeWordBuilder.tsx` | — | — |
| `app/concierge/page.tsx` | Brand `page-hero` | — | — | — |
| `app/emergency/page.tsx` | Brand (glass) `site-header` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/everything-we-cover/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-8` in `components/topics/AZIndex.module.css` | — | — |
| `app/family-pact/page.tsx` | Brand `kw-backdrop` | Glass `kw-glass` in `components/free-tools/FamilyPact.tsx` | — | — |
| `app/first-hour/page.tsx` | Brand (glass) `site-header` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/first-phone/page.tsx` | Brand (glass) `kw-home-door` | — | — | — |
| `app/for-schools/family-challenge/page.tsx` | Brand (glass) `site-header` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/for-schools/kit/first-phone/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/january/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/local-parents/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/secondary-transition/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/two-phones/page.tsx` | Local | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/kit/upper-primary/page.tsx` | — | Token `--kw-space-6` in `app/for-schools/kit/kit.module.css` | — | — |
| `app/for-schools/page.tsx` | Brand `page-hero` | Brand `card` in `components/SchoolEnquiryForm.tsx` | — | — |
| `app/founding/page.tsx` | Glass `kw-glass` | Token `--kw-space-5` in `app/member.module.css` | — | — |
| `app/guides/[slug]/page.tsx` | — | Glass `kw-glass` in `components/guides/GuidePage.tsx` | — | — |
| `app/guides/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/guides/GuidePage.module.css` | — | — |
| `app/how-it-works/page.tsx` | Brand `kw-home` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | — |
| `app/member-example/page.tsx` | Brand `section` | Brand `container` in `components/MemberExample.tsx` | — | — |
| `app/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | done · `kw-glass` |
| `app/practice/page.tsx` | — | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/privacy/page.tsx` | Brand `section` | Brand `fine` in `components/TrustNotes.tsx` | — | — |
| `app/quiz/page.tsx` | Brand (glass) `chip` | Brand `card` in `components/Quiz.tsx` | — | — |
| `app/research/[slug]/page.tsx` | — | Glass `kw-glass` in `components/research/DigestView.tsx` | — | — |
| `app/research/page.tsx` | Glass `kw-glass` | Glass `--kw-glass-border` in `components/research/Hub.module.css` | — | — |
| `app/research/topics/[topic]/page.tsx` | Brand `container` | Glass `--kw-glass-border` in `components/research/Hub.module.css` | — | — |
| `app/sample/page.tsx` | Brand `section` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/skins/page.tsx` | Brand `page-hero` | — | — | — |
| `app/terms/page.tsx` | Brand `section` | — | — | — |
| `app/topics/ai/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/apps-games-and-social/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/devices-and-home/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/growing-up-online/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/online-harms/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-8` in `components/topics/TopicAreaPage.module.css` | — | — |
| `app/topics/privacy-and-footprint/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/scams-and-money/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/screen-time-and-wellbeing/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/topics/when-something-happens/page.tsx` | — | Glass `kw-glass` in `components/topics/TopicAreaPage.tsx` | — | — |
| `app/trust/corrections/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | — |
| `app/trust/evidence/[slug]/page.tsx` | — | Glass `kw-glass` in `components/trust/EvidenceCardView.tsx` | — | — |
| `app/trust/evidence/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/trust/EvidenceCardView.tsx` | — | — |
| `app/trust/freshness/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | — |
| `app/trust/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | done · `kw-glass` |
| `app/trust/people/page.tsx` | — | Glass `kw-glass` in `components/trust/People.tsx` | — | — |
| `app/trust/report/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | — |
| `app/what-you-get/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | — |
