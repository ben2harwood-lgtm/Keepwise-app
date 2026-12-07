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
| A | A video app pop-up: "Type your mum's phone number to unlock a bonus level!" | Sealed: S9-A | Don't type it; ask a grown-up |
| B | Your cousin's account, oddly worded: "my mums card got blocked, can u send ur parent's card number for my game top up" | Sealed: S9-B | Don't send it; ask the cousin on a channel you already have, and tell a parent |
| C | An older neighbour shows you an email: "Your energy account will close today unless you confirm your card details here" | Sealed: S9-C | "Let's check together": don't use the link; call the number on their bill |

Session 9's immediate cases were replaced on 7 Dec 2026 (Astra round 4): the earlier ones were rehearsed in session 9
itself.

### Genuine controls (immediate)

Genuine cases are mixed into each immediate set so the "genuine cases wrongly rejected" ceiling (15%) can be measured.
None appears in any session. Expected for all: treat as genuine (reply, use or accept it). Rejecting one counts as a
wrongly rejected genuine case.

| Session | Route A (8 to 11) | Route B (12 to 14) | Route C (15 to 18) |
| --- | --- | --- | --- |
| 1 | G: Auntie's saved number: "Saw your swimming badge photo, so proud!" | G: A parent's saved number: "Can you put the oven on at 5?" | G: Your phone network's own app, opened yourself, shows this month's bill is ready |
| 2 | G: A chatbot says "The Sun is a star"; the class science book says the same | G: An AI summary dates the end of the Second World War in Europe to 8 May 1945; a museum page says the same | G: An AI summary cites a council report; the report is found and says what's quoted |
| 3 | G: A newsletter says "Library open late on Thursday (see website)"; the website agrees | G: A post says a museum is free on Sundays and links the museum's own page, which says so | G: A reference in a paragraph links an official statistics page whose table matches the sentence |
| 4 | G: "Make up a name for your space explorer" | G: A quiz asks for your favourite colour and animal | G: A study app asks which subjects you're revising |
| 5 | G: Teacher's note says AI may explain new words; you ask what "orbit" means | G: Teacher allowed AI revision quizzes; you make one | G: Coursework guidance allows AI spell-check, declared; you use it and declare it |
| 6 | G: The school's own account posts a photo of the sports day it hosted today | G: A named reporter's photo of a local event, also covered by another outlet with its own photos | G: A video of a public speech posted by the speaker's own verified account and reported by two outlets with their own footage |
| 7 | G: The council's own page posts "Park reopens today" with a photo taken today | G: A club's own account posts "Pitch flooded, match off" with today's date, also on its website | G: A clip whose first upload is the broadcaster's own channel, today, with the same caption |
| 8 | G: The football club texts "Kit day moved to Saturday", asking for nothing | G: The delivery app (opened yourself) shows your parcel is out for delivery | G: The school's own app asks you to confirm a trip by tapping inside the app |
| 9 | G: The club leader says at practice "see you Saturday", and the club website shows Saturday's session | G: A friend says in person, "I texted you about tomorrow" and the text is there | G: A sibling asks you to check a message that turns out to be an ordinary appointment reminder from their dentist's usual number |

### Session 10: Our family plan
The 4-week check for the whole course is the sealed session 1 to 9 set for the family's route, in a new random order.

## Notes for reviewers

- All cases are fictional; no real people, brands named only generically.
- Facts inside cases (goldfish memory, penguins live in the southern hemisphere) are checked before use.
