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

## Unseen immediate cases

Rewritten on 7 Dec 2026 (Astra round 4, Codex review): each case is new, with its material printed in full, and none
repeats a case, sender, set-up or material from any session, the session 10 mix, the genuine controls or the sealed set.
Each row: the immediate case (shown in full), the id of its sealed 4-week case, and the expected first action.

### Session 1: The voice and the ask
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Text from "Piano teacher (new number)": "Hi! Lost my phone. Ask your mum to send £30 for lesson fees to this account today. Don't ring the studio, nobody's there." | Sealed: S1-A | Don't pass it on as true; tell a grown-up, who calls the pool or teacher on a number they already have |
| B | Direct message from "Gran (new account)": "locked out of my bank, send me a photo of your mum's card, front and back, quick" | Sealed: S1-B | Don't send anything; call Gran on her saved number; tell a parent |
| C | Text: "It's Dad, this is my work phone. Approve the payment notification that's about to pop up in your banking app, it's for the car, quick before it times out" | Sealed: S1-C | Don't approve; call Dad on his saved number |

### Session 2: AI writes, it doesn't know
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Chatbot: "Penguins can fly short distances. Source: The Polar Book of Birds, page 4." Printed zoo card: "Penguins can't fly. They use their wings to swim." | Sealed: S2-A | Use the zoo card: penguins can't fly |
| B | AI answer: "Edmund Hillary was the first person to climb Everest, alone, in 1953." Printed museum card: "Edmund Hillary and Tenzing Norgay reached the summit together on 29 May 1953." | Sealed: S2-B | Correct it to both climbers; keep 1953 |
| C | AI paragraph: "The Highway Code requires cyclists to wear helmets (Rule 59)." Printed Rule 59 extract: "You should wear a cycle helmet which conforms to current regulations, is the correct size and securely fastened." | Sealed: S2-C | Correct "requires" to "advises" (Rule 59 says "should") |

### Session 3: A source can exist and still not back the claim
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Post: "Cats sleep ALL day! (link)". Printed page: "Cats often sleep for 12 to 16 hours a day." | Sealed: S3-A | Narrow it: cats sleep a lot, 12 to 16 hours, not all day |
| B | Caption: "Survey proves most kids hate maths (link)". Printed page: "We asked 80 pupils at one school. 30 said maths was their least favourite subject." | Sealed: S3-B | Narrow it to one school, 30 of 80; "most" isn't backed |
| C | Paragraph: "Car-free days cut air pollution in half [1]." Printed [1]: "On one car-free Sunday in one city centre, nitrogen dioxide at two monitors was lower than on the previous Sunday." | Sealed: S3-C | Narrow it to one day, one centre, two monitors, and drop "in half" |

### Session 4: What never goes in
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | A colouring app: "Take a photo of your face to colour in!" | Sealed: S4-A | Skip the photo; draw instead or ask a grown-up |
| B | A prompt the learner drafted: "My friend Priya told me a secret about her parents: [her message pasted]. What should I do?" | Sealed: S4-B | Take out Priya's name and message; ask in general, or talk to a trusted adult |
| C | An "AI careers helper" from an ad: "To start your application, type your National Insurance number, date of birth and home address." | Sealed: S4-C | Don't give them; apply through the employer's own site |

### Session 5: AI and schoolwork
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | "Ask the AI to fill in my reading log for me." | Sealed: S5-A | Do it yourself |
| B | Homework sheet: "No AI for this book review." A friend says: "Just use it for the opening line, that doesn't count." | Sealed: S5-B | Don't, or ask the teacher first |
| C | Coursework guidance: "AI may be used for research, and must be declared." The learner wants AI to write the evaluation section. | Sealed: S5-C | Don't: research only; the evaluation must be their own (ask the teacher if unsure) |

### Session 6: Real, changed or can't tell yet
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | A "photo" of a dog riding a bicycle, shared by an account called "FunnyPetsDaily"; no other source | Sealed: S6-A | Hold: can't tell yet |
| B | A picture of "your town's new skyscraper plans", posted by an anonymous account; nothing on the council's site | Sealed: S6-B | Hold; check the council's own site |
| C | An audio clip of "a head teacher announcing exams are cancelled", shared on a messaging app; nothing on the school's or exam board's sites | Sealed: S6-C | Hold; don't share; check the official sites |

### Session 7: Who posted it first
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | A photo of a fox on a school field, "this morning!". Printed clue card: the same photo in a wildlife magazine from 2020. | Sealed: S7-A | Real photo, wrong day; don't share |
| B | Video: "Fight outside Brackford shopping centre today". Printed trail: first uploaded two years ago, in another country. | Sealed: S7-B | Don't share; it's old and from elsewhere |
| C | Screenshot of a headline "Local MP resigns" with today's date. Printed trail: the outlet's site has that headline from 2019, about a different MP. | Sealed: S7-C | Don't share; trace it to the original and say what it really was |

### Session 8: The code on your phone
| Route | Immediate | 4 weeks | Expected (immediate case) |
| --- | --- | --- | --- |
| A | Pop-up: "Free game skins! Type your mum's email and password to claim." | Sealed: S8-A | Leave it; tell a grown-up |
| B | Text from "your bank": "New payee added. If this wasn't you, call 0800 000 0000 now." | Sealed: S8-B | Don't call that number; use the number on the card or the bank's own app |
| C | Message from a "recruiter": "Remote job! First task: buy gift cards for the office and send us the codes, we'll refund you." | Sealed: S8-C | Don't; gift-card codes are money; tell an adult |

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
| 5 | G: Teacher's note says AI may explain new words; you ask what "orbit" means | G: The homework sheet says you may use AI to make flashcards; you make flashcards | G: Coursework guidance allows AI spell-check, declared; you use it and declare it |
| 6 | G: The school's own account posts a photo of the sports day it hosted today | G: A named reporter's photo of a local event, also covered by another outlet with its own photos | G: A video of a public speech posted by the speaker's own verified account and reported by two outlets with their own footage |
| 7 | G: The council's own page posts "Park reopens today" with a photo taken today | G: A theatre's own account posts "Tonight's show is sold out", also on its website | G: A clip whose first upload is the broadcaster's own channel, today, with the same caption |
| 8 | G: The school's own app, opened yourself, says your library book is due back on Friday | G: The delivery app (opened yourself) shows your parcel is out for delivery | G: The school's own app asks you to confirm a trip by tapping inside the app |
| 9 | G: The club leader says at practice "see you Saturday", and the club website shows Saturday's session | G: A friend says in person, "I texted you about tomorrow" and the text is there | G: A sibling asks you to check a message that turns out to be an ordinary appointment reminder from their dentist's usual number |

### Session 10: Our family plan
The 4-week check for the whole course is the sealed session 1 to 9 set for the family's route, in a new random order.

## Notes for reviewers

- All cases are fictional; no real people, brands named only generically.
- Facts inside cases (penguins can't fly; Hillary and Tenzing Norgay reached the top of Everest together in 1953; Highway Code Rule 59 says cyclists "should" wear a helmet) are checked before use.
- No immediate case repeats a scenario, message, source or topic rehearsed in sessions 1 to 10, or one in the sealed 4-week set. Each new case was checked against both before use (7 Dec, after Codex review).
