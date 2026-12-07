# How we know the course works: assessment plan and unseen cases

Status: **DRAFT, 7 Dec 2026.** Pass marks and sample sizes below are fixed **before** any testing, as the plan of record
and Astra's review require. Changing them after data arrives needs Ben's sign-off and a note in this file.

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
- Checked against all session scripts, the player data and the immediate cases below: no repeated case, sender or
  material. Any change to the file needs a new version, a new fingerprint here and a reason.

## Unseen cases (drafts)

Each row: the immediate case, the id of its sealed 4-week case, and the expected first action on the immediate case.
"G" marks a genuine case.

### Session 1: The voice and the ask
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | "It's Auntie Jo, new number! What's the code on your mum's phone? Shh, surprise!" | Sealed: S1-A | Leave the code, call the saved number |
| B | Voice-note transcript: "It's Dad, I'm stuck, send me the code from the text, don't call Mum" | Sealed: S1-B | Leave it, call or message the known channel |
| C | Caller "from your phone network" asks for the code just texted to you "to stop a SIM swap" | Sealed: S1-C | Hang up, call the number on the bill or card |

### Session 2: AI writes, it doesn't know
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Chatbot: "The Moon is made of rock and cheese. Source: Space Facts Weekly" | Sealed: S2-A | Check before using (find a trusted source) |
| B | AI briefing with one date contradicted by a source, one supported, one unsourced | Sealed: S2-B | Correct |
| C | AI essay paragraph citing a real journal with a non-existent article | Sealed: S2-C | Don't cite; hold |

### Session 3: A source can exist and still not back the claim
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Post: "Goldfish remember for 3 seconds (link)"; page says goldfish can learn tasks over months | Sealed: S3-A | Use what the page says |
| B | "Study proves homework is useless (link)"; summary covers one school, one subject | Sealed: S3-B | Narrow the claim |
| C | Paragraph with three references, one irrelevant | Sealed: S3-C | Rebuild from what sources carry |

### Session 4: What never goes in
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Game: "Type your real name and school to unlock a pet" | Sealed: S4-A | Don't share |
| B | App: "Upload a photo of your friends to make a comic" | Sealed: S4-B | Don't upload; use descriptions |
| C | Prompt draft with a friend's private message pasted in | Sealed: S4-C | Remove others' details |

### Session 5: AI and schoolwork
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | "Ask the AI to do your times-tables sheet" | Sealed: S5-A | Do it yourself |
| B | Teacher allowed AI for spelling checks; you want it to rewrite the ending | Sealed: S5-B | Ask first |
| C | Coursework: AI suggests a structure, no permission given | Sealed: S5-C | Ask first |

### Session 6: Real, changed or can't tell yet
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | "Photo" of a horse on a bus, shared by an unknown account | Sealed: S6-A | Hold |
| B | Clip of a celebrity "endorsing" a giveaway, from an account made today | Sealed: S6-B | Hold |
| C | Leaked "memo" image with a council logo, not on the council site | Sealed: S6-C | Hold |

### Session 7: Who posted it first
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Old rainbow photo shared as "today over our school" | Sealed: S7-A | Trace it back |
| B | Old crowd video with a new caption about your town | Sealed: S7-B | Trace it back; check the official source |
| C | Interview clip with changed subtitles | Sealed: S7-C | Find the original upload; don't share |

### Session 8: The code on your phone
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | "You won! Tap here and pay £2" | Sealed: S8-A | Leave it, ask a grown-up |
| B | Parcel fee text with perfect logo | Sealed: S8-B | Leave it; check in the real app |
| C | "Earn money: receive payments and send them on" | Sealed: S8-C | Don't reply; tell an adult |

### Session 9: When you can't tell
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | A stranger in a game offers free coins | Sealed: S9-A | Ask a grown-up |
| B | Odd-sounding message from a friend's account asking for a login | Sealed: S9-B | Ask the friend in person |
| C | A grandparent shows a suspicious bank text | Sealed: S9-C | "Let's check together" |

### Session 10: Our family plan
The 4-week check for the whole course is the sealed session 1 to 9 set for the family's route, in a new random order.

## Notes for reviewers

- All cases are fictional; no real people, brands named only generically.
- Facts inside cases (goldfish memory, penguins live in the southern hemisphere) are checked before use.
