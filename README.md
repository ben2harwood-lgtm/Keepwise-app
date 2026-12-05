# KeepWise

Prevention planning for UK families: a first-phone plan, household tools and guides for parents. This is not monitoring software and not emergency help.

## Run it

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
node scripts/content-lint.mjs
npx tsc --noEmit
npx vitest run --maxWorkers=2 --minWorkers=1
npm run build
```

`KEEPWISE_RELEASE=r0` builds the free-only site (see `docs/release/R0-FREE-SITE.md`).

## How work is organised

- `docs/LANES.md`: who builds what, and the review tiers.
- `docs/standards/`: voice, glossary and content briefs.
- `docs/design/DESIGN-SYSTEM.md` and `app/tokens.css`: the design system.
- `docs/ultimate/`: capability cards, acceptance text and build ledgers.
