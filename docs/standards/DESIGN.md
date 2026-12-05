# Design system

There is **one** design system, and it does not live here, so it can't drift.

- **Tokens:** `app/tokens.css` is the only home of colours, type, spacing, radii and motion values. Everything else uses its `--kw-*` tokens (or the Tailwind `kw-*` utilities built from them).
- **Written spec:** `docs/design/DESIGN-SYSTEM.md` (Liquid Glass direction, chosen by Ben on 5 December 2026), including dark mode.
- **Shared components:** `features/_kit/` (result card and the answer layout, KW146) and the shared app components. Use these; never restyle them locally.
- **Lint:** `scripts/design-lint.mjs` ratchets raw colours down to zero; new code must add none.

Rules every builder follows, whichever page they work on:

1. **Only system components and tokens.** No one-off colours, fonts, sizes, shadows or spacing.
2. **Phone first at 375px**, with no sideways scrolling (launch rule 10). Check 1280px too.
3. **WCAG 2.2 AA**: contrast, focus visible, keyboard, screen reader names, target size, reflow, reduced motion.
4. **Evidence labels** come from `features/_kit/result.tsx` and are never re-worded locally (see GLOSSARY.md).
5. **Every instruction shows its source and "last checked" date** in the shared source-and-date stamp.
6. **Printables** use the print styles; check print preview.

If the written spec and tokens are not yet merged when you read this, use the current `app/brand.css` and ask the coordinator; do not invent styles.
