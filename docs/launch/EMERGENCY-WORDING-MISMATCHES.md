# Emergency wording differences for Ben

These differences were present on `origin/ultimate` at `f0985bd`. PR 227 leaves the published copy unchanged.
Ben and an independent human editor should review the action order, thresholds and missing advice first.
The offline blackmail card puts stopping contact before the police instructions. The offline distress card omits
the follow-up paragraph. The cyberbullying guide lists Childline and the NSPCC before the emergency instruction.

The table compares the web signpost at `/emergency` with `mobile/www/emergency.html`, `/first-hour` and the named
guides under `/guides/`. Offline paragraph numbers count only paragraphs mentioning 999, 101 or the NSPCC.
The call-link sequence and the separate deepfake police sentences are comparison targets from the original test.
No entry represents approval or a recommendation to replace one version with the other.

## Known differences

| Location | Reference | Current copy or order |
| --- | --- | --- |
| Offline • Sextortion or blackmail in progress • 1 | If anyone is in immediate danger or someone is threatening violence, call 999 now. If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image. | If anyone is in immediate danger, call 999 now. Otherwise, report it to the police on 101. |
| Offline • A scam, fraud, or money lost • 1 | Report Fraud (formerly Action Fraud) · 0300 123 2040 (England, Wales, NI). In Scotland, report to Police Scotland on 101. | Report Fraud: 0300 123 2040 (England, Wales, Northern Ireland). In Scotland, call Police Scotland on 101. |
| Offline • Your child is distressed, or at risk of self-harm • 2 | If your child is thinking about hurting themselves or ending their life and you can keep them from harm for now, stay with them and seek urgent advice today from their GP, out-of-hours service or mental health team. If you become unsure you can keep them from harm, call 999. | Absent |
| Offline • Worried about a child in general • 1 | NSPCC Helpline: 0808 800 5000 (phone Mon–Fri 10am–4pm). | NSPCC Helpline: 0808 800 5000 (phone Mon to Fri, 10am to 4pm). |
| Offline • Worried about a child in general • 2 | The NSPCC receives email at help@nspcc.org.uk from 11am to 4pm every day. Email sent outside those hours will not be received. If a child may be at risk and help can't wait, contact the police or local children's social services (in Northern Ireland, the Gateway team at your Health and Social Care Trust). | The NSPCC receives email at help@nspcc.org.uk from 11am to 4pm every day. Email sent outside those hours will not be received. If a child may be at risk and help can't wait, contact the police or your local children's services. |
| Offline • Blackmail order | 999 → 101 → Stop all contact. | Stop all contact. → 999 → 101 |
| Offline • Call links | 999 → 999 → 101 → 999 → 101 → 101 → 999 → 999 → 999 → 101 → 0808 800 5000 | 999 → 101 → 999 → 101 → 101 → 999 → 999 → 101 → 0808 800 5000 |
| /first-hour | In Scotland, report to Police Scotland on 101. | Scotland: call Police Scotland on 101. |
| hi-mum-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call Police Scotland on 101. |
| parcel-texts | In Scotland, report to Police Scotland on 101. | In Scotland, call Police Scotland on 101. |
| cyberbullying • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000, for adults who want advice |
| deepfake-of-your-child • Helpline | 0808 800 5000 (phone Mon–Fri 10am–4pm) | 0808 800 5000 (10am to 4pm, Monday to Friday) |
| cyberbullying • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If there are threats of violence, or someone is in danger now, call 999. |
| nudify-apps • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | Call 999 if anyone is in immediate danger. |
| ai-companions • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. | If anyone is in immediate danger, call 999 now. |
| deepfake-of-your-child • Police | If anyone is in immediate danger or someone is threatening violence, call 999 now. If there is no immediate danger, contact the police on 101 now. | If someone is asking for sexual pictures, money or a meeting, making threats, or you suspect grooming or sexual abuse, contact the police promptly: 999 for immediate danger, 101 otherwise. |
| cyberbullying • Order | 999 → Childline → NSPCC | Childline → NSPCC → 999 |

`tests/free-tools/emergency-wording.test.ts` compares the exact differences with this table. A new, changed or
resolved difference fails the test. For any future wording change, follow the human source check and sign-off
in [LANES.md](../LANES.md#emergency-wording-all-tiers) and remove resolved entries in the same PR.
