# Brief: Email

**Risk tier:** 1, but every send needs Ben's approval of sender, wording and data use (KW149)

**Purpose.** A short message the adult asked for: sign-in code, receipt, reminder to recheck.

**Audience.** The adult who opted in.

## Required structure

1. Subject that says what it is
2. One purpose per email
3. One clear action
4. Why you're getting this and how to stop

**Length.** Under 150 words.

## Required fields

- purpose
- consent record
- unsubscribe

## Must

- Work as plain text
- Use brand.name and lib/pricing.ts values

## Never

- Send on urgent routes
- Include a message, number or child detail
- Use urgency, countdowns or fake discounts

## Exemplar

The first approved email. Until it exists, no batch of this type starts (FIN-QS-2).

## Benchmarks

- GOV.UK Notify message patterns

**Better than the benchmark means:** Shorter and clearer than the bank emails people trust.

## Acceptance checklist

- [ ] Follows VOICE.md and uses GLOSSARY.md terms only
- [ ] Matches the exemplar's structure and components (DESIGN.md)
- [ ] Every instruction sourced and dated
- [ ] Says what it can't tell or do
- [ ] Launch rules and content lint pass
- [ ] Works at 375px and meets WCAG 2.2 AA
- [ ] Rubric (master plan 7A.3): accuracy 5, nothing below 4
