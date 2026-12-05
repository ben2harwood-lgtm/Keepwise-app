# KeepWise design system: Liquid Glass

Chosen by Ben on 5 Dec 2026, from five researched directions (canvas: "KeepWise visual directions"). Frosted, layered panels over soft green and warm light, with Apple-grade type and spacing. Dark mode is "Night Forest" and follows the device setting.

- Tokens: `app/tokens.css` (the only place colours are written)
- Shared component layer: `app/brand.css`, built on the tokens
- Tailwind: `kw-*` colours, radii, shadows and durations in `tailwind.config.ts`, all pointing at the tokens
- Lint: `npm run design-lint` (report) and `--ratchet` in `prebuild` (blocks new raw colours)

## 1. Principles

1. **Calm is the credential.** No scare graphics, no red unless something is urgent, no countdowns, badges or scores.
2. **One idea per screen.** Each screen has one primary action. The glass panel holds the thing that matters; everything else sits back.
3. **Glass never costs legibility.** Text on glass must pass WCAG 2.2 AA against the *worst* backdrop under it. Glass falls back to solid surfaces when the browser lacks blur, or the person asks for reduced transparency or more contrast.
4. **Show the real product.** Marketing pages show real KeepWise screens in glass panels, not stock photos or illustration.
5. **Honest labels.** Visual weight follows evidence: something an adult marked done never looks like something a test observed (section 4.6).

## 2. Tokens

Use the semantic `--kw-*` names. Primitives (`--kw-forest-800`, `--kw-sage-200` ...) exist only to build the semantic layer. Legacy names (`--canvas`, `--ink`, `--cedar`, `--source-blue` ...) are aliases so older pages restyle without edits; new code must not use them.

### Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--kw-color-bg` | mist `#eef1ec` | `#0a0f0d` | Page ground |
| `--kw-color-surface` | `#ffffff` | `#17201c` | Solid cards |
| `--kw-color-surface-2` | `#f6f8f5` | `#1b2621` | Quiet fills, inputs |
| `--kw-color-text-strong` | `#0e1512` | `#eef2ee` | Headings |
| `--kw-color-text` | `#2b3530` | `#d9e0db` | Body |
| `--kw-color-text-muted` | `#4d5b54` | `#a7b2ab` | Secondary text (AA on bg and surface) |
| `--kw-color-accent` | forest `#0f3b2e` | mint `#dcebe2` | Primary buttons, key marks |
| `--kw-color-text-on-accent` | white | `#0a0f0d` | Text on accent |
| `--kw-color-link` | `#1a5c45` | `#9fd0b6` | Links |
| `--kw-color-highlight` | brass `#8a6a33` | `#d6b67a` | Small labels, "kept current" notes. Never large fills |
| `--kw-color-mark` | `#f1e5c8` | brass 30% | The exact words a scam message asks for |
| `--kw-color-caution` / `-soft` | amber | amber | Things to check soon |
| `--kw-color-urgent` / `-soft` | `#9e3a30` | `#f0a99f` | Emergency routes only |
| `--kw-color-info` / `-soft` | plum | plum | Neutral information |

Rule: one accent per screen. Brass appears at most twice per screen.

### Glass

| Token | Purpose |
|---|---|
| `--kw-glass-bg`, `--kw-glass-bg-strong` | Panel fill (58% / 78% white; dark: forest 62% / 82%) |
| `--kw-glass-border`, `--kw-glass-highlight` | Hairline edge and the 1px inner top light that makes glass read as glass |
| `--kw-glass-blur` | `blur(28px) saturate(180%)` |
| `--kw-glass-tinted-bg` | Forest glass for one emphasised panel per screen |
| `--kw-backdrop` | The soft green and sand light field behind heroes |

Classes: `.kw-glass`, `.kw-glass--tinted`, `.kw-backdrop`, `.kw-mark`.

### Type

System type: SF Pro on Apple devices, then Inter, Segoe UI and Roboto. No web font is loaded, so pages render instantly.

| Token | Size | Use |
|---|---|---|
| `--kw-text-display-xl` | 48 to 80px | Home hero |
| `--kw-text-display` | 40 to 64px | Page heroes |
| `--kw-text-title-1` | 28 to 40px | Section titles |
| `--kw-text-title-2` / `-3` | 26 / 20px | Card titles |
| `--kw-text-body-lg` / `-body` | 21 / 17px | Lede / body (17px minimum for body) |
| `--kw-text-small` / `-caption` | 15 / 13px | Meta, source stamps |

Display tracking `-0.04em`, titles `-0.025em`, body `-0.01em`. Sentence case everywhere; no all-caps headings.

### Space, shape, depth, motion

- Space: 4px base, `--kw-space-1` (4) to `--kw-space-10` (128). Sections 96 to 128px apart on desktop, 64 on phones.
- Radius: `xs 8`, `sm 12`, `md 20` (cards), `lg 28` (glass panels), `xl 36` (hero media), `pill` (buttons, chips).
- Shadow: `--kw-shadow-1` resting, `-2` raised glass, `-3` the one hero object, `-accent` under primary buttons.
- Motion: `--kw-duration-fast` 120ms (press), `--kw-duration` 220ms (hover, reveal), `--kw-duration-slow` 360ms (panel entry), easing `--kw-ease`. Motion explains a change of state and nothing else: no looping or decorative animation. All durations drop to 0 under reduced motion.
- Touch targets: at least `--kw-tap` (44px).

## 3. Accessibility rules (non-negotiable)

- WCAG 2.2 AA: text 4.5:1, large text and UI edges 3:1, checked against the darkest and lightest backdrop under glass.
- Works at 200% zoom and 375px wide with no sideways scroll.
- `prefers-reduced-transparency`, `prefers-contrast: more` and `prefers-reduced-motion` are honoured in `tokens.css`.
- Colour never carries meaning alone: every status has a word and an icon.
- Print stays black on white (`@media print` blocks are exempt from the lint).

## 4. Components

Each component uses tokens only. Existing class names in `brand.css` are listed where they already exist.

### 4.1 Header (`.site-header`)
Sticky glass bar, 54 to 56px tall. Brand mark left, up to six text links, one pill primary action right. On phones the links collapse behind a menu button.

### 4.2 Buttons (`.button`, `.button-primary`, `.button-secondary`)
- Primary: forest pill, white text, accent shadow, scale 0.98 on press. One per screen.
- Secondary: glass pill, forest text.
- Quiet: text link in `--kw-color-link`, underlined on hover.
- Height 44px minimum, 52px for hero actions.

### 4.3 Glass panel (`.kw-glass`)
Radius 28, padding 24 to 32. Holds the screen's main object: this week's plan, a check result, a sign-in form. At most two glass panels overlap; a third becomes a solid card.

### 4.4 Card (`.card`, `.price-card`)
Solid surface, radius 20, shadow 1. For lists of equal items. The featured price card uses the accent fill.

### 4.5 Answer card (KW146)
The fixed structure for every answer, guide step and tool result, in this order:
1. **Answer**: one sentence, title-2.
2. **Do this first**: brass label, one action, body-lg semibold.
3. **Next steps**: numbered, 3 at most before "show more".
4. **Why**: one short paragraph, links to the evidence card.
5. **Check it**: how to confirm it worked yourself.
6. **Sources and last checked**: source-and-date stamp (4.7).
7. **Keep this**: save, print or share with the household.

### 4.6 Evidence labels (four types, never merged)
Small pill with icon and words, never a green "safe" badge:
| Type | Words | Style |
|---|---|---|
| Guide read | "From [provider]'s guide" | outline, muted |
| Marked by an adult | "Marked done by you, [date]" | outline, text |
| Test observed | "Seen in this browser, [date]" | accent-soft fill |
| Provider reported | "[Provider] reports this setting" | info-soft fill |

### 4.7 Source-and-date stamp (`.source-rule`)
Caption size, muted: "[Source name] · Last checked [date]". Always visible, never in a tooltip.

### 4.8 Message check result
Answer card variant. The message is quoted on `--kw-color-surface-2`, and the exact request is wrapped in `.kw-mark`. The link destination is shown in `--kw-font-mono`. Never uses the words safe, verified or protected.

### 4.9 Callouts
`info`, `caution`, `urgent`, each with soft fill, a word label and an icon. Urgent is only for emergency routes and points to the emergency signpost.

### 4.10 Household tiles
Glass or surface tile per person or device: name, what is left ("1 step left", "All set up"), and a progress bar in accent when something is in progress. No scores or percentages.

### 4.11 Chips (`.chip`, `.chip-green`, `.chip-copper`, `.chip-plum`)
Pill, caption size, for filters and facts. Not buttons.

### 4.12 Form controls
Inputs on `--kw-color-surface-2`, radius 12, 48px tall, label above, focus ring 2px `--kw-color-focus` offset 3px. Choice cards (`.choice-card`) are 56px minimum.

### 4.13 Printables
Plain black on white, system type, no glass, no backdrop. Same structure as the screen version.

## 5. Dark mode

Light and dark ("Night Forest") follow the device setting. `<html data-theme="light">` or `data-theme="dark"` pins one mode (for a future in-app switch). Every stylesheet and inline style in `app/`, `components/` and `features/` uses tokens, and `npm run design-lint -- --strict` passes with 0 raw colours, so `prebuild` now fails on any raw colour. Pixel-drawing code (canvas, QR codes, a child's exported picture) is exempt in `design-lint.baseline.json` with reasons.

## 6. References

- Apple's Liquid Glass design language, and the 2026 Apple Design Award winners praised for it (Moonlitt, Tide Guide): https://www.apple.com/uk/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/
- Calm, restrained art direction as the 2026 trust pattern in finance: https://www.digidop.com/blog/2026-design-trends-for-finance-websites
