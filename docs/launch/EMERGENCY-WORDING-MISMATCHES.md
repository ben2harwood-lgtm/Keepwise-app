# Emergency wording differences for Ben

PR 227 first recorded differences at `f0985bd`. The offline copy now gives each blackmail condition
its own 999 link before 101 and stopping contact. It includes the same-day distress step and the
Northern Ireland routes. The fraud card now matches the web copy: bank contact first, then the report.
The cyberbullying guide now gives the emergency instruction before Childline and the NSPCC.
Ben and an independent human editor should review the final wording and action order before merge.

The table compares the web signpost at `/emergency` with `mobile/www/emergency.html`, `/first-hour` and the named
guides under `/guides/`. Offline paragraph numbers count only paragraphs mentioning 999, 101 or the NSPCC.
The call-link sequence and the separate deepfake police sentences are comparison targets from the original test.
No entry represents approval or a recommendation to replace one version with the other.

## Known differences

| Location | Reference | Current copy or order |
| --- | --- | --- |
| Offline • Sextortion or blackmail in progress • 1 | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now. |
| Offline • Blackmail order | 999 → 999 → Stop replying. → 101 | 999 → 999 → 999 → Stop replying. → 101 |
| /first-hour | In Scotland, report to Police Scotland on 101. | Scotland: call Police Scotland on 101. |
| hi-mum-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call 999 if the scam is happening right now, even if the scammer isn't there with you.  In Scotland, call 999 if the scam is happening right now.  In Scotland, call 999 if the scam is happening right now.  In Scotland, also call 999 if the scam is happening right now.  If you live in Scotland or it happened there, and it isn't happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. |
| parcel-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call 999 if the scam is happening right now, even if the scammer isn't there with you.  In Scotland, call 999 if the scam is happening right now.  In Scotland, also call 999 if the scam is happening right now.  If you live in Scotland or it happened there, and it isn't happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. |
| cyberbullying • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000, Monday to Friday, 10am to 4pm, for adults who want advice |
| picture-help • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000 (10am to 4pm, Monday to Friday) |
| cyberbullying • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger or someone is threatening violence, call [999](tel:999) now. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. |
| ai-photo-apps • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 too if a crime is happening now or you can't keep your child from harm. |
| ai-companions • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | Call 999 now. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. |
| picture-help • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. If there is no immediate danger, contact the police on 101 now. | If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 too if a crime is happening now. Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm. If someone is threatening, blackmailing or sexually pressuring your child and there is no emergency, call 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call [028 9065 0222](tel:02890650222) instead of 101. |

`tests/free-tools/emergency-wording.test.ts` compares the exact differences with this table. A new, changed or
resolved difference fails the test. For any future wording change, follow the human source check and sign-off
in [LANES.md](../LANES.md#emergency-wording-all-tiers) and remove resolved entries in the same PR.
