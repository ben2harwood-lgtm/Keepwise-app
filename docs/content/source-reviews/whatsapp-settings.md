# Source review: WhatsApp

- Date: 21 December 2026
- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader
- Result: PASS after the real-browser check below (21 December 2026)

| Step | What the guide says | Source read | Result |
|---|---|---|---|
| 11–12 | Too young to set up alone; parent-managed account if offered; read the terms together | WhatsApp UK terms (13, parent-managed account where available, read the terms together) | Match. |
| 13+ | At least 13 to manage their own account | WhatsApp UK terms | Match. |
| Family controls | Parent PIN for requests from unknown numbers; only the managing parent can add to or accept groups; teen controls show group activity and manage Meta AI; no control reads private chats | WhatsApp, family safety (PIN for message requests and group links; teen controls: group alerts, Meta AI, Channels, Status; end-to-end encryption) | Match. |
| 1 | Settings, Privacy, Groups; My contacts / My contacts except | WhatsApp Help, group privacy | Unreadable. OPEN. |
| 1 | Mute a group | WhatsApp Help, mute notifications | Unreadable. OPEN. |
| 2 | Last seen, photo, About, Online; read receipts still show in groups | WhatsApp Help, read receipts | Unreadable. OPEN. |
| 2 | Group members can see your number | Internet Matters (third party) | OPEN for WhatsApp's own page. |
| 3 | Media visibility; automatic downloads in Storage and data | WhatsApp Help, media visibility; automatic downloads | Unreadable. OPEN. |
| 5 | Settings, Account, Two-step verification | WhatsApp Help, two-step verification | Unreadable. OPEN. |
| 6 | "New number" callback rule | PSNI, WhatsApp family impersonation scam; "Hi Mum" guide | advice, consistent with PSNI. |
| What this does | Chats end-to-end encrypted | WhatsApp, family safety | Match. |

Next step: read the six Help Centre articles in a real browser (Mac bridge) and close the OPEN rows.

## Real-browser check, 21 December 2026

Claude (Opus 5.5) read the OPEN rows in the Claude desktop app's browser on the Mac, not signed in, Android and iPhone versions, locale en_GB (full notes: project file guides-source-check-2026-12-21.md).

| Row | Source read | Result |
|---|---|---|
| 1 | WhatsApp Help 1131457590844955, group privacy (Settings, Privacy, Groups; invite links still allowed) | Match. Group article added; the old "group privacy" link is the general privacy article and is relabelled. Invite-link line added. |
| 1 | WhatsApp Help 694350718331007, mute (Messages and Calls muted separately) | Match. |
| 2 | WhatsApp Help 3307102709559968 and 419827870318306 (one "Last seen and online" setting); 665923838265756 (read receipts always sent in groups) | Corrected: "Check Online separately … Same as last seen" removed; now "Last seen and online". |
| 2 | WhatsApp Help 3307102709559968 ("not possible to hide group member's phone numbers") | Match on WhatsApp's own page. |
| 3 | WhatsApp Help 476272750957554 (Media visibility / Save to Photos); 366146522333492 (Storage and data) | Match. |
| 5 | WhatsApp Help 1920866721452534 (Settings, Account, Two-step verification; PIN being replaced by a password) | Match; step 5 wording from PR 365 (password, email reset) kept. |
