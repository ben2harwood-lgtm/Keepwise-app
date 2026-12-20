# KeepWise UI coverage

Source inventory for [Liquid Glass](DESIGN-SYSTEM.md). Regenerate with `node scripts/design-coverage.mjs`.

Scanned **84 pages** and **120 feature UI files**. **0** rows have raw colour matches. **6** pages have a regression guard.

**Pages.** 58 use shared classes or tokens directly. 11 reference glass explicitly and 22 more import UI that does.

**Feature components.** 36 of 94 JSX or TSX files have no shared class or kw token match, even through imports. Start visual review there. The area totals below also include stylesheets and helpers.

A single shared button qualifies as shared styling. Check the main task, dark mode, contrast and small screens before calling a screen finished.

| Area | Files | Shared here or imported | Glass here | Glass via imports only | Raw | Done |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Account | 10 | 6 | 0 | 0 | 0 | 1 |
| Household map and plan | 26 | 18 | 0 | 2 | 0 | 0 |
| Checker | 20 | 6 | 0 | 0 | 0 | 0 |
| Programmes | 22 | 19 | 0 | 5 | 0 | 0 |
| Library | 83 | 56 | 0 | 0 | 0 | 0 |
| Pricing | 1 | 1 | 0 | 0 | 0 | 1 |
| Checkout | 1 | 1 | 0 | 0 | 0 | 1 |
| Gift | 1 | 1 | 0 | 0 | 0 | 1 |
| Other pages | 40 | 40 | 11 | 15 | 0 | 2 |

- **Glass here** counts explicit glass classes and variables. **Brand (glass)** means a shared class such as `button-secondary` uses glass in its CSS. **Brand** shows another shared class or a kw utility. **Token** shows a defined `--kw-*` variable, including spacing. **Alias** shows only legacy variables in that file.
- **Local** means CSS, class or inline styling without a recognised shared reference. A dash means no evidence, which is common in wrappers and helper files. Neither implies a raw colour.
- Examples prioritise glass and flag imported CSS that uses only aliases. Imports follow local static TSX, JSX and CSS, excluding SiteHeader and SiteFooter. A module can contain unused rules. Runtime classes, dynamic imports and the CSS cascade need manual review.
- Raw matches include hex and colour functions, named colours in style properties and Tailwind palette classes. Print-only CSS is excluded. The existing design lint still applies independently.
- **done** means the page source was checked for the listed shared class and raw colours. After source review, add a path and required class to `done` in `scripts/design-coverage.mjs`. Vitest rejects missing pages, lost classes or raw colours, including mixed styles and imported UI.
- Programmes includes academy and course work. Checker includes device checks. Library includes remaining feature UI. Listing a source file says nothing about release status.

## Account

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/account/delete/page.tsx` | Brand `section` | — | — | — |
| `app/account/page.tsx` | Brand (glass) `button-secondary` | Brand (glass) `button-secondary` in `app/account/BrowserPrivacy.tsx` | — | done · `card` |
| `app/account/receipt/page.tsx` | Brand `section` | Brand (glass) `button-secondary` in `app/checklist/PrintButton.tsx` | — | — |
| `app/emails/unsubscribe/page.tsx` | Brand `section` | — | — | — |
| `app/sign-in/page.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/account-guidance/ui/account-guidance-with-slices.tsx` | — | — | — | — |
| `features/account-guidance/ui/account-guidance.tsx` | Local | — | — | — |
| `features/account-guidance/ui/index.tsx` | — | — | — | — |
| `features/privacy-export/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/privacy-export/ui/photo-review.tsx` | Local | — | — | — |

## Household map and plan

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/library/first-phone/pack/page.tsx` | Brand `page-hero` | Brand (glass) `button-secondary` in `components/FirstPhonePack.tsx` | — | — |
| `app/library/first-phone/page.tsx` | Brand (glass) `chip` | Brand (glass) `chip` in `components/FirstPhoneWalkthrough.tsx` | — | — |
| `app/library/household/page.tsx` | Token `--kw-space-8` | Glass `--kw-glass-bg` in `components/household/household.module.css` | — | — |
| `app/library/household/sharing/page.tsx` | — | Glass `--kw-glass-bg` in `components/sync/sharing.module.css` | — | — |
| `app/library/start/page.tsx` | Brand `page-hero` | — | — | — |
| `app/plan/page.tsx` | Brand `page-hero` | Brand (glass) `button-secondary` in `components/FirstPhonePlan.tsx` | — | — |
| `app/start/page.tsx` | Brand `page-hero` | Brand (glass) `button-secondary` in `components/FirstPhoneQuestions.tsx` | — | — |
| `features/first-session/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/first-session/ui/session.tsx` | — | — |
| `features/first-session/ui/session.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/household-briefing/ui/index.tsx` | — | — | — | — |
| `features/household-changes/ui/index.tsx` | — | — | — | — |
| `features/household-changes/ui/panel.tsx` | — | — | — | — |
| `features/household-coordination/ui/coordination.module.css` | Alias `--line` | — | — | — |
| `features/household-coordination/ui/coordination.tsx` | Local | Brand (glass) `button-secondary` in `components/FirstPhonePack.tsx`<br>Alias `--line` in `features/household-coordination/ui/coordination.module.css` | — | — |
| `features/household-coordination/ui/index.tsx` | — | Brand (glass) `button-secondary` in `components/FirstPhonePack.tsx`<br>Alias `--line` in `features/household-coordination/ui/coordination.module.css` | — | — |
| `features/household-data/ui/household-with-slices.tsx` | — | Brand (glass) `button-secondary` in `components/MemberHousehold.tsx` | — | — |
| `features/household-data/ui/index.tsx` | — | Brand (glass) `button-secondary` in `components/MemberHousehold.tsx` | — | — |
| `features/household-home/ui/home-view.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/household-home/ui/home.tsx` | — | Brand (glass) `button-secondary` in `features/household-home/ui/home-view.tsx` | — | — |
| `features/household-home/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/household-home/ui/home-view.tsx` | — | — |
| `features/household-maintenance/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/household-maintenance/ui/maintenance.tsx` | — | — |
| `features/household-maintenance/ui/maintenance.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/offline-household-pack/ui/index.tsx` | — | — | — | — |
| `features/offline-household-pack/ui/pack-builder.tsx` | — | — | — | — |
| `features/portable-household-pack/ui/index.tsx` | — | — | — | — |
| `features/portable-household-pack/ui/pack-view.tsx` | Local | — | — | — |

## Checker

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `features/browser-check/ui/check.module.css` | Alias `--ink` | — | — | — |
| `features/browser-check/ui/copy.ts` | — | — | — | — |
| `features/browser-check/ui/index.tsx` | Local | Alias `--ink` in `features/browser-check/ui/check.module.css` | — | — |
| `features/browser-check/ui/setup-steps.ts` | — | — | — | — |
| `features/combined-clues/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/dns-check/ui/check.module.css` | Alias `--ink` | — | — | — |
| `features/dns-check/ui/index.tsx` | Local | Alias `--ink` in `features/dns-check/ui/check.module.css` | — | — |
| `features/dns-check/ui/result.ts` | — | — | — | — |
| `features/link-and-qr/ui/index.tsx` | Local | Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/link-and-qr/ui/preview.module.css` | Local | — | — | — |
| `features/request-check/ui/RequestCheck.tsx` | Local | Token `--kw-color-text` in `features/request-check/ui/request-check.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/request-check/ui/RequestResult.tsx` | Local | Token `--kw-color-text` in `features/request-check/ui/request-check.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/request-check/ui/analysis.worker.ts` | — | — | — | — |
| `features/request-check/ui/present-result.ts` | — | — | — | — |
| `features/request-check/ui/release.ts` | — | — | — | — |
| `features/request-check/ui/request-check.module.css` | Token `--kw-color-text` | — | — | — |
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
| `app/library/academy/page.tsx` | Local | Glass `--kw-glass-bg` in `components/academy/academy.module.css` | — | — |
| `app/library/courses/[slug]/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/courses/page.tsx` | Brand `card-grid` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/practice/[slug]/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/practice/page.tsx` | Brand `card-grid` | Brand `section` in `lib/member/ui.tsx` | — | — |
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
| `app/library/age/[band]/page.tsx` | Brand (glass) `chip` | — | — | — |
| `app/library/conversations/page.tsx` | Brand `page-hero` | Brand (glass) `chip` in `components/ContentArticle.tsx` | — | — |
| `app/library/downloads/page.tsx` | Brand `page-hero` | — | — | — |
| `app/library/emails/page.tsx` | Brand `card` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/family-agreement/page.tsx` | — | Brand (glass) `button-secondary` in `components/FamilyAgreementBuilder.tsx` | — | — |
| `app/library/page.tsx` | Brand `page-hero` | Brand `container` in `components/LibraryLocked.tsx`<br>Alias `--ink` in `app/library/dashboard.module.css` | — | — |
| `app/library/platforms/[slug]/page.tsx` | Brand `container` | Brand (glass) `chip` in `components/ContentArticle.tsx` | — | — |
| `app/library/platforms/page.tsx` | — | Brand `section` in `components/PlatformExplorer.tsx` | — | — |
| `app/library/playbooks/[slug]/page.tsx` | — | Brand (glass) `chip` in `components/ContentArticle.tsx` | — | — |
| `app/library/tools/[slug]/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/tools/family-worries/page.tsx` | Brand `card` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/tools/page.tsx` | Brand `card` | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/whats-changed/page.tsx` | — | Brand `text-kw-muted` in `components/guides/MemberGuideChanges.tsx` | — | — |
| `app/library/whats-changing/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `app/library/x/[feature]/page.tsx` | — | Brand `section` in `lib/member/ui.tsx` | — | — |
| `features/advice-corrections/ui/index.tsx` | — | — | — | — |
| `features/ai-at-home/ui/choices.tsx` | Brand `card` | — | — | — |
| `features/ai-at-home/ui/index.tsx` | Local | Brand `card` in `features/ai-at-home/ui/choices.tsx` | — | — |
| `features/ai-at-home/ui/layout.module.css` | Local | — | — | — |
| `features/ai-at-home/ui/practice.tsx` | Brand `card` | Brand `card` in `features/ai-at-home/ui/choices.tsx` | — | — |
| `features/ai-companion-boundaries/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/ai-memory-planner/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/ai-permission-lab/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/ask-trusted-person/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/backup-restore-drill/ui/index.tsx` | Local | Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/calendar-reminders/ui/button.tsx` | Local | — | — | — |
| `features/calendar-reminders/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/compatibility-planner/ui/index.tsx` | — | Token `--kw-color-border-strong` in `features/compatibility-planner/ui/planner.module.css` | — | — |
| `features/compatibility-planner/ui/planner.module.css` | Token `--kw-color-border-strong` | — | — | — |
| `features/compatibility-planner/ui/planner.tsx` | Local | Token `--kw-color-border-strong` in `features/compatibility-planner/ui/planner.module.css` | — | — |
| `features/contact-move/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/contact-move/ui/planner.tsx` | — | — |
| `features/contact-move/ui/planner.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/continuity-pack/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/creator-studio/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/device-handover/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/device-handover/ui/studio.tsx`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/device-handover/ui/studio.tsx` | Brand (glass) `button-secondary` | Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/event-review/ui/index.tsx` | — | — | — | — |
| `features/evidence-workspace/ui/credential-reader.tsx` | Local | Token `--kw-color-border-strong` in `features/evidence-workspace/ui/workspace.module.css` | — | — |
| `features/evidence-workspace/ui/index.tsx` | Local | Token `--kw-color-border-strong` in `features/evidence-workspace/ui/workspace.module.css` | — | — |
| `features/evidence-workspace/ui/workspace.module.css` | Token `--kw-color-border-strong` | — | — | — |
| `features/first-earnings-lab/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/help-handshake/ui/index.tsx` | Brand `button` | — | — | — |
| `features/help-without-taking-over/ui/index.tsx` | Local | — | — | — |
| `features/independence-ladder/ui/index.tsx` | Local | — | — | — |
| `features/library-search/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/library-search/ui/search.tsx` | — | — |
| `features/library-search/ui/search.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/low-data-resume/ui/index.tsx` | — | — | — | — |
| `features/my-way/ui/index.tsx` | — | — | — | — |
| `features/my-way/ui/task.module.css` | Local | — | — | — |
| `features/my-way/ui/task.tsx` | Local | — | — | — |
| `features/photo-cleaner/ui/index.tsx` | Local | Token `--kw-color-border` in `features/photo-cleaner/ui/photo.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/photo-cleaner/ui/photo-editor.tsx` | Local | Token `--kw-color-border` in `features/photo-cleaner/ui/photo.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/photo-cleaner/ui/photo.module.css` | Token `--kw-color-border` | — | — | — |
| `features/platform-guides/ui/choices.tsx` | Brand `card` | — | — | — |
| `features/platform-guides/ui/index.tsx` | Local | Brand `section` in `components/PlatformExplorer.tsx` | — | — |
| `features/platform-guides/ui/layout.module.css` | Local | — | — | — |
| `features/practice-before-freedom/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/practice-before-freedom/ui/trial.tsx` | — | — |
| `features/practice-before-freedom/ui/trial-options.ts` | — | — | — | — |
| `features/practice-before-freedom/ui/trial.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/privacy-review/ui/index.tsx` | Brand (glass) `button-secondary` | Token `--kw-color-border-strong` in `features/privacy-review/ui/privacy.module.css`<br>Alias `--line` in `features/_kit/result.module.css` | — | — |
| `features/privacy-review/ui/privacy.module.css` | Token `--kw-color-border-strong` | — | — | — |
| `features/prompt-privacy/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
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
| `features/settings-practice/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/setup-coverage/ui/index.tsx` | — | — | — | — |
| `features/shared-device-hand-back/ui/index.tsx` | Local | — | — | — |
| `features/simple-adult-view/ui/index.tsx` | — | — | — | — |
| `features/situation-help/ui/index.tsx` | Local | — | — | — |
| `features/supportive-conversation/ui/conversation-builder.tsx` | Local | — | — | — |
| `features/supportive-conversation/ui/index.tsx` | — | — | — | — |
| `features/ultimate-demo/ui/demo.tsx` | Brand (glass) `button-secondary` | — | — | — |
| `features/ultimate-demo/ui/index.tsx` | — | Brand (glass) `button-secondary` in `features/ultimate-demo/ui/demo.tsx` | — | — |
| `features/who-can-see-this/ui/index.tsx` | Brand (glass) `button-secondary` | — | — | — |

## Pricing

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/pricing/page.tsx` | Brand (glass) `button-secondary` | Brand (glass) `button-secondary` in `components/BuyBox.tsx` | — | done · `price-card` |

## Checkout

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/checkout/[tier]/page.tsx` | Brand (glass) `chip` | Brand `button` in `components/StandingNote.tsx` | — | done · `chip` |

## Gift

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/gift/page.tsx` | Brand (glass) `button-secondary` | — | — | done · `card` |

## Other pages

| Source | Here | Via UI imports | Raw colours | Guard |
| --- | --- | --- | --- | --- |
| `app/admin/blocks/page.tsx` | Token `--kw-color-text-strong` | — | — | — |
| `app/apps/[slug]/page.tsx` | — | Glass `kw-glass` in `components/topics/PlatformEntryPage.tsx` | — | — |
| `app/checklist/page.tsx` | Brand `section` | Brand (glass) `button-secondary` in `app/checklist/PrintButton.tsx` | — | — |
| `app/code-word/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/free-tools/CodeWordBuilder.tsx` | — | — |
| `app/concierge/page.tsx` | Brand `page-hero` | — | — | — |
| `app/emergency/page.tsx` | Brand (glass) `site-header` | — | — | — |
| `app/everything-we-cover/page.tsx` | Brand `kw-backdrop` | Token `--kw-space-8` in `components/topics/AZIndex.module.css` | — | — |
| `app/family-pact/page.tsx` | Brand `kw-backdrop` | Glass `kw-glass` in `components/free-tools/FamilyPact.tsx` | — | — |
| `app/first-hour/page.tsx` | Brand (glass) `site-header` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/for-schools/family-challenge/page.tsx` | Brand (glass) `site-header` | Token `--kw-space-8` in `components/free-tools/FreeTools.module.css` | — | — |
| `app/for-schools/page.tsx` | Brand `page-hero` | Brand `card` in `components/SchoolEnquiryForm.tsx` | — | — |
| `app/guides/[slug]/page.tsx` | — | Glass `kw-glass` in `components/guides/GuidePage.tsx` | — | — |
| `app/guides/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/guides/GuidePage.module.css` | — | — |
| `app/how-it-works/page.tsx` | Brand `kw-home` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | — |
| `app/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | done · `kw-glass` |
| `app/privacy/page.tsx` | Brand `section` | — | — | — |
| `app/quiz/page.tsx` | Brand (glass) `chip` | Brand `card` in `components/Quiz.tsx` | — | — |
| `app/research/[slug]/page.tsx` | — | Glass `kw-glass` in `components/research/DigestView.tsx` | — | — |
| `app/research/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/research/DigestView.tsx` | — | — |
| `app/sample/page.tsx` | Brand `section` | Brand (glass) `button-secondary` in `app/checklist/PrintButton.tsx` | — | — |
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
| `app/trust/people/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | — |
| `app/trust/report/page.tsx` | Glass `kw-glass` | Token `--kw-space-8` in `components/trust/Trust.module.css` | — | — |
| `app/what-you-get/page.tsx` | Glass `kw-glass` | Glass `kw-glass` in `components/marketing/Sections.tsx` | — | — |
