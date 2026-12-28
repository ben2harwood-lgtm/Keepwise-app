## How to answer

A program reads your answer and compares it with the claims below, so give only this, in this order:

JOB <the run> <its code, from the top of this page>
VERDICT: CLEAN, FIX FIRST or INCOMPLETE. CLEAN only when every claim passed.
FINDINGS
Write "none", or one finding for each fault. Each finding opens with one full claim id, a dash and how serious it is, and ends with an ALSO line:
CLM-1235 - blocker - What is wrong, the source that shows it, and the smallest fix.
ALSO: CLM-1237, CLM-1240
RECORD
CLM-1234 PASSED
CLM-1235 FAILED 1, 3
CLM-1236 NOT CHECKED

- ALSO lists every other claim in this job with the same fault. Write "ALSO: none" when there is no other.
- Write every claim id in full, never a range and never shortened. Don't put another number straight after an id.
- RECORD has every claim in this job, once, in the order they stand below. FAILED says which of the claim's words are wrong.
- Every claim that failed needs a finding.
- A claim that opens a finding, stands after ALSO or is named by its number in a finding loses its pass. Leave out small remarks on claims that pass.
