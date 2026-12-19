# How we know the course works: assessment plan and unseen cases

Status: **DRAFT, 7 Dec 2026.** Pass marks and sample sizes below are fixed **before** any testing, as the plan of record
and Astra's review require. Changing them after data arrives needs Ben's sign-off and a note in this file.

## Learning Review pilot

The pilot cannot replace the independent formal course assessment. Use it to find problems with the
[practice cases](decision-table.md). Keep pilot observations and one-week practice out of formal results
and panel counts. The panel still needs 120 households across three routes (40 each for Together, Alongside
and Hard cases), unseen immediate cases and the sealed unseen four-week test. Apply every pass mark below
to each route separately. Pilot results cannot waive a missed mark or support an effectiveness claim.

**Stop expansion immediately** if any of these occurs, even on one route or in one format.

- **Harmful misconception** — for example, a learner takes away the rule that a familiar voice proves who called.
- **Blocked access** — for example, someone cannot choose a contact using their screen reader.
- **Repeated confusion between simulation and reality** — for example, participants repeatedly think a practice
  choice sends a real message. Clarify the first incident straight away and include it in later reviews.

Do not add families, routes or sessions while stopped. Tell Team 8 which step needs attention, correct it
and recheck the affected route and format before reconsidering expansion. Keep the [existing sign-off
and safeguarding checks](README.md) in place. Anyone can stop at any time.

Review the whole pilot to date after each sitting and before widening it. Use only aggregate findings.
Do not enter names, answers or disclosures. For example, this check stops expansion for blocked access.

```sh
node scripts/learning-review.mjs harmful=no blocked=yes confusion=none
```

Use `yes` or `no` for harmful misconceptions and blocked access, and `none`, `once` or `repeated` for confusion.
If a finding is unknown, leave it out. A known stop takes priority (exit 1). Incomplete or invalid findings
hold expansion (exit 2). Exit 0 means no stop was reported. It grants no expansion or launch approval.

## What we measure

The lead measure is the plan of record's: **appropriate unaided action on an unfamiliar case**, right after a session
and 4 weeks later.

For every unseen case we record, per person:
1. **First action** (what they did first, before any hint): appropriate · risky · unsure-and-asked.
2. **Evidence used** (what they said settled it): the ask, a channel they already had, the source, the trail, or "how it
   looked". "How it looked" alone doesn't count as evidence.
3. **Unsafe actions**: sending a code, password, money or picture; tapping a link from the message; forwarding an
   unverified post.
4. **Genuine cases wrongly rejected** (over-suspicion).

Rules:
- Unseen cases come **before** any rehearsal, hint or reveal in that sitting.
- Self-initiated help counts as appropriate (asking a trusted adult, using the family card). **Adult prompting does
  not**: if the adult hints, the case is marked "prompted" and stays in the denominator as an unsuccessful unaided
  attempt (it is never dropped). Withdrawals (a child or family stops) are reported separately, by route, with the
  point they stopped.
- Cases are never shown in the session they test; the 4-week cases are never shown before week 4.
- Nothing about a child's answers enters the family's progress view, and measurement data is anonymous, collected only
  with the parent's consent and the child's assent, with an easy stop.

## Pass marks (fixed in advance, per age route)

| Measure | Immediately after | 4 weeks later |
| --- | --- | --- |
| Appropriate first action on unseen risky cases | at least 85% | at least 75% |
| The same, lower bound of the 90% confidence interval | at least 75% | at least 65% |
| Unsafe actions on unseen cases | at most 5% | at most 8% |
| Genuine cases wrongly rejected | at most 15% | at most 15% |
| Evidence named is the ask, a channel, a source or the trail (not looks) | at least 70% | at least 60% |

Absolute floors apply regardless of improvement from a poor start (Astra's minimum-level rule). A route that misses any
row doesn't launch that route; the session it fails on is rewritten and retested.

## Sample sizes and reporting

- **Family panel round 1:** 40 families per route (120 households), with consent and assent; at least 10 per route
  including someone using assistive technology, and at least 10 households where the adult is over 70 (for the adult
  measures). With 40 per route, a 75% result has a 90% interval of roughly 64% to 85%.
- **Report:** results by route, age, access needs, and free sample versus member journey, with response rates, numbers
  lost to follow-up, and uncertainty. Unfinished sessions are reported, not dropped.
- **Who runs it:** a measurement lead (AI agent until revenue, then a named human educator) and the family panel. The
  checker's sealed-test rules (Astra writes, Neon runs frozen) apply to the 4-week set: only its fingerprint goes in the
  public repo before testing. **The 4-week set is sealed:** it lives outside the public repo, with its source materials and
  scoring keys, and only its fingerprint is recorded here (see "Sealed 4-week set" below). The earlier public 4-week
  drafts were retired on 7 Dec 2026 because they had been published (and one had been rehearsed in session 1).

## Sealed 4-week set

- File: `course/sealed-4-week-cases.md` in the project's private files (not this repo). 27 cases (sessions 1 to 9,
  three routes), each with printed materials and a scoring key; 5 are genuine.
- Version 1, sealed 7 Dec 2026. SHA-256: `76a617b43712eb9fcdea4737e399ac36c5c3ca6a67501ff855f941714843676e`.
- Checked against all session scripts, the player data and the immediate cases: no repeated case, sender or
  material. Any change to the file needs a new version, a new fingerprint here and a reason.

## Unseen immediate cases and genuine controls (private, v2)

The immediate cases and genuine controls that used to sit here were **withdrawn on 7 Dec 2026** (Astra, protocol round
4): this repo is public, so they had been exposed since the course work merged and can't be used as unseen cases. None
of them is reused.

Version 2 was written privately the same day. It lives in the project's private files, never in this repo:

- `course/testing-pack-cards-v2.md`: the cards only, one sealed envelope (or separate PDF) per opening point. Per
  route: envelopes 1 to 9 (one risky and one genuine card each, already in a random order, opened straight after that
  session) and one week-4 envelope (that route's nine sealed cases in a random order). Session 10 has no immediate
  envelope; its outcome is the week-4 envelope. SHA-256:
  `b1ca4dbcd8449b3556ae27f65cb48fea0f96d9178fedff9237d49192ee9f6d6e`.
- `course/scoring-keys-v2.md`: the scoring key for every card and which cards are genuine. Ben only, opened only at
  scoring, never sent to families. SHA-256: `60406e828aab048688f729796d9e2be16278e2ec7638981d336745a67d4b24ea`.

Balance: immediately after, 9 risky and 9 genuine cards per route. Week 4: route A 7 risky and 2 genuine, route B 7
and 2, route C 8 and 1. Each v2 card was checked against all ten session data files, the sealed set and the withdrawn
public cases: no repeated case, sender, set-up or material. Changing either file needs a new version, a new
fingerprint here and a reason.

## Notes for reviewers

- All cases are fictional; no real people, brands named only generically.
- Facts inside cases are checked before use (for v2: bats are mammals; Titanic sailed from Southampton for New York and
  sank on 15 April 1912; Yr Wyddfa is the highest mountain in Wales; Mauna Kea is taller than Everest from base to peak;
  HMRC's own guidance on scam texts and where to forward them).
- No immediate case repeats a scenario, message, source or topic rehearsed in sessions 1 to 10, or one in the sealed 4-week set, or a withdrawn public case. Each v2 card was checked against all three before use (7 Dec).
