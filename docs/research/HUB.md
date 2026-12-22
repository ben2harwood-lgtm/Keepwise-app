# Research hub: design (rev 1, 19 Dec 2026)

Owner: thread "Redesign the research hub" (pages and components). Data, types and checks: thread "Build the research
hub evidence library" (`lib/research/library.ts`, `lib/research/topics.ts`, `content/research/library/`). The older
big-question digests and their rules stay as in `DESIGN.md`.

## Structure

- `/research`: hub home. Themes (from `THEMES`) with their topics, big questions (the digests), an evidence map
  (studies by theme and age) and how to read our marks. The age filter keeps its choice in `?age=`.
- `/research/topics/[topic]`: one topic brief, always in this order: the short answer (the digest's answers when the
  topic has one, else the main findings of the strongest studies), in numbers (key claims with a figure), the
  evidence at a glance (each study by year and type, shaped by certainty), where findings differ, what it means for
  your family, and the studies.
- Study card (`components/research/StudyCard.tsx`): type and tags, what it found, the key number, how sure we can
  be, who it's about, limits and the original. A slot with no data is left out, never padded.

## Rules

- Strength is three bars plus the label's name (`Strength.tsx`), never colour alone. Advice, statistics and law show
  their kind instead.
- Held topics (`HELD_TOPICS`) get no page and are never named on public pages; the safety theme shows the
  safeguarding-review note and the emergency signpost (tested).
- Pages are static. Without JavaScript every study shows and the age buttons stay disabled.
- Semantic tokens only (`Hub.module.css`); serif display uses the system serif stack, no web font.

Mockup: https://claude.ai/artifact/9qRUafnER8mWmStCNr222K

## Topic briefs (21 Dec 2026)

Topics without an older digest get a written brief in `content/research/briefs/<topic>.json` (type `TopicBrief`, `lib/research/briefs.ts`). A brief is the short answer, where findings differ, what it means for your family, what nobody can say yet and what would change the summary. It cites only library claims filed under its topic and holds no figures (figures stay in the study cards).

Every line a brief shows sits in one register entry (`register`, CLM-6400 to CLM-6430). The topic page shows a brief only when that entry is approved for `/research` and holds every line, the same rule as the study cards. `checkBriefs()` (tests/research/briefs.test.ts) enforces claims, certainty-or-kind, no figures, held terms and register lines. Held topics never get a brief.
