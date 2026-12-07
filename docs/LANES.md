# KeepWise build lanes (founding-membership sale)

Approved by Ben on 5 Dec 2026. Goal: founding memberships on sale **Fri 18 Dec 2026** (backstop Fri 8 Jan 2027).
Full plan: "KeepWise: build order to sell founding memberships early" (Claude Doc, project files).

**Repository (from 6 Dec 2026):** `ben2harwood-lgtm/Keepwise-app` (public). Target branch `ultimate`. The old
`ben2harwood-lgtm/keepwise` repo is private and frozen: do not open PRs there. PR numbers below restart in this repo;
earlier numbers refer to the old repo.

**Builder capacity (5 Dec, Ben):** Codex has about 30% of its tokens left until its reset. Until then Claude builds
lanes S3 and S4 as well, and Codex is kept for Tier 2 reviews (payments, legal, auth, security). Google Antigravity
joins through a bridge for lane AG below. When Codex resets, S3 and S4 can move back to Codex: update this file when
they do.

**Before you start a job, check this file.** If your job writes a file owned by another lane, stop and ask that lane's
owner instead. Add your in-flight work to the "In flight" table at the bottom in the same PR that starts it.

## Review tiers (KeepWise only)

- **Tier 1** (copy, static pages, layout, styling, tokens, tests/CI): merges on green CI.
- **Tier 2** (payments, checkout, auth, personal data, storage/sync, security/privacy, scam checker logic, and
  **legal, offer and refund wording**): needs a review by a different model from the builder before merge.
  Claude-built Tier 2 work is reviewed by Codex (`@codex review`); Codex-built Tier 2 work is reviewed by Claude or Astra.
  Work Antigravity does with Opus inside counts as Claude for this rule: it is not a second-model review of Claude's work.
- State the tier in every PR description.

## Lanes and file ownership

| Lane | Builder | Owns | Jobs, in order |
| --- | --- | --- | --- |
| **S1 Money path** | Claude | `app/api/billing/**`, `app/checkout/**`, `app/auth/**`, `app/api/account/**`, `app/account/**`, `lib/billing/**`, `lib/auth/**`, `lib/membership.ts`, `lib/access.ts`, `lib/checkout.ts`, `supabase/migrations/**` | M1-lite (reconcile parked KW-ERASE, KW-EMAILS, KW-CONVERGE, KW-RENEW-REHEARSAL) → founding access date + offer version stamp → launch walk (buy, access, first output, refund, erasure, second browser, sign-out clearing) → FIN-KEEP → M3/M4 in full → M5 allowlist and privacy-safe counts |
| **S2 Hosting and release** | Claude | `wrangler.jsonc`, `open-next.config.ts`, `lib/launch.ts`, `docs/launch/**`, monitoring and disable switch | Free-site hosting (M0-FREE) → founding release card → hosted test-mode rehearsal → live switch with Ben |
| **Build thread** | Claude | Approved FINISH-INDEX cards, `features/_shell/**` and `lib/member/browser.ts` (FIN-SHELL), `lib/release.ts`, `docs/release/**`; until PR 17 merges also `middleware.ts`, `next.config.mjs`, `components/BuyBox.tsx`, `components/SiteHeader.tsx` | PR 17 (R0 free-only switch) → FIN-CLAIMS → household core for day one: FIN-H1, T16, H18, H2, H12 → H9-ROUTING and H9-CORRECTIONS if FIN-CONTENT clears |
| **S3 Funnel pages** | Claude (Codex after its reset) | New guide routes and content files for the funnels, `app/sitemap.ts`, `app/robots.ts`, small edits to `app/checklist`, `app/sample`, `app/start` (after PR 17 merges) | First phone and iPhone → Android and Family Link → "hi mum" and parcel texts → Spot the Scam → Roblox (after Keyword Planner data) → remind me to recheck (Tier 2) |
| **S4 Offer, legal and trust copy** | Claude (Codex after its reset) | `lib/offer.ts`, wording in `lib/pricing.ts` (price value stays 7900), `app/pricing/**`, `app/terms/**`, `app/privacy/**`, `lib/legal.ts`, homepage copy in `app/page.tsx` (after PR 17 merges), new Trust and People pages | Founding offer wording with a day-one list (Tier 2) → terms, refund and privacy for the founding offer (Tier 2: Codex reviews, then Ben approves) → homepage front door with the three funnels → Trust page v1 → People page, press page drafts |
| **DS / tokens** | Claude (PR 15) | `app/tokens.css`, `app/globals.css`, `app/brand.css`, `tailwind.config.ts`, `scripts/design-lint.mjs` | Liquid Glass tokens and design lint. S3 and S4 build on them |
| **Team 7 Style** (wave 1, from 6 Dec) | Claude (Opus, cloud) | Takes over DS / tokens above, plus `app/page.tsx` (layout and homepage copy; offer, price, refund and data wording stay in `lib/offer.ts` with Team 2) and shared page templates | Homepage for the AI age → style exemplar and page templates → token freeze 11–14 Dec (after that, token changes only by agreement) |

| **AG Antigravity** (watched closely at first; lane owner on Ben's Mac: the Antigravity thread, Opus 5.5) | Antigravity (Opus 5.5 inside Antigravity) | Wave 1 page templates (plan of record "KeepWise Ultimate", "Everything KeepWise covers"), only these paths: `app/topics/page.tsx` and the nine area folders `app/topics/{scams-and-money,ai,apps-games-and-social,devices-and-home,screen-time-and-wellbeing,privacy-and-footprint,online-harms,growing-up-online,when-something-happens}/page.tsx`; `app/apps/[slug]/page.tsx` (per-platform entry pages); `app/everything-we-cover/page.tsx` (A–Z index); `components/topics/**`; `lib/topics/**`; `tests/topics/**`; visual QA reports under `docs/qa/**`. Plus, when S3 or Team 7 hands them over by name: screen files being migrated to the Liquid Glass tokens and approved-content fills | Topic area template and nine area pages → per-platform entry pages → A–Z index → visual QA. Tier 1 only. Templates consume `--kw-*` tokens and `app/brand.css` classes and never edit `app/tokens.css`, `app/brand.css`, `app/globals.css` or `app/page.tsx` (Team 7). Entry pages show titles, the area line and the content files' frontmatter `summary` only, never member guide bodies, and list no sensitive online-harms playbook until the safeguarding review (G2) clears it. Links into these pages from the homepage, header, footer or sitemap are added by their owners (Team 7, Team 1, S3), not by AG. **Never:** payments, checkout, auth, account, personal data, migrations, legal, offer or refund wording, scam checker logic, `lib/launch.ts`, middleware, layout, CI or `scripts/gate/**`, `/code-word`, `/family-pact`, `/first-hour`. Every AG PR gets a Claude (Opus) read of its whole diff before merge until Ben relaxes this |
| **Team 1 Gate and release** (wave 1, from 6 Dec) | Claude (Opus, cloud) | `.github/workflows/**`, `scripts/gate/**`, `tests/gate/**`, `app/layout.tsx`, `app/icon.svg`, `middleware.ts`, `next.config.mjs`, `components/SiteHeader.tsx`, `components/SiteFooter.tsx`; later hosting, the app shell and the share-to-check entry | 10/10 gate Part A in CI (`scripts/gate/README.md`) → test member for gating member screens (with Team 2) → hosting and release. Changes to `scripts/gate/claims-allow.json` and `scripts/gate/privacy-allow.json` are Tier 2 whoever makes them |
| **Team 6 Free tools** (wave 1) | Claude | `app/code-word/**`, `app/family-pact/**`, `app/first-hour/**`, `components/free-tools/**`, `tests/free-tools/**`; one-line route additions to `lib/release.ts` and `lib/launch.ts` (per the rule in launch.ts) | Family code word + callback card → Family AI & Trust Pact → first hour after a scam (Tier 2: reimbursement wording) → wave 2: practice rounds and the public scam radar. Never touches `app/page.tsx`, tokens or brand.css (Team 7), billing/terms (Team 2), layout/middleware/CI (Team 1) |
| **Team 8 Content** (wave 1, from 7 Dec; thread "Build KeepWise guides and AI course") | Claude (Opus, cloud) drafts and edits while Codex is low; GPT drafts and an Opus editor checks sources once Codex resets | Public free guides: `content/guides/**`, `app/guides/**`, `components/guides/**`, `lib/guides.ts`, `tests/guides/**`, the course pages (`app/course/**`, `components/course/**`, `lib/course/**`, `tests/course/**`; progress is opt-in, device-only, Tier 2), and the `"/guides/[slug]"` sample list in `scripts/gate/config.json`. Content files in `content/platforms/**`, `content/playbooks/**`, `content/agebands/**` and `content/academy/**` (bodies only; loaders and readers stay with their owners). Course outline docs under `docs/content/**` | Wave 1, priority sale guides: first iPhone, first Android, "hi Mum" texts, parcel texts, AI and schoolwork (takes over these S3 funnel jobs) → flagship course "AI, Fakes & What to Trust" outline (FIN-FLAGSHIP) → wave 2: the remaining guides, platform page refreshes, academy content. Tier 1. Rules: calm copy, no "safe", "protected" or "guarantee", never claim to detect fakes; statistics only with an entry in `content/claims/register.json`; child-facing content tested with ages 8 to 18; online-harms topics beyond the four cleared ones wait for the safeguarding review (G2). Links from the homepage, header, footer, topic pages and sitemap into `/guides` are added by their owners (Team 7, Team 1, AG). The course player is a separate Tier 2 job. **Never:** payments, auth, account, personal data, legal or offer wording, scam checker logic |
| **Team 3 Household** (wave 2, from 7 Dec; thread "Build the KeepWise household plan") | Claude (Opus, cloud) | Household map, plan and "keep it current": `lib/household/**`, `components/household/**`, `app/library/household/**`, `tests/household/**`, the member home's household entry in `app/library/page.tsx`, and the member-state contract (`lib/member/**`, including `lib/member/browser.ts`, plus the core-slice list in `features/_shell/generate-index.mjs`), taking these over from the build thread | Household map with the three-question first run and this week's actions (FIN-H1 / KW001–003, signature moment 5) → keep it current: rechecks, age-band and device changes, quarterly check-in (KW126) → who does what, relative view. Tier 2 (personal data, storage): every PR gets a Codex review and a green gate. Local-first only: data stays in the member record in this browser until the encrypted sync design (G3-SYNC, Team 4) lands. Fixed choices only: no names, free text, birthdays or schools; children by age band (Children's Code, KW152 pending). Flips "Planned" tags in `components/marketing/product.ts` only by asking Team 7 |

**Wave 1 (from 6 Dec): Team 2, money, account and legal** (PR label `team-2`) holds the S1 money files and the S4 legal and offer files above for auto-renewing memberships (KW-S2): `lib/billing/**`, `lib/pricing.ts`, `lib/offer.ts`, `lib/membership.ts`, `lib/checkout.ts`, `app/checkout/**`, `app/api/billing/**`, `app/api/account/refund` and `export`, `app/terms/**`, `app/privacy/**`, the subscription migration, and `docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md` and `SUBSCRIPTIONS.md`. It also owns `lib/auth/session.ts` and `lib/access.ts`, because the membership's access window is read there (agreed with the coordinator 6 Dec). Other teams ask before changing them.

After PR 17 merges, `middleware.ts` and `next.config.mjs` pass to S2 (from 6 Dec: Team 1), and `components/BuyBox.tsx` to S1.

## Never without Ben

Live Stripe keys, domain/DNS, publishing a page, sending email to real people, switching on `LAUNCH_ALL`, spending money.

## In flight

| PR / branch | Lane | Builder | Tier | What |
| --- | --- | --- | --- | --- |
| this PR | Coordination | Claude | 1 | Point this file at the new repo |
| next | S4 / build thread | Claude | 2 | R0 free-site terms and privacy (old PR 25; Codex passed; waits for Ben's wording approval) |
| next | Styling thread | Claude | 1 | Narrow-screen clipping fixes (old PR 23) |
| `claude/project-thread-h1k4gb` | Team 7 Style | Claude (Opus, cloud) | 1 | Homepage rebuilt for "family safety for the AI age": hero, three ways in, three pillars, nine-area grid, callback band. Home tokens (v2) in `app/tokens.css`, styles in the "Home" section of `app/brand.css` |
| `claude/project-thread-pcihix` | Team 1 Gate | Claude (Opus, cloud) | 2 | Gate's test member gets an auto-renewing membership, so `/account` is gated with its membership card (stand-in now reads `billing_subscriptions` and `billing_payments`); emergency band on member pages becomes a labelled landmark. Test member merged in PR 20 |
| `claude/project-thread-wqy6md` | Team 6 Free tools | Claude | 2 | /code-word, /family-pact, /first-hour (PR 6) |
| `claude/project-thread-hwznzz` | Team 8 Content | Claude (Opus, cloud) | 1 | Flagship course "AI, Fakes & What to Trust": session scripts in `docs/content/course/` (drafts, not published) a playable session 1 at `/course/the-voice-and-the-ask` plus its paper version, and the `/course` progress path and certificate (opt-in, device-only; Tier 2, Codex review). Not on the launch list. Five free guides merged in PR 19 |
| `ag/kw-ag-101-topic-areas` | AG Antigravity | Antigravity (Opus 5.5) | 1 | Topic area template and the nine area pages (`/topics/*`) |
| `claude/project-thread-9re5ra` | Team 3 Household | Claude (Opus, cloud) | 2 | Household map: three-question first run, the map (people, devices, apps, AI tools, recovery), this week's three actions and the whole plan, stored in the member record on this device only |

Merged in the old repo before the move (all included in this repo's first commit): PRs 12, 14, 16–18, 20–22, 24.
