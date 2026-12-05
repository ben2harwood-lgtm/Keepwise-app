# Voice and style guide

## Who we sound like

A calm, expert friend who has already sorted this out for their own family. Practical, warm and specific. Never alarmist, never preachy, never selling fear.

| We are | We are not |
|---|---|
| Calm: "Here's what to do first." | Alarmist: "Act now before it's too late!" |
| Specific: "Open Settings, then Screen Time." | Vague: "Review your device settings." |
| Honest about limits: "This can't tell you who sent it." | Over-confident: "We'll tell you if it's a scam." |
| On the adult's side: "You know your child best." | Judging: "Most parents get this wrong." |
| Plain: "the person who pays for the app" | Jargon: "the billing principal" |

## Plain English

- **Reading age.** Public guides, setup tasks, help routes, printables and emails: aim for a reading age of 9–11 (about UK Year 6). Lessons and courses for adults: up to 12–13. Child-facing practice: the declared age band, never higher. FIN-QS-3 will measure this; until then, check by hand.
- **Short sentences.** Aim for 15–20 words on average; split anything over 25.
- **One idea per paragraph.** Two or three sentences is plenty.
- **Common words.** "use" not "utilise", "help" not "facilitate", "check" not "ascertain", "about" not "approximately".
- **Active voice.** "Turn on Ask to Buy", not "Ask to Buy should be enabled".
- **Front-load.** Put the answer or the action first, the reason after it.

## UK spelling and conventions

- UK spelling throughout: organise, colour, licence (noun) and license (verb), programme (plan) and program (software), centre, behaviour.
- Dates: 5 December 2026. Short form where space is tight: 5 Dec 2026. Never 12/05/2026.
- Times: 9am, 5.30pm, midday, midnight.
- Numbers: one to nine in words, 10 and above in digits. Always digits for ages, steps, money, measurements and versions ("age 8", "iOS 18", "£4.99").
- Money: £4.99, £5 (not £5.00), 50p. Never type a KeepWise price into a page: it comes from `lib/pricing.ts` (launch rule 7).
- Phone numbers: as written by the organisation, for example 999, 159, 0800 1111.
- Our name comes from `brand.name` in `lib/brand.ts`. Never type it into a page.

## How to write a step

- **One action per step, starting with a verb.** "Open Settings." "Tap Screen Time." "Choose Content & Privacy Restrictions."
- Name on-screen labels exactly as the device shows them, in bold or quotation marks, with the device's own capitals and spelling (even when American).
- Say where the person is before what to do: "On your child's iPhone, open Settings."
- If a step can fail, say what they will see and what to do instead.
- End a task with how to check it worked and what "done" looks like.
- A ticked step reads **"Marked complete by you"**. Never imply we checked it.

## Saying "we don't know"

Uncertainty is part of the answer, not a footnote.

- Say what was examined, what that shows, and what it can't show. The shared result card (`features/_kit/`) has a field for each.
- Use: "We can't tell from this alone." "This doesn't show who sent it." "If you're not sure, check another way."
- Never fill a gap with a guess, an invented source or a score.
- Every check ends with an independent next step the adult can take, such as calling a number they already trust.

## Non-shaming language about children and parents

- Describe behaviour and situations, never character: "if your child has shared a photo", not "if your child was careless".
- Assume good intent from the adult reading. They are here because they care.
- No guilt about screen time, parenting choices or past mistakes. "Lots of families change this as children grow" beats "You should have…".
- Never blame a person who was scammed. Scams are designed to work on careful people.
- Don't speak for children's feelings. Offer conversation starters, not scripts that put words in their mouths.

## Inclusive family language

- "Parents and carers", "the adults in your household", "grandparents", "two homes", "the person who looks after your child".
- Don't assume two parents, a mother, one home, one language or one device per person.
- Adults are users too: write adult examples (a relative's payment request, an older parent's phone) as naturally as child examples.
- "Child" for under-13s, "teenager" or "young person" for 13–17. Use the age band when it matters.

## Words we never use

Launch rule 4 and the content lint are binding. In particular, never write:

- "safe", "protected", "verified", "certified", "reviewed for you", "checked by a person", "editor-reviewed" as claims about our product or a family's setup
- any guarantee, "peace of mind guaranteed", "never worry again", "the safest way", "predator-proof", "child-safe by design", "fully compliant", "expert-approved"
- "keeps your children safe", "protects your family", "prevents grooming/harm/abuse", "blocks harmful content"
- "coach" or "coaching"; "we noticed" (surveillance framing)
- scores, streaks, badges, fake discounts, testimonials, countdowns
- an offer of help with an incident (we point to official help only; launch rule 5)
- the under-16 social media ban

Any public claim also needs an entry in the claims register (KW148) before it is published.

## Urgent and sensitive moments

- On urgent routes, lead with the official contact, in one line, before anything else.
- No save, sign-up, marketing or install prompts on urgent routes.
- Use the agreed wording: "{brand.name} offers free, immediate navigation to official help. It does not receive incident reports, monitor emergencies or promise recovery."
- Sensitive topics (risk tier 3) are held until specialist review (G2).

## Quick checklist before you hand in

1. Does the first line answer the question or give the first action?
2. Is every step one action starting with a verb?
3. Is every instruction sourced and dated (launch rule 8)?
4. Have you said what this can't tell them?
5. Are all terms from the glossary?
6. Does `npm run content-lint` pass?
7. Would a tired parent on a phone understand it first time?
