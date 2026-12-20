# App and AI-companion cards (KW-APPCARDS, dark)

Tier 2. Dark behind `APP_CARDS_PREVIEW` (default OFF). Built per pricing/family-plus-round3 (16 Dec). Nothing here is
buyable: no prices, plan names, buy links or checkout on the page or in any card.

## What a card is

One JSON file per app in `content/appcards/cards/<slug>.json`, imported in `lib/appcards/cards.ts`. Fields
(`lib/appcards/schema.ts`):

| Field | Rule |
| --- | --- |
| `slug`, `name`, `kind` | kind is game, social, video, messaging or ai |
| `whatItIs`, `whoUsesIt` | Plain words, only what a source in the repository says. No usage statistics without a claims-register entry |
| `settings[]` | `name`, `where` (the maker's words for the menu), `what`, `sources` (ids on this card), `basis` |
| `settings[].basis` | Only `"source-only"`. The page shows every setting as "check in the app". Nobody at Keepwise checks a setting on a family's device, so there is no "checked" basis |
| `askYourChild[]` | Questions, each ending with "?" |
| `lastChecked` | Date the card's sources were last read |
| `expiresOn` | After `lastChecked`, at most 120 days later |
| `sources[]` | `id`, `title`, `publisher`, https `url`, `accessed` date, `repoRef` (the repository file that records the URL and the same access date) |

The validator rejects: a missing date or source, a source without an access date, a setting with no or an unknown
source, a basis other than source-only, price or buy wording, endorsement or verification wording ("endorsed",
"approved by", "official partner", "certified", "verified" and similar) and launch rule 4 promise words.

### Template

```json
{
  "slug": "app-name",
  "name": "App name",
  "kind": "social",
  "whatItIs": "",
  "whoUsesIt": "",
  "settings": [
    { "name": "", "where": "", "what": "", "sources": ["source-id"], "basis": "source-only" }
  ],
  "askYourChild": ["…?"],
  "lastChecked": "YYYY-MM-DD",
  "expiresOn": "YYYY-MM-DD",
  "sources": [
    { "id": "source-id", "title": "", "publisher": "", "url": "https://…", "accessed": "YYYY-MM-DD", "repoRef": "content/guides/….mdx" }
  ]
}
```

To add a card: write the file, import it in `lib/appcards/cards.ts`, run
`npx vitest run --maxWorkers=1 --minWorkers=1 tests/appcards`. A card may only use facts from a source already
recorded, with its URL and access date, in a repository file (a guide's `sourceLinks` with `consultedOn`, or a
source record). If a setting cannot be traced to such a source, leave it out.

## Trust pipeline

`lib/appcards/trust.ts`, applied every time the page renders:

- **Withdrawn (hidden)**: the day after `expiresOn`; when any of the card's sources has changed and nobody has
  confirmed it; or when the card fails validation. Withdrawn cards are left out of the cards and the coverage
  list, and the page says some cards are hidden while they are rechecked.
- **Due for recheck**: within 21 days of `expiresOn`. Still shown, with the date.
- **Source wording per setting**: "Source read [date]" from the card, or "Source fetched [date] and unchanged" once
  the watcher has fetched it unchanged. Neither is a check of the setting, and the page says so.

## Source watcher

`scripts/appcards-watch.mjs` hashes each source's readable text into `content/appcards/watch-state.json`.
It keeps numbers such as age thresholds and time limits while filtering scripts, tags, common dates and
labelled counters. Add `--dry` to any command to preview it without writing state.

```
node scripts/appcards-watch.mjs --fixtures DIR [--dry]   offline, DIR/manifest.json maps URL to a saved page
node scripts/appcards-watch.mjs --live [--dry]           network. Never run by CI or tests
node scripts/appcards-watch.mjs --confirm URL [--dry]    after a person rechecks the cards that use URL
```

The first fetch sets the baseline. A different hash later withdraws every card that uses the source until
`--confirm`. A person rechecks the card and corrects it, or moves its dates on, before confirming. Failed fetches
are reported and change nothing. Tests run it offline only, against synthetic pages in `tests/appcards/fixtures`.
The state file starts empty: no source has been fetched yet (there was no network where this was built).

## Flag and route

- `APP_CARDS_PREVIEW=1` opens `/library/app-cards` only when `NODE_ENV` is development or test, and never on the R0
  free site or the preview site (`lib/appcards/flag.ts`). Production returns 404 (page `notFound()`, and the route
  is not on the launch list, so middleware also returns 404).
- To see it on a development server, also set `LAUNCH_ALL=1` (as `docs/launch/LOCAL_RUN.md` already does for
  unlaunched pages): the route is not on the launch list, so middleware returns 404 without it even with the flag on.
- When open, the page uses the existing library access guard (`requireLibraryAccess`). There is no separate Family
  Plus entitlement helper in the repository, and Plus is not on sale.
- Not in the sitemap, robots, launch list or member navigation. `noindex, nofollow`.
- Flag registry: `docs/launch/FLAG-REGISTRY.md` is not on `ultimate` yet (PR 248). When it merges, add this row
  (its test will ask for it):

| Flag | Default | What it opens | Owning lane | PRs | Go-live checks | Who approves |
|---|---|---|---|---|---|---|
| `APP_CARDS_PREVIEW` | Off | `/library/app-cards` on local development or test servers only; production, R0 and preview refuse it | KW-APPCARDS | this PR | Ben approves CLM-4401 to CLM-4407; first live watcher run and confirm; each card rechecked against its sources; decide entitlement and launch-list entry | Ben + T2 |

## Claims

Page wording is in `lib/appcards/copy.ts`, registered as CLM-4401 to CLM-4407, all `pending-ben`. Card content
is not separately registered: each card cites the guide that already carries the same advice.

## Cards

Shipped (10, sources read 12 December 2026 as recorded in the named guide, expiring 12 March 2027):
Roblox, Minecraft, Fortnite, YouTube, TikTok, Instagram, Snapchat, Discord, Pinterest, ChatGPT.

Queued (not built: no dated source for their settings in the repository yet, or not yet drafted):

- WhatsApp: the guide's only dated source is the UK terms of service, which does not cover the settings
- BeReal: dated help pages exist in `content/guides/pinterest-and-bereal.mdx`; needs a sourced "who uses it" line
- Character.AI, Replika and other AI companions: only age rules are dated in the repository
- Gemini, Microsoft Copilot, Meta AI, Snapchat My AI as its own card
- Steam, Twitch, Reddit, Xbox, PlayStation, Nintendo Switch
- Google Family Link, Apple Screen Time (parent tools; may belong elsewhere)
- Spotify, Pokémon GO, Among Us, Brawl Stars, Clash Royale, Call of Duty, EA Sports FC, Telegram, Threads, X
