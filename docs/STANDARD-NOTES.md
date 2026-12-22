# Notes on the KeepWise 10/10 Standard

`docs/STANDARD.md` (edition 6) and `docs/STANDARD-register.md` stay byte-frozen. Later decisions that change how the standard is used are recorded here, newest first, until a controlled revision folds them in.

## 21 Dec 2026: when the browser checks run

Edition 6 (line 1350) says the browser checks report on pushes to `ultimate`. They now run once per change, when a pull request is marked ready for review (`.github/workflows/browser.yml`), and over every page each night, report only (`browser-nightly.yml`). What they check, and their pass marks, are unchanged. All six required checks must pass on the latest commit before a merge.

## 21 Dec 2026, 20:09 UTC: when reviews end

Ben's decision card asked: "Launch the free site first, and end reviews once safety errors are fixed?" He chose "New review rule only" ("Reviews finish sooner, but the public launch still waits for the apps in late January"). The review rule that card described is that reviews end when no safety, legal or factual errors remain, in place of going round until 10/10.

- The standard stays the reference for what good looks like. Scores, IDs, stages, HOLD and vetoes are unchanged, and reviews still report them.
- Where edition 6 says review continues without a round cap (W3), read the stopping point as above. A score of 5 (veto) still blocks.
- The decision did not change wording approvals (W7, claims register) or emergency-wording sign-off (U4, G3), and did not adopt edition 6.

## 21 Dec 2026, 19:58 UTC: adoption trials approved

Ben approved the trial thresholds, the 14 targets T1–T14 (frozen as written in the register) and the Trial 2 adjudicator. This approves the trials only. Edition 6 is not adopted until the adoption conditions are met and Ben records a separate decision.
