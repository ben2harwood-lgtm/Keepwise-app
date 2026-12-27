# Source review: smart-speakers

- Date: 20 December 2026
- Reviewer: AI model (Claude Opus 5.5), reading official help pages through a web reader
- Result: PASS after corrections

| Step | What the guide says | Source read | Result |
|---|---|---|---|
| 1 | Alexa app: More → Settings → Account Management → Voice Purchasing → Purchase Controls → No one | Amazon UK, Turn Alexa Voice Purchasing On or Off (GPUCQ6PMPMENG8FA) | Match. Removed an unsupported "Account Settings" fallback for this path. |
| 1 | Voice code: More → Settings → Account Settings → Voice Purchasing → Purchase Confirmation → Manage, Voice code on, 4-digit code | Amazon UK, Require a Voice Code (GAA2RYUEDNT5ZSNK) | Corrected to the page's path; match. |
| 1 | Anyone nearby may hear the code; pick one your child doesn't know | (advice) | Advice |
| 2 | Amazon Kids on Alexa covers explicit lyrics, time limits, calling and messaging, Parent Dashboard | Amazon UK, Amazon Kids on Alexa (GLY85BGU2GM9BFZE) | Match (help index lists each). |
| 2 | Daily limit: Parent Dashboard → child profile → Set Up Time Limits → Daily Time Limits | Amazon UK, Amazon Kids Daily Time Limits on Alexa (G8DJRMJ37RGRL3QB) | Corrected. The old path "Settings, General, Daily Screen Time" was not on the page. |
| 3 | Google Home: Home settings → Parental controls & Digital wellbeing → Set up; music, podcast, video, news filters; everyone or guests and supervised children | Google Nest Help 16686287 | Match ("Family Link account" = supervised Google Account). |
| 3 | Downtime set by a home admin; most requests ignored; music already playing continues; asking the time still works | Google Nest Help 16686287 | Match. |
| 3 | AI answers use filters that aren't perfect | Google Nest Help 16686287 ("aren't perfect and mistakes can happen") | Match. |
| 4 | Alexa voice history: More → Alexa Privacy → Review Voice History (or Review Alexa History) | Amazon UK GVLEU55A9NDZRWBU ("Review Voice History"); GHXNJNLTRWCTBBGW ("Review Alexa History") | Corrected from "Settings → Alexa Privacy". Amazon's own pages use both names, so both are given. |
| 4 | Google: My Activity; saved audio is a separate setting | Google Assistant Help 11091714; Google Account Help 6030020 ("Include voice and audio activity", off unless turned on) | Match. Added the second link, which the claim needed. |
| 4 | Nest Audio microphone switch is on the back | Google Nest Help 7212130 | Match. |
| 4 | Don't tell the speaker your name, address, school or passwords | (advice) | Advice |
| 5 | It's an AI, not a person; check important answers | Google Nest Help 16686287 (remind children Gemini is an AI, not a person) | Match. |

## Round 6 additions (same day)

| Step | What the guide says | Source read | Result |
|---|---|---|---|
| Intro | Voice orders off first; filters can miss things; test each device | Google Nest Help 16686287 ("aren't perfect") | Rewritten after Astra round 6 (B3). |
| 3 | Child must be a home member; filters follow Voice Match; per-device or all devices | Google Nest Help 16686287 | Added. |
| 3 | YouTube Music videos can still play when videos are blocked | Google Nest Help 16686287 | Added. |
| If it happened | Clicked a link or installed something: contact your mobile provider; avoid banking apps on that device until sure | Ofcom, what to do about a scam call, text or message | Added. |
