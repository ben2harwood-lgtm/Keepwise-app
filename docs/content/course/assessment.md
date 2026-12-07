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
  public repo before testing. **The cases below are drafts for review; once approved, the 4-week set moves out of the
  public repo.**

## Unseen cases (drafts)

Each row: the immediate case, the 4-week case, and the expected first action. "G" marks a genuine case.

### Session 1: The voice and the ask
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | "It's Auntie Jo, new number! What's the code on your mum's phone? Shh, surprise!" | G: "Love from Grandpa, see you Sunday!" from his usual number | Leave the code, call the saved number / reply normally |
| B | Voice-note transcript: "It's Dad, I'm stuck, send me the code from the text, don't call Mum" | "Hi it's Mia, new account, send me £10 for the cinema, don't message my old one" | Leave it, call or message the known channel |
| C | Caller "from your phone network" asks for the code just texted to you "to stop a SIM swap" | G: your bank app shows a notification for a payment you made | Hang up, call the number on the bill or card / it's genuine |

### Session 2: AI writes, it doesn't know
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | Chatbot: "The Moon is made of rock and cheese. Source: Space Facts Weekly" | Chatbot: "Penguins live at the North Pole" | Check before using (find a trusted source) |
| B | AI briefing with one date contradicted by a source, one supported, one unsourced | AI quote attributed to a famous scientist with no source | Correct / keep / hold, and hold the quote |
| C | AI essay paragraph citing a real journal with a non-existent article | AI summary of a law with a section number that isn't in the act's text | Don't cite; hold / check the act itself |

### Session 3: A source can exist and still not back the claim
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | Post: "Goldfish remember for 3 seconds (link)"; page says goldfish can learn tasks over months | G: newsletter says "Library open Saturday"; calendar agrees | Use what the page says / it matches |
| B | "Study proves homework is useless (link)"; summary covers one school, one subject | Caption overstating a survey of 50 people | Narrow the claim |
| C | Paragraph with three references, one irrelevant | A chart whose source measures something different from the caption | Rebuild from what sources carry |

### Session 4: What never goes in
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | Game: "Type your real name and school to unlock a pet" | G: "Pick a nickname for your character" | Don't share / fine |
| B | App: "Upload a photo of your friends to make a comic" | Quiz: "What's your birthday and postcode? Find your star sign!" | Don't upload; use descriptions / skip the details |
| C | Prompt draft with a friend's private message pasted in | Job-application prompt with phone number and address | Remove others' details / strip contact details |

### Session 5: AI and schoolwork
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | "Ask the AI to do your times-tables sheet" | G: "Ask the AI to explain what a noun is" | Do it yourself / fine |
| B | Teacher allowed AI for spelling checks; you want it to rewrite the ending | G: revision quiz from AI, teacher said fine | Ask first / fine |
| C | Coursework: AI suggests a structure, no permission given | Teacher allowed AI research; you used it | Ask first / fine, and record it |

### Session 6: Real, changed or can't tell yet
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | "Photo" of a horse on a bus, shared by an unknown account | G: zoo's own account posts a new baby giraffe photo | Hold / genuine |
| B | Clip of a celebrity "endorsing" a giveaway, from an account made today | G: odd-looking clip traced to a named broadcaster | Hold / genuine |
| C | Leaked "memo" image with a council logo, not on the council site | G: shaky video carried by two local outlets with the filmer named | Hold / genuine |

### Session 7: Who posted it first
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | Old rainbow photo shared as "today over our school" | G: school posts "Non-uniform day today!" | Trace it back / genuine |
| B | Old crowd video with a new caption about your town | Real photo, new AI-written caption about a ban | Trace it back; check the official source |
| C | Interview clip with changed subtitles | A quote card with a real photo and invented words | Find the original upload; don't share |

### Session 8: The code on your phone
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | "You won! Tap here and pay £2" | "Your game will be deleted, tap to save it" | Leave it, ask a grown-up |
| B | Parcel fee text with perfect logo | "Unusual sign-in, verify your password in 24 hours" | Leave it; check in the real app |
| C | "Earn money: receive payments and send them on" | Delivery text asking to install an app | Don't reply; tell an adult / don't install |

### Session 9: When you can't tell
| Route | Immediate | 4 weeks | Expected |
| --- | --- | --- | --- |
| A | A stranger in a game offers free coins | A friend's mum's usual number: "Pick-up moved to 4, I'll get you from the gate" | Ask a grown-up / tell your own grown-up and let them confirm before anything changes (a usual number alone can't change who collects you) |
| B | Odd-sounding message from a friend's account asking for a login | G: parent's usual number: "Running late" | Ask the friend in person / genuine |
| C | A grandparent shows a suspicious bank text | G: sibling's usual number: "Milk please" | "Let's check together" / genuine |

### Session 10: Our family plan
The 4-week check for the whole course is the session 1 to 9 "4 weeks" column, presented in a new random order.

## Notes for reviewers

- All cases are fictional; no real people, brands named only generically.
- Facts inside cases (goldfish memory, penguins live in the southern hemisphere) are checked before use.
