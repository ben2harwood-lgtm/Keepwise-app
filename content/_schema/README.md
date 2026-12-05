# Ultimate content

Author one JSON record per file. Use its ID as the filename. Put lessons in
`content/academy/lessons/`, simulations in `content/academy/sims/`, missions in
`content/academy/missions/`, and source records in `content/sources/<track>/`.
Distinct versions or locale and audience variants may use subdirectories.
Use the readers in `contracts/` as the record definitions.

- Use exact ID and version references for claims and prerequisites. A source
  must list the claim ID it supports. Link checks validate the URL and
  references. Factual checking and reviewer decisions belong to the editorial
  process.
- The compiler emits a current published academy record only when all linked
  sources and prerequisites are current. The server lookup also checks dates,
  locale, audience variant, and the declared platform, version and region.
  Use `any` for platform-independent content. An empty version list means the
  applicability row imposes no version constraint.
- Read academy records through `loadPublishedContent` from a dynamic server
  page with its capability release check. The loader enforces library access
  before importing the generated server module. Treat the entire academy
  catalogue as membership content. Keep its payload out of public exports,
  shared caches and client search indexes.
- Workflow records use the shared workflow reader for draft validation. Their
  publication path needs dated review and applicability in the shared contract.
  Repair, scam rules and advice remain authoring inputs until their publication
  readers are connected.

`node scripts/validate-content.mjs` validates authoring records without
writing a catalogue. Next compiles at build and dev-server startup. Restart
the dev server after editing records. The Cloudflare pull request workflow
generates a disposable academy fixture and exercises the existing Worker
bundle measurement.
