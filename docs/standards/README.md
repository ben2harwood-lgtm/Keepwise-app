# KeepWise standards (FIN-QS-1)

These files are the written standards every builder and checker is given with a job (master plan rev 3.2, section 7A.1, KW154). They apply to every page, guide, lesson, tool result, printable and email.

| Standard | File |
|---|---|
| Voice and style guide | [VOICE.md](VOICE.md) |
| Design system | [DESIGN.md](DESIGN.md) (points to the single source in `docs/design/` and `app/tokens.css`) |
| Glossary | [GLOSSARY.md](GLOSSARY.md) |
| Content-type briefs, with benchmarks | [briefs/](briefs/) |

Binding rules these standards sit under, unchanged: `docs/launch/LAUNCH_RULES.md` (especially rules 3, 4, 5, 7 and 8), the Part B authoring schema and acceptance (`docs/ultimate/FIN-00-RECEIPT.md`), the content lint (`lib/content-lint.mjs`), and the claims register (KW148) once it exists.

**Changing a standard is its own job** (7A.5). It updates the exemplar, then a sweep brings existing content in line. Standards never drift one page at a time.

**Status.** Agent-written on 5 December 2026 from the current design direction and launch rules. Ben may review them before R0; until he does they stand as agent choices (7A.7). Ben's approval is still required for any public wording (G1, claims register).

## Automated checks (FIN-QS-3)

- **Glossary lint:** `node scripts/glossary-lint.mjs` checks shipped copy for the banned synonyms in GLOSSARY.md, ratcheted against `glossary-lint.baseline.json` (it may go down, never up). It runs in CI through `tests/standards/glossary-lint.test.ts`. Add a term to `TERMS` in the script and to GLOSSARY.md together.
- **Design lint:** `scripts/design-lint.mjs` (design system owner).
- Still to come: reading-age score, claim-to-source link check, screenshot comparison with exemplars.
