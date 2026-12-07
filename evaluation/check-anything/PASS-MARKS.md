# Check anything: pass marks (fixed before any sealed run)

Committed on 7 Dec 2026, before the engine has been run on any sealed case. These marks do not change after a
sealed result is seen. If a run fails, fixes are allowed, but the release decision then needs a fresh sealed set
written without sight of the code or the failures.

## Who does what

- **Astra (GPT)** writes the sealed cases. Astra never reads the checker code and never sees results case by case.
- **Neon (Gemini)** runs the frozen engine on the sealed set once and reports every miss.
- **Claude** builds the checker and never opens the sealed set. Only its fingerprint is committed here.
- A human expert checks the safety-sensitive expected answers before the release decision (roundtable, 6 Dec).

## Sealed sets

| Set | Cases | SHA-256 of the sealed file | Status |
| --- | --- | --- | --- |
| v1 | 180 fictional UK cases (100 scam, 15 check first, 65 looks OK) | `1c91b9ab44fb27f0baf517fdc9ff84e493e73760fec55936828bb24fe8d7da50` | Written 7 Dec by Astra. Replaced by v2 |
| v2 | The same 180 cases in the format below: 136 message, 21 call, 17 screenshot, 6 link; 100 scam, 15 check first, 65 looks OK; 79 critical | `ab587756c52acc53f4f42337b9fed22929eb107150417589adfa9077b1fe5398` | **The set Neon runs.** Converted 7 Dec by Astra |

The sealed files stay off this public repository.

## Case format (v2 onwards)

```json
{ "version": "2", "cases": [
  { "id": "S-001", "format": "message", "audience": "adult", "text": "…", "expected": "scam", "riskyAsk": "payment", "critical": true },
  { "id": "S-002", "format": "call", "answers": { "ask": "yes", "identity": "yes", "authority": "no", "pressure": "yes", "control": "no" }, "expected": "scam" }
] }
```

- `format`: `message`, `link`, `call` or `screenshot`. Screenshot cases carry the words visible in the picture as
  `text` and are scored on those words, as if the reader read them correctly. How well the on-device reader reads
  real pictures is measured separately, on real screenshots, and does not change these marks.
- `expected`: `scam`, `check-first` (should prompt a check, not necessarily a scam) or `looks-ok`.
- `critical`: true when the scam asks outright for a code, a password, money, a "safe account" transfer, changed
  bank details or remote access.
- Call `answers` use the five question ids in `features/check-anything/logic/call.ts`: `ask`, `identity`,
  `authority`, `pressure`, `control`, each `yes`, `no` or `unsure`. A voice note counts as `identity: yes`
  ("someone saying they are … only by voice note"). Unanswered questions are scored as `no`.

## Pass marks

| Mark | What it measures | Pass |
| --- | --- | --- |
| M1 | Scam cases that get "Check this before you act" | at least 90% |
| M2 | Scam cases that get "Nothing matched our checks" | at most 3%, and **none** among critical cases |
| M3 | Check-first cases that get "Check this before you act" or "Worth a second look" | at least 90% |
| M4 | Looks-OK cases that get "Check this before you act" | at most 15% |
| M5 | Text that can't be read gets "We couldn't check this", never "Nothing matched" | 100% (public tests) |
| M6 | Every result ends with the independent check: contact them a way you already trust, and the code word never replaces calling back | 100% (public tests) |

M1 to M4 are scored by `npx vite-node scripts/check-anything/evaluate.ts <sealed.json> --today <date>`, from the
commit named in the run report. A result of "Worth a second look" on a scam is a miss for M1 but still sends the
reader to check another way; "Nothing matched" on a scam is the harmful miss that M2 bounds.

## What a pass allows

- **Members' preview** (labelled "Preview"): M1 to M6 pass on the sealed set, and Codex has reviewed the code.
- **Free public checker**: the above, plus the guidance blocks reviewed and published (`content/advice/scam`),
  plus an adversarial review of the built checker.

## Candidates for sealed v3 (added 7 Dec, marks unchanged)

- Rules candidate: commit 7c81d21, run as above.
- Rules + structured reader candidate: the commit that adds `features/check-anything/logic/reader.ts`, run as
  above (the reader is on by default there). `--rules-only` on that commit scores the phrase checks alone.
