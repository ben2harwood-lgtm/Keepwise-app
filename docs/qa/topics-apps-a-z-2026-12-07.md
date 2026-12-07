# Visual and accessibility QA: topic, app and A to Z pages, 2026-12-07

Task KW-AG-104. Report only — no pages, components, styles or tests were modified.

## Setup

- Base commit: `eed2b42` (`ultimate`).
- Build and server: `npm ci` (exit 0), `npm run build` (exit 0; `content-lint` and `design-lint` passed, 106/106 static pages generated), `npm start` on `http://localhost:3000`.
- Browser and tools: `playwright-core` `1.64.1` and `axe-core` `4.12.1` (both already present in `node_modules`; no packages or browsers were added) driving the already-installed Google Chrome `158.0.8127.108` headless on macOS.
- Scripts and screenshots were kept outside the repository; none are committed.

## How each check was done

| Viewport / scheme | Configuration |
|---|---|
| 375 light / 375 dark | `375×812` CSS px, `deviceScaleFactor: 1`, `colorScheme: "light"` and `"dark"`. |
| 1280 light / 1280 dark | `1280×800` CSS px, `deviceScaleFactor: 1`, `colorScheme: "light"` and `"dark"`. |
| 375 @ 200% zoom | `188×406` CSS px, `deviceScaleFactor: 1`, `colorScheme: "light"` (also spot-checked in `dark` and with CSS `documentElement.style.zoom = "2"` on `375×812`). |

| Check | Method |
|---|---|
| Horizontal scroll | Checked `document.documentElement.scrollWidth > window.innerWidth` across all five viewport/scheme configurations (and with `details.site-menu` opened at 375px and 188px). Because `body` sets `overflow-x: hidden`, also checked every visible element's `getBoundingClientRect().right` against `window.innerWidth`. |
| Clipped / overlapping text | Checked every visible text node's `Range.getClientRects()` against the viewport edges and any `overflow: hidden/clip` ancestor, checked pairwise intersections (>2 px in both axes) between text boxes of distinct elements, checked `#letter-*` anchor scroll alignment on `/everything-we-cover`, and visually inspected full-page screenshots. |
| axe-core (serious / critical) | Injected `node_modules/axe-core/axe.js` and ran `axe.run()` on every page in all five configurations (plus `/topics` at 375px with `details.site-menu` open), filtering to `impact === "serious"` or `"critical"`. |
| Focus outline (first 3 links) | Reset focus to top of page and pressed `Tab` to reach the first three `<a>` elements in document order (and also verified the first three links inside `<main>` and header `<summary>Menu</summary>`). Checked computed `outline` / `box-shadow` change vs unfocused state and whether the sticky header obscured the focused link or its focus ring. |
| Internal links (non-404) | Collected every `a[href]` on all 16 pages (including inside the collapsed mobile `details.site-menu`), deduplicated same-origin URLs (73 unique paths), and sent one `GET` request each (`redirect: "follow"`) against `http://localhost:3000`. Also verified all 18 same-page `#letter-*` targets exist in the DOM on `/everything-we-cover`. |

## Results (page × check)

Every cell covers all five viewport/scheme configurations (`375` light/dark, `1280` light/dark, `375` @ 200% zoom). `pass` = no failure in any configuration; failure codes (`F1`, `F2`) are listed below.

| Page | Horizontal scroll | Clipped / overlapping text | axe-core (serious / critical) | Focus outline (first 3 links) | Internal links (non-404) |
|---|---|---|---|---|---|
| `/topics` | pass | pass | pass | **fail** (F1) | pass |
| `/topics/scams-and-money` | pass | pass | pass | pass | pass |
| `/topics/ai` | pass | pass | pass | pass | pass |
| `/topics/apps-games-and-social` | pass | pass | pass | pass | pass |
| `/topics/devices-and-home` | pass | pass | pass | pass | pass |
| `/topics/screen-time-and-wellbeing` | pass | pass | pass | pass | pass |
| `/topics/privacy-and-footprint` | pass | pass | pass | pass | pass |
| `/topics/online-harms` | pass | pass | pass | pass | pass |
| `/topics/growing-up-online` | pass | pass | pass | pass | pass |
| `/topics/when-something-happens` | pass | pass | pass | pass | pass |
| `/apps/roblox` | pass | pass | pass | pass | pass |
| `/apps/whatsapp` | pass | pass | pass | pass | pass |
| `/apps/apple-screen-time` | pass | pass | pass | pass | pass |
| `/apps/ai-chatbots` | pass | pass | pass | pass | pass |
| `/apps/broadband-router` | pass | pass | pass | pass | pass |
| `/everything-we-cover` | pass | **fail** (F2) | pass | pass | pass |

## Failure notes

- **F1** (`/topics`, 375px @ 200% zoom, focus outline): `a[class*="areaLink"]` (first card, "Scams, fraud and money", the 2nd link reached by Tab) scrolls to `top: 49px` while sticky `header.site-header` extends to `bottom: 65px`, covering the top 16 px of the card and hiding the top edge of its `3px solid` focus outline behind the header (repeats on subsequent tall cards, e.g. "Apps, games and social media" at `top: 36px`).
- **F2** (`/everything-we-cover`, 375px light/dark and 375px @ 200% zoom, overlapping text on anchor jump): `h2#letter-c` (and sibling `h2#letter-*` headings) use `scroll-margin-top: var(--kw-space-8)` (`64px`), which lands at `top: 64px` against the `65px`-tall mobile `header.site-header` — a 1 px overlap with the sticky header's bottom edge when clicking a jump-to-letter link.

## Additional notes (non-failing)

- **axe-core details**: Zero `critical`, `serious`, `moderate` or `minor` violations were reported across all 16 pages and all five configurations. `axe-core` marked `color-contrast` as `incomplete` on hero text sitting over `.kw-backdrop` radial gradients (2–3 elements per page: `h1`, `.lede`, and `.kicker` / `.kicker a`) because automated tools cannot sample gradients. Calculating contrast against the worst-case overlapping gradient stops in `app/tokens.css` yields minimums of **4.82:1** in light mode (`--kw-color-text-muted`) and **5.42:1** in dark mode, with headings and body copy above **8.5:1**; all read clearly on screenshots.
- **Internal links**: All **73 unique internal URLs** linked across the 16 pages returned **HTTP 200** (including all 9 `/topics/*` pages, all 19 `/apps/*` pages, 27 `/guides/*` pages, and shared header/footer/CTA routes). All 18 `#letter-*` anchors on `/everything-we-cover` resolved to matching `id` elements. No external links appeared on these 16 pages.
- **Mid-word wrapping at 375px @ 200% zoom (188 px wide)**: Zero horizontal scroll and zero clipping occur because `overflow-wrap: anywhere` (`app/globals.css`) breaks long words rather than overflowing. However, `--kw-text-display` has a `2.5rem` (`42.5px`) minimum, which causes words outside Chromium's hyphenation dictionary to break mid-word without hyphens in `h1` (`Everythi/ng`, `Keepwis/e`, `Broadba/nd`, `ChatGP/T`, `WhatsAp/p`) and in narrow padded cards (`independenc/e`, `companion/s`, `underneat/h`, `PlayStatio/n`, `supervisio/n`).

## Suggested fixes

1. **Prevent sticky header from obscuring focused links on `/topics` at 200% zoom (F1)**
   - `components/topics/TopicAreaPage.module.css` (lane AG): add `scroll-margin-top: calc(var(--kw-space-8) + var(--kw-space-4));` (`80px`) to `.areaLink` so keyboard focus clears the 65 px mobile sticky header with room for the 3 px focus outline.
   - `app/brand.css` (Team 7 — coordinate before editing): optionally set a global `scroll-padding-top: 80px` on `html` so every sticky-header page benefits consistently.
2. **Give A–Z letter jump targets clearance below the 65 px mobile sticky header (F2)**
   - `components/topics/AZIndex.module.css` (lane AG): raise `scroll-margin-top` on `.group` and `.h2` from `var(--kw-space-8)` (`64px`) to `calc(var(--kw-space-8) + var(--kw-space-4))` (`80px`).
3. **Avoid mid-word breaks in headings and cards at 375px @ 200% zoom (readability polish)**
   - `components/topics/TopicAreaPage.module.css`, `components/topics/PlatformEntryPage.module.css`, and `components/topics/AZIndex.module.css` (lane AG): use a smaller responsive floor for `.title` at very narrow viewports (e.g. `clamp(1.75rem, 4vw + 1rem, 4rem)` or a `@media (max-width: 240px)` override) and tighter card padding (`clamp(var(--kw-space-3), 4vw, var(--kw-space-5))`) on `.areaLink`, `.card`, and `.aiAge`.
