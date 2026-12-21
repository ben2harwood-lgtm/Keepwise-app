# Emergency wording differences for Ben

PR 227 first recorded differences at `f0985bd`. The offline copy now gives each blackmail condition
its own 999 link before 101 and stopping contact. It includes the same-day distress step and the
Northern Ireland routes. The fraud card spells out Northern Ireland and keeps bank contact first.
The cyberbullying guide now opens with the 999 instruction (PR 366, waiting for Ben's editor sign-off) and gives 101 for a crime with no emergency. Round 5 of PR 366 adds a call link for 999, the threat-to-share step before the image steps, and the NSPCC helpline hours.
Ben and an independent human editor should review the final wording and action order before merge.

The table compares the web signpost at `/emergency` with `mobile/www/emergency.html`, `/first-hour` and the named
guides under `/guides/`. Offline paragraph numbers count only paragraphs mentioning 999, 101 or the NSPCC.
The call-link sequence and the separate deepfake police sentences are comparison targets from the original test.
No entry represents approval or a recommendation to replace one version with the other.

## Known differences

| Location | Reference | Current copy or order |
| --- | --- | --- |
| Offline • Sextortion or blackmail in progress • 1 | If anyone is in immediate danger or someone is threatening violence, call 999 now. If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image. | If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now. If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image. |
| Offline • A scam, fraud, or money lost • 1 | Report Fraud (formerly Action Fraud) · 0300 123 2040 (England, Wales, NI). In Scotland, report to Police Scotland on 101. | Report Fraud (formerly Action Fraud) · 0300 123 2040 (England, Wales, Northern Ireland). In Scotland, report to Police Scotland on 101. |
| Offline • Blackmail order | 999 → 101 → Stop all contact. | 999 → 999 → 101 → Stop all contact. |
| /first-hour | In Scotland, report to Police Scotland on 101. | Scotland: call Police Scotland on 101. |
| hi-mum-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call Police Scotland on 101. |
| parcel-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call Police Scotland on 101. |
| cyberbullying • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000, Monday to Friday, 10am to 4pm, for adults who want advice |
| deepfake-of-your-child • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000 (10am to 4pm, Monday to Friday) |
| cyberbullying • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger or a crime is happening now, call [999](tel:999). |
| nudify-apps • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | Call 999 if anyone is in immediate danger. |
| ai-companions • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger, call 999 now. |
| deepfake-of-your-child • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. If there is no immediate danger, contact the police on 101 now. | If someone is asking for sexual pictures, money or a meeting, making threats, or you suspect grooming or sexual abuse, contact the police promptly: 999 for immediate danger, 101 otherwise. |

`tests/free-tools/emergency-wording.test.ts` compares the exact differences with this table. A new, changed or
resolved difference fails the test. For any future wording change, follow the human source check and sign-off
in [LANES.md](../LANES.md#emergency-wording-all-tiers) and remove resolved entries in the same PR.
