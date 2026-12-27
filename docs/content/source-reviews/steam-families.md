# Source review: steam-families

- Date: 20 December 2026
- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader
- Result: PASS after the real-browser check below (21 December 2026)

Why: Steam's own help pages (help.steampowered.com, including the Steam Families FAQ and the Steam Guard page) returned only navigation and footer text to the web reader. Steps that rely only on Valve's help could not be checked against an official page.

Rechecked 21 December 2026: the Steam Families FAQ still returns only navigation and footer text. Still OPEN. Next step: read it in a real browser (Mac bridge).

| Step | What the guide says | Source read | Result |
|---|---|---|---|
| Intro | Nobody under 13 can have a Steam account | Steam Subscriber Agreement | Match ("You may not become a Subscriber if you are under the age of 13"). |
| 1 | Families for close family in the same household | Steam Families FAQ | Not readable. Open. |
| 1 | Invite as Child; up to six members | Internet Matters; PCWorld | Match on secondary sources. |
| 1 | A child member needs an adult or Steam Support to remove them | Steam Families FAQ | Not readable. Open. |
| 2 | Choose which games each child can play | Internet Matters; PCWorld | Match on secondary sources. |
| 3 | Limit Store, community and chat | PCWorld (Store, chat, community); Internet Matters (Store, community) | Match on secondary sources. |
| 4 | Playtime limits | Internet Matters; PCWorld | Match on secondary sources. |
| 5 | Purchase requests | PCWorld | Match on secondary source. |
| 6 | Steam staff never ask for a password or code | Steam Guard help page | Not readable. Open. |

Next step: read the Steam Families FAQ in a full browser (Ben or the Mac bridge), then close the three open rows.

## Real-browser check, 21 December 2026

Claude (Opus 5.5) read the OPEN rows in the Claude desktop app's browser on the Mac, not signed in (full notes: project file guides-source-check-2026-12-21.md).

| Row | Source read | Result |
|---|---|---|
| 1 | Steam Families FAQ ("intended for a household of up to 6 close family members") | Match. |
| 1 | Steam Families FAQ ("must be removed by an adult in the family or by Steam Support") | Match. |
| 1–5 | Steam Families FAQ: Adult and Child roles, game access, Store/community/chat, playtime limits, purchase requests | Rows that matched only secondary sources now match Valve's own page. |
| 6 | Steam Support, Steam Guard (never give account details to anyone claiming to be Valve or Steam) | Match (advice consistent with the page). |
