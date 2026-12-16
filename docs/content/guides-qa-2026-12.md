# Guide source and date checks, 12 December 2026

See [the source repairs](#4-source-repairs-12-december-2026) for the decisions and final links. Sections 1–3 are the original audit.

At the initial check, all 37 guides matched their last edit in Git. None was overdue. Of 94 distinct source URLs, 81 opened and 13 needed a direct check. No link was confirmed dead.

## 1. Source links

**Review first.** GOV.UK removed the coursework briefing (2), Discord marks its announcement as obsolete (25) and Apple now sends parents to instructions for their own Mac settings (51). Check the weekly Fortnite limit (34), Pinterest search visibility (64) and WhatsApp parent controls (90) before relying on those details.

I checked all 110 `sourceLinks` entries at `55d9273`, opening repeated URLs once and listing every guide that uses them. Local `curl` could not resolve any of the 94 addresses in the sandbox (exit 6, no HTTP response). I retried every address through web access, which can return cached pages. The results below describe the pages I could read, not a live HTTP status log or a verification of every sentence.

- **Opened** means the cited page appeared without a reported redirect (67 URLs).
- **Redirect** links to the destination (14 URLs). The source column always links to the original address.
- **Unverified** means web access could not open the exact address on retry (13 URLs). An alternative address or indexed text helped check the subject. Neither proves the original works. No publisher 4xx, 5xx or DNS failure was established.

I left the guides unchanged. The changed destinations need editorial review, and there was no confirmed dead link with a verified replacement for the same document.

| No. | Source as cited | Guide | Result |
| ---: | --- | --- | --- |
| 1 | [JCQ: AI use in assessments](https://jcq.org.uk/exams-office/malpractice/artificial-intelligence) | `ai-and-schoolwork` | [Redirect](https://www.jcq.org.uk/knowledge-hub/ai-use-in-assessments-your-role-in-protecting-the-integrity-of-qualifications/). The JCQ guidance moved to its knowledge hub. |
| 2 | [GOV.UK: AI in coursework, resources for schools](https://www.gov.uk/government/publications/ai-in-coursework-resources-for-schools/senior-leadership-team-briefing-pack-ai-and-coursework-integrity-accessible) | `ai-and-schoolwork` | [Redirect](https://www.gov.uk/government/publications/ai-in-coursework-resources-for-schools). **Changed.** The link now opens a collection. The 18 November update confirms removal of the senior leadership briefing pack. JCQ still covers assessment rules. |
| 3 | [OpenAI: introducing parental controls](https://openai.com/index/introducing-parental-controls/) | `ai-chatbots` | Opened |
| 4 | [OpenAI Help: parental controls in ChatGPT](https://help.openai.com/en/articles/12315553) | `ai-chatbots` | [Redirect](https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt). Opens the full address of the same article as 10. |
| 5 | [Gemini Apps Help: guide your child's Gemini Apps experience](https://support.google.com/gemini/answer/16109150?hl=en-GB) | `ai-chatbots`, `first-android` | Opened. Google explicitly lists the UK exception for supervised accounts. |
| 6 | [GOV.UK: growing up in the online world, progress statement (chatbot plans)](https://www.gov.uk/government/consultations/growing-up-in-the-online-world-a-national-consultation/outcome/growing-up-in-the-online-world-progress-statement) | `ai-companions` | Opened. Chapter 5 describes proposals for chatbot restrictions. |
| 7 | [Replika: age rule (18 and over)](https://help.replika.com/hc/en-us/articles/360046490691-How-do-I-update-my-birthday-or-age) | `ai-companions` | Opened. The age rule appears in the birthday help article. |
| 8 | [Character.AI: changes to the under-18 experience](https://blog.character.ai/an-update-on-changes-to-our-under-18-experience/) | `ai-companions` | Opened. The announcement covers the removal of open-ended chat for under-18s. |
| 9 | [Meta: teen AI safety update](https://about.fb.com/news/2025/10/teen-ai-safety-approach/) | `ai-companions` | Opened. The January update covers the pause in teen access to characters. |
| 10 | [OpenAI Help: parental controls in ChatGPT](https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt) | `ai-companions` | Opened |
| 11 | [NHS: where to get urgent help for mental health](https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/) | `ai-companions` | Opened |
| 12 | [CEOP: should I make a report? (parents)](https://www.ceop.police.uk/Safety-Centre/Should-I-make-a-report-to-CEOP-YP/Should-I-make-a-report-to-CEOP-parent/) | `ai-companions`, `deepfake-of-your-child` | Opened. The parent page distinguishes grooming and sexual abuse from bullying. |
| 13 | [UK Safer Internet Centre: parental controls offered by your home internet provider](https://saferinternet.org.uk/guide-and-resource/parental-controls-offered-by-your-home-internet-provider) | `broadband-router` | Opened |
| 14 | [BT: parental controls help](https://www.bt.com/help/parentalcontrols) | `broadband-router` | [Redirect](https://www.bt.com/help/broadband/manage-service/how-to-keep-your-family-safe-online-with-bt-parental-controls-an). BT now uses a longer help address. |
| 15 | [Google: manage your child's account on Chromebook](https://support.google.com/chromebook/answer/7680868?hl=en) | `chromebook` | Opened |
| 16 | [Google: add and manage supervision on a current Google Account](https://support.google.com/families/answer/9055704?hl=en) | `chromebook` | Opened |
| 17 | [NSPCC: dealing with bullying](https://www.nspcc.org.uk/keeping-children-safe/support-for-parents/dealing-with-bullying/) | `cyberbullying` | [Redirect](https://www.nspcc.org.uk/advice-for-families/dealing-with-bullying/). Now under advice for families. |
| 18 | [Childline: online bullying](https://www.childline.org.uk/info-advice/bullying-abuse-safety/types-bullying/online-bullying/) | `cyberbullying` | [Redirect](https://www.childline.org.uk/info-advice/bullying-abuse-safety/types-bullying/bullying-cyberbullying/). Now part of a combined bullying and cyberbullying page. |
| 19 | [Police.uk: sextortion, reporting it to us](https://www.police.uk/advice/advice-and-information/online-safety/online-safety/sextortion/sextortion-reporting-it-to-us/) | `deepfake-of-your-child`, `nudify-apps` | Opened. The evidence guidance addresses screenshots where age is uncertain. |
| 20 | [Childline: Report Remove](https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/) | `deepfake-of-your-child` | Opened. The FAQ includes AI fakes and explains limits on removal. |
| 21 | [Internet Watch Foundation: report to the IWF (public form)](https://www.iwf.org.uk/en/uk-report/) | `deepfake-of-your-child` | Opened |
| 22 | [NSPCC: what to do if a child reveals abuse](https://www.nspcc.org.uk/keeping-children-safe/reporting-abuse/what-to-do-child-reveals-abuse/) | `deepfake-of-your-child` | Opened |
| 23 | [NSPCC Helpline](https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline) | `deepfake-of-your-child` | Unverified. The [same page with a trailing slash](https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline/) opened. |
| 24 | [Discord: what's new in Family Center](https://discord.com/safety/family-center-is-getting-an-update) | `discord-family-center` | Opened. The update lists the weekly activity parents can see. |
| 25 | [Discord: teen-by-default settings](https://discord.com/press-releases/discord-launches-teen-by-default-settings-globally) | `discord-family-center` | Opened. **Superseded.** Discord marks this release out of date. Its [new explanation](https://discord.com/blog/safer-for-teens-same-discord-for-adults) still describes message requests, image filters and restricted channels. It distinguishes UK age checks. |
| 26 | [Discord: adapting Discord for the UK Online Safety Act](https://discord.com/safety/adapting-discord-for-the-uk-online-safety-act) | `discord-family-center` | Opened |
| 27 | [GOV.UK, 8 December 2026: social media age rises to 16 from 26 May 2027](https://www.gov.uk/government/news/childhood-first-government-raises-social-media-age-to-16-from-may-2027) | `discord-family-center`, `growing-up-online`, `instagram-teen-accounts`, `pinterest-and-bereal`, `reddit-for-teens`, `snapchat-family-center`, `tiktok-family-pairing`, `twitch-settings`, `youtube-settings` | Opened. The announcement names the expected services, the proposed date and Ofcom’s deadline. It is not a final list. |
| 28 | [Google: Get started with Family Link](https://support.google.com/families/answer/7101025) | `first-android` | Opened |
| 29 | [Google: Add and manage supervision on a current Google Account](https://support.google.com/families/answer/9055704) | `first-android` | Opened |
| 30 | [Google: How Google Accounts work when children turn 13](https://support.google.com/families/answer/7106787) | `first-android` | Opened. Google confirms that stopping supervision before 18 needs parental agreement. |
| 31 | [Apple: Create an Apple Account for your child](https://support.apple.com/102617) | `first-iphone` | Unverified. The [UK result for Apple article 102617](https://support.apple.com/en-gb/102617) covers child accounts. |
| 32 | [Apple: Use Screen Time on your iPhone or iPad](https://support.apple.com/en-gb/108806) | `first-iphone`, `tablets` | Unverified. Apple indexes this UK address for managing a child’s iPhone or iPad. |
| 33 | [Apple Newsroom, June 2025: tools for parents of children and teens](https://www.apple.com/uk/newsroom/2025/06/apple-expands-tools-to-help-parents-protect-kids-and-teens-online/) | `first-iphone` | Opened |
| 34 | [Epic Games: parental controls](https://safety.epicgames.com/parental-controls) | `fortnite-settings` | Opened. **Claim to check.** Under Time Limit Controls, Epic describes daily limits and time windows. Weekly reporting is documented, but a weekly cap is not. |
| 35 | [Epic Games: cabined accounts](https://safety.epicgames.com/cabined-accounts) | `fortnite-settings` | Opened |
| 36 | [PlayStation: how to manage your family on the PlayStation Family app](https://www.playstation.com/en-gb/support/account/ps-family-app/) | `game-consoles` | Opened |
| 37 | [Nintendo: parental controls for Nintendo Switch 2 and Nintendo Switch](https://www.nintendo.com/en-gb/Support/Parental-Controls/Parental-Controls-for-Nintendo-Switch-2-and-Nintendo-Switch-Overview-FAQ-1494768.html) | `game-consoles` | Opened |
| 38 | [Xbox: family hub](https://www.xbox.com/family-hub) | `game-consoles` | [Redirect](https://www.xbox.com/en-US/family-hub). The US version of the family hub opened. |
| 39 | [GOV.UK: what's changing for children on social media from 25 July 2025](https://www.gov.uk/government/news/whats-changing-for-children-on-social-media-from-25-july-2025) | `growing-up-online` | Opened |
| 40 | [Ofcom: new rules for a safer generation of children online](https://www.ofcom.org.uk/online-safety/protecting-children/new-rules-for-a-safer-generation-of-children-online) | `growing-up-online` | Opened |
| 41 | [NCSC, April 2026: leave passwords in the past, passkeys are the future](https://www.ncsc.gov.uk/news/ncsc-leave-passwords-in-the-past-passkeys-are-the-future) | `growing-up-online`, `hacked-account-or-lost-phone` | Opened. The 23 April announcement supports the passkeys advice. |
| 42 | [NCSC: recovering a hacked account](https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account) | `hacked-account-or-lost-phone` | Opened |
| 43 | [Apple: how to find your lost iPhone or iPad](https://support.apple.com/en-gb/101593) | `hacked-account-or-lost-phone` | Opened |
| 44 | [Android Help: find, secure or erase a lost Android device](https://support.google.com/android/answer/6160491) | `hacked-account-or-lost-phone` | Opened |
| 45 | [PSNI: WhatsApp family impersonation scam](https://www.psni.police.uk/safety-and-support/keeping-safe/scams-and-fraud/whatsapp-family-impersonation-scam) | `hi-mum-texts`, `whatsapp-settings` | Opened |
| 46 | [Report Fraud (England, Wales and Northern Ireland)](https://www.reportfraud.police.uk/news/report-fraud-service-goes-live/) | `hi-mum-texts`, `parcel-texts` | Unverified. The exact launch notice is indexed. The [reporting page](https://www.reportfraud.police.uk/reporting-a-fraud/) also opened. |
| 47 | [Stop Scams UK: call 159](https://www.stopscamsuk.org.uk/159) | `hi-mum-texts` | Unverified. The [address without www](https://stopscamsuk.org.uk/159) led to the publisher’s [159 service page](https://stopscamsuk.org.uk/our-programmes/159-phone-number/). |
| 48 | [Meta: Instagram expands Teen Accounts inspired by 13+ content ratings](https://about.fb.com/news/2026/04/instagram-expands-teen-accounts-inspired-by-13-content-ratings/) | `instagram-teen-accounts` | Opened |
| 49 | [TechCrunch: Instagram tightens restrictions on teen accounts](https://techcrunch.com/2024/09/17/instagram-tightens-restrictions-on-teen-accounts-putting-parents-in-control) | `instagram-teen-accounts` | Unverified. The [same article with a trailing slash](https://techcrunch.com/2024/09/17/instagram-tightens-restrictions-on-teen-accounts-putting-parents-in-control/) opened. |
| 50 | [Meta Family Center: Instagram](https://familycenter.meta.com/uk/our-products/instagram/) | `instagram-teen-accounts` | Opened |
| 51 | [Apple: use Screen Time on Mac to manage your child's device](https://support.apple.com/en-gb/108784) | `mac-screen-time` | [Redirect](https://support.apple.com/en-euro/guide/mac-help/mchle4e2edfe/mac). **Changed.** Apple now describes setting up Screen Time for yourself. It points parents elsewhere. The [older child guide](https://support.apple.com/en-gb/guide/mac-help/mchlc5595037/26/mac/26) is specific to macOS 26. |
| 52 | [Apple: what's new with parental controls in Screen Time and Family Sharing](https://support.apple.com/guide/child-safety/k6zl0kw9zbgr/web) | `mac-screen-time` | Unverified. Apple indexes [the same article ID](https://support.apple.com/guide/child-safety/whats-new-with-parental-controls-k6zl0kw9zbgr/web) with the browsing defaults and Communication Safety changes. |
| 53 | [Minecraft: parental controls](https://www.minecraft.net/en-us/article/parental-controls) | `minecraft-settings` | Opened |
| 54 | [Microsoft: get the Microsoft Family Safety app](https://support.microsoft.com/en-us/family-safety/get-the-microsoft-family-safety-app) | `minecraft-settings` | Opened |
| 55 | [CPS: indecent and prohibited images of children](https://www.cps.gov.uk/prosecution-guidance/indecent-and-prohibited-images-children) | `nudify-apps` | Opened. The guidance covers computer-generated pseudo-photographs. |
| 56 | [Data (Use and Access) Act 2025, section 138 (creating or requesting intimate image fakes, England and Wales)](https://www.legislation.gov.uk/ukpga/2025/18/section/138) | `nudify-apps` | Opened. Section 138 concerns purported intimate images of adults. |
| 57 | [Internet Watch Foundation: under-18s reporting faked or manipulated imagery](https://www.iwf.org.uk/news-media/news/hundreds-of-british-under-18s-reporting-nude-or-sexual-imagery-of-themselves-say-its-faked-or-manipulated/) | `nudify-apps` | Opened. The article covers reports of manipulated images. |
| 58 | [UKCIS: sharing nudes and semi-nudes, responding to an incident](https://www.gov.uk/government/publications/sharing-nudes-and-semi-nudes-advice-for-education-settings-working-with-children-and-young-people/sharing-nudes-and-semi-nudes-how-to-respond-to-an-incident-overview) | `nudify-apps` | Opened. The overview addresses responses by education staff. |
| 59 | [Microsoft Support: Microsoft Copilot age limits and parental controls](https://support.microsoft.com/en-US/microsoft-copilot/microsoft-copilot-age-limits-and-parental-controls) | `other-ai-apps` | [Redirect](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people). The renamed article covers age limits, teen data use and controls. |
| 60 | [Anthropic: consumer terms of service](https://anthropic.com/legal/terms) | `other-ai-apps` | [Redirect](https://www.anthropic.com/legal/consumer-terms). The consumer terms include the minimum age. |
| 61 | [TechCrunch, January 2026: Meta pauses teen access to AI characters](https://techcrunch.com/2026/01/23/meta-pauses-teen-access-to-ai-characters-ahead-of-new-version/) | `other-ai-apps` | Opened. The story describes the January pause. |
| 62 | [Royal Mail: scam advice](https://royalmail.com/help/scam-protection) | `parcel-texts` | Unverified. The [same help page with www](https://www.royalmail.com/help/scam-protection) opened. |
| 63 | [NCSC: Scam 'missed parcel' text messages](https://www.ncsc.gov.uk/guidance/scam-missed-parcel-sms-messages) | `parcel-texts` | Opened. The advice includes forwarding texts to 7726. |
| 64 | [Pinterest Help: teen safety options](https://help.pinterest.com/en/article/teen-safety-options) | `pinterest-and-bereal` | Opened. **Claim to check.** Search visibility depends on privacy settings. Pinterest allows some older teens to make profiles public depending on location. The guide treats invisibility under 18 as unconditional. |
| 65 | [Young Scot: how to stay safe on BeReal](https://young.scot/get-informed/how-to-stay-safe-on-bereal) | `pinterest-and-bereal` | Unverified. The [same page with a trailing slash](https://young.scot/get-informed/how-to-stay-safe-on-bereal/) opened. |
| 66 | [Engadget: Reddit begins age verification checks for UK users](https://www.engadget.com/social-media/reddit-begins-age-verification-checks-for-uk-users-134516723.html) | `reddit-for-teens` | Opened |
| 67 | [Engadget: Reddit fined over age verification checks in the UK](https://www.engadget.com/social-media/reddit-fined-196-million-over-age-verification-checks-in-the-uk-173705048.html) | `reddit-for-teens` | Opened |
| 68 | [Roblox: age checks required to chat](https://about.roblox.com/newsroom/2026/01/roblox-age-checks-required-to-chat) | `roblox-chat-and-spending` | Opened |
| 69 | [Roblox: what families should know about Roblox Kids and Roblox Select](https://about.roblox.com/newsroom/2026/05/what-families-should-know-roblox-kids-select) | `roblox-chat-and-spending` | Opened. The age table distinguishes Kids and Select and explains chat limits. |
| 70 | [Roblox: about facial age estimation](https://about.roblox.com/age-estimation) | `roblox-chat-and-spending` | Opened |
| 71 | [GOV.UK: safeguarding devices (Department for Education)](https://www.gov.uk/guidance/safeguarding-devices) | `school-devices` | Opened |
| 72 | [GOV.UK: filtering and monitoring standards for schools and colleges](https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/filtering-and-monitoring-standards-for-schools-and-colleges) | `school-devices` | [Redirect](https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/filtering-and-monitoring-core-standard). The current core standard covers filtering and monitoring. |
| 73 | [GOV.UK: UK Chief Medical Officers' commentary on screen time and social media (February 2019)](https://www.gov.uk/government/publications/uk-cmo-commentary-on-screen-time-and-social-media-map-of-reviews) | `screen-time-agreement`, `what-a-photo-gives-away` | Opened. The [linked commentary](https://assets.publishing.service.gov.uk/media/5c5b1510e5274a316cee5be8/UK_CMO_commentary_on_screentime_and_social_media_map_of_reviews.pdf) covers screen time and asking before sharing photographs. |
| 74 | [RCPCH: screen time and online harms resources](https://www.rcpch.ac.uk/resources/screen-time-online-harms-resources-members) | `screen-time-agreement` | Opened. **Context.** This is a resource list. RCPCH says it archived its 2019 guidance. See the CMO advice in source 73. |
| 75 | [Amazon UK: require a voice code for purchases with Alexa](https://digprjsurvey.amazon.co.uk/csad/help/node/GAA2RYUEDNT5ZSNK) | `smart-speakers` | Opened. Amazon describes the four-digit purchase code. |
| 76 | [Google: set up parental controls and Digital Wellbeing on devices in your home](https://support.google.com/googlehome/answer/16686287) | `smart-speakers` | Opened |
| 77 | [Apple: set up Apple Watch for a family member](https://support.apple.com/en-au/109036) | `smartwatches` | Opened. Australian edition. UK networks are listed separately in 78. |
| 78 | [Apple UK: Apple Watch GPS + Cellular providers](https://apple.com/uk/watch/cellular) | `smartwatches` | [Redirect](https://www.apple.com/uk/watch/cellular/). The UK family watch section lists EE and BetterRoaming. |
| 79 | [Snapchat: Family Center for parents](https://parents.snapchat.com/family-center?lang=en-US) | `snapchat-family-center` | Opened |
| 80 | [Snap Newsroom, January 2026: new Family Center features](https://newsroom.snap.com/deeper-insights-with-family-center) | `snapchat-family-center` | Opened |
| 81 | [Steam Support: Steam Families user guide and FAQ](https://help.steampowered.com/faqs/view/054C-3167-DD7F-49D4) | `steam-families` | [Redirect](https://help.steampowered.com/en/faqs/view/054C-3167-DD7F-49D4). Only an image rendered. The indexed FAQ text covers parental controls. |
| 82 | [PCWorld: Steam's family feature offers better sharing and parental controls](https://www.pcworld.com/article/2270024/steam-family-feature-offers-better-sharing-and-parental-controls.html) | `steam-families` | Opened |
| 83 | [Amazon UK: set up parental controls using Amazon Parent Dashboard](https://www.aboutamazon.co.uk/news/devices/set-parental-controls-using-amazon-parent-dashboard) | `tablets` | Opened |
| 84 | [TikTok: new ways we're supporting parents and helping teens build balanced digital habits (UK)](https://newsroom.tiktok.com/en-gb/new-ways-we-are-supporting-parents-and-helping-teens-build-balanced-digital-habits-uk) | `tiktok-family-pairing` | [Redirect](https://newsroom.tiktok.com/new-ways-we-are-supporting-parents-and-helping-teens-build-balanced-digital-habits-uk?lang=en-GB). The UK article now uses a language parameter. |
| 85 | [TechCrunch: TikTok disables direct messaging for users under 16](https://techcrunch.com/2020/04/16/tiktok-to-launch-parental-controls-globally-disable-direct-messaging-for-users-under-16/) | `tiktok-family-pairing` | Opened |
| 86 | [ConnectSafely: parent's guide to Twitch](https://connectsafely.org/twitch/) | `twitch-settings` | Unverified. The exact address appears in search results with the parent guide text. |
| 87 | [Twitch: introducing content classification labels](https://blog.twitch.tv/2023/06/20/introducing-content-classification-labels) | `twitch-settings` | Unverified. The [English version of the same post](https://blog.twitch.tv/en/2023/06/20/introducing-content-classification-labels/) opened. |
| 88 | [Tubefilter: Twitch lets viewers choose what they see](https://www.tubefilter.com/2024/05/22/twitch-sexual-explicit-violent-content-classification-guidelines/) | `twitch-settings` | Opened |
| 89 | [Apple Personal Safety User Guide: manage location metadata in Photos](https://support.apple.com/guide/personal-safety/ips0d7a5df82) | `what-a-photo-gives-away` | Unverified. Apple indexes [the same article ID](https://support.apple.com/en-ca/guide/personal-safety/ips0d7a5df82/web) on photo location data. |
| 90 | [Internet Matters: WhatsApp safety, a how-to guide for parents](https://www.internetmatters.org/hub/guidance/whatsapp-safety-a-how-to-guide-for-parents/) | `whatsapp-settings` | Opened. **Claim to check.** Internet Matters gives the standard age of 13. [WhatsApp’s UK terms](https://www.whatsapp.com/legal/terms-of-service-uk) also describe parent-managed accounts where available. [Rollout varies](https://www.whatsapp.com/security/parent-managed-accounts/). UK availability remains unconfirmed. |
| 91 | [Microsoft Support: filter websites and searches using Microsoft Family Safety](https://support.microsoft.com/en-gb/family-safety/filter-websites-and-searches-using-microsoft-family-safety) | `windows-pc` | Opened. Microsoft describes the Edge requirement and other browser settings. |
| 92 | [Internet Matters: Windows 11 parental controls](https://internetmatters.org/parental-controls/smartphones-and-other-devices/windows-11-parental-controls) | `windows-pc` | Unverified. The [same guide with www and a trailing slash](https://www.internetmatters.org/parental-controls/smartphones-and-other-devices/windows-11-parental-controls/) opened. |
| 93 | [YouTube Help: supervised teen account](https://support.google.com/youtube/answer/15253498?hl=en-GB) | `youtube-settings` | Opened. The article explains linking a teenager’s account. |
| 94 | [YouTube Help: parental controls for supervised experiences](https://support.google.com/youtube/answer/13877231?hl=en-gb) | `youtube-settings` | Opened. The controls include a Shorts feed limit. |

## 2. Last edit dates

All 37 `updatedAt` dates match. I ran `git log -1 --format="%h %as" -- content/guides/<slug>.mdx` for each file and checked the changes. The latest commits either added the guide or changed its advice. The author and commit dates agree in UTC. The 11 December qualification about Parliamentary approval counts as an edit. This audit did not reset any date.

| Guide | Kind | updatedAt | Last edit | Commit | Age in days |
| --- | --- | --- | --- | --- | ---: |
| [ai-and-schoolwork](../../content/guides/ai-and-schoolwork.mdx) | AI | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [ai-chatbots](../../content/guides/ai-chatbots.mdx) | AI | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [ai-companions](../../content/guides/ai-companions.mdx) | AI | 2026-12-11 | 2026-12-11 | `9c76883` | 1 |
| [broadband-router](../../content/guides/broadband-router.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [chromebook](../../content/guides/chromebook.mdx) | Setup | 2026-12-11 | 2026-12-11 | `a6db6a4` | 1 |
| [cyberbullying](../../content/guides/cyberbullying.mdx) | Family | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [deepfake-of-your-child](../../content/guides/deepfake-of-your-child.mdx) | Family | 2026-12-11 | 2026-12-11 | `9c76883` | 1 |
| [discord-family-center](../../content/guides/discord-family-center.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [first-android](../../content/guides/first-android.mdx) | Setup | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [first-iphone](../../content/guides/first-iphone.mdx) | Setup | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [fortnite-settings](../../content/guides/fortnite-settings.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [game-consoles](../../content/guides/game-consoles.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [growing-up-online](../../content/guides/growing-up-online.mdx) | Family | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [hacked-account-or-lost-phone](../../content/guides/hacked-account-or-lost-phone.mdx) | Family | 2026-12-11 | 2026-12-11 | `419aa25` | 1 |
| [hi-mum-texts](../../content/guides/hi-mum-texts.mdx) | Scam | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [instagram-teen-accounts](../../content/guides/instagram-teen-accounts.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [mac-screen-time](../../content/guides/mac-screen-time.mdx) | Setup | 2026-12-11 | 2026-12-11 | `a6db6a4` | 1 |
| [minecraft-settings](../../content/guides/minecraft-settings.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [nudify-apps](../../content/guides/nudify-apps.mdx) | AI | 2026-12-11 | 2026-12-11 | `9c76883` | 1 |
| [other-ai-apps](../../content/guides/other-ai-apps.mdx) | AI | 2026-12-11 | 2026-12-11 | `a6db6a4` | 1 |
| [parcel-texts](../../content/guides/parcel-texts.mdx) | Scam | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [pinterest-and-bereal](../../content/guides/pinterest-and-bereal.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [reddit-for-teens](../../content/guides/reddit-for-teens.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [roblox-chat-and-spending](../../content/guides/roblox-chat-and-spending.mdx) | Setup | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [school-devices](../../content/guides/school-devices.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [screen-time-agreement](../../content/guides/screen-time-agreement.mdx) | Family | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [smart-speakers](../../content/guides/smart-speakers.mdx) | Setup | 2026-12-11 | 2026-12-11 | `ec549f9` | 1 |
| [smartwatches](../../content/guides/smartwatches.mdx) | Setup | 2026-12-11 | 2026-12-11 | `ec549f9` | 1 |
| [snapchat-family-center](../../content/guides/snapchat-family-center.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [steam-families](../../content/guides/steam-families.mdx) | Setup | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [tablets](../../content/guides/tablets.mdx) | Setup | 2026-12-11 | 2026-12-11 | `ec549f9` | 1 |
| [tiktok-family-pairing](../../content/guides/tiktok-family-pairing.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [twitch-settings](../../content/guides/twitch-settings.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |
| [what-a-photo-gives-away](../../content/guides/what-a-photo-gives-away.mdx) | Family | 2026-12-07 | 2026-12-07 | `fb12d84` | 5 |
| [whatsapp-settings](../../content/guides/whatsapp-settings.mdx) | Setup | 2026-12-07 | 2026-12-07 | `a639485` | 5 |
| [windows-pc](../../content/guides/windows-pc.mdx) | Setup | 2026-12-11 | 2026-12-11 | `a6db6a4` | 1 |
| [youtube-settings](../../content/guides/youtube-settings.mdx) | Setup | 2026-12-11 | 2026-12-11 | `129821d` | 1 |

## 3. Freshness windows

Age is the number of calendar days from `updatedAt` to 2026-12-12. A guide is overdue only when its age exceeds the window for its `kind`. For example, `deepfake-of-your-child` is filed as Family.

| Kind | Guides | Window in days | Oldest in days | Overdue guides |
| --- | ---: | ---: | ---: | --- |
| Setup | 24 | 90 | 5 | None |
| Scam | 2 | 90 | 5 | None |
| AI | 5 | 60 | 5 | None |
| Family | 6 | 180 | 5 | None |

## 4. Source repairs, 12 December 2026

All checks below took place on **12 December 2026**. Numbers refer to the original URLs and guides in section 1. This pass covered all 13 unverified addresses, 14 redirects, the superseded announcement, three flagged claims and the RCPCH context note.

Local `curl -L` with a browser user agent returned DNS errors. I opened the addresses through web access and TinyFish, following redirects and comparing the relevant text. The links below give the final pages consulted. Where only indexed text was available, the row says so. I reviewed the full text of the 23 edited guides and set their `updatedAt` to `2026-12-12`. Guide versions are tracked by file and body hashes.

| No. | Final source consulted | Result and edit |
| ---: | --- | --- |
| 1 | [JCQ assessment guidance](https://www.jcq.org.uk/knowledge-hub/ai-use-in-assessments-your-role-in-protecting-the-integrity-of-qualifications/) | Moved to the knowledge hub. Updated the link. The rules on original work, acknowledgement, retaining prompts and possible sanctions still apply. |
| 2 | [Ofqual lesson plan](https://www.gov.uk/government/publications/ai-in-coursework-resources-for-schools/lesson-plan-ai-and-your-coursework-accessible--2) | The [collection](https://www.gov.uk/government/publications/ai-in-coursework-resources-for-schools) records removal of the leadership pack on 18 November. Replaced it with Ofqual’s advice on coursework risks and asking the teacher. Corrected the publisher. |
| 4 | [ChatGPT parental controls](https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt) | Updated the article link. Used the saved memories setting name and removed the assumption that every parent can disable sensitive content safeguards. |
| 14 | [BT Parental Controls](https://www.bt.com/help/broadband/manage-service/how-to-keep-your-family-safe-online-with-bt-parental-controls-an) | The longer address covers BT Hub filtering and blocking categories. Updated the link. The web reader opened it even though TinyFish was blocked. |
| 17 | [NSPCC bullying advice](https://www.nspcc.org.uk/advice-for-families/dealing-with-bullying/) | Moved to advice for families. Updated the link. The guidance covers collecting evidence and working with the school. |
| 18 | [Childline bullying and cyberbullying](https://www.childline.org.uk/info-advice/bullying-abuse-safety/types-bullying/bullying-cyberbullying/) | The combined page covers recording messages and getting help. Updated the link. |
| 23 | [NSPCC Helpline](https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline) | The original opened and confirmed the number and weekday hours. Kept the link and advice. |
| 25 | [Discord age checks](https://discord.com/blog/safer-for-teens-same-discord-for-adults) | The [release](https://discord.com/press-releases/discord-launches-teen-by-default-settings-globally) labels itself out of date. Replaced it with Discord’s explanation of message requests, sensitive images and age restrictions. The [UK guidance](https://discord.com/safety/adapting-discord-for-the-uk-online-safety-act) still covers adult verification. |
| 31 | [Apple child accounts](https://support.apple.com/en-us/102617) | The short link opened article 102617. Linked directly to the same instructions for creating a child account with the correct birthday. |
| 32 | [Apple Screen Time for children](https://support.apple.com/en-gb/108806) | The UK article opened. Kept the URL and corrected the title in both guides. In first iPhone, followed the parent’s Family menu to Screen Time, removed assumptions about unlocked settings and automatic location sharing, and described time controls without the older menu names. |
| 34 | [Epic parental controls](https://safety.epicgames.com/parental-controls) | Kept the source. Corrected the summary and time limit step. Limits are daily, reports weekly. Restricted the payment PIN wording to Epic purchases. |
| 38 | [Xbox UK family hub](https://www.xbox.com/en-GB/family-hub) | The [US hub](https://www.xbox.com/en-US/family-hub) opened. Linked the UK edition and kept the Xbox Family Settings app named there for console controls. |
| 46 | [Report Fraud launch notice](https://www.reportfraud.police.uk/news/report-fraud-service-goes-live/) | The original confirmed the reporting website, number and separate Scottish route. Kept it in both scam guides. |
| 47 | [Stop Scams UK 159](https://stopscamsuk.org.uk/our-programmes/159-phone-number/) | The short address led to the bank contact service. Updated the link and retained the participating bank condition. |
| 49 | [TechCrunch on Instagram Teen Accounts](https://techcrunch.com/2024/09/17/instagram-tightens-restrictions-on-teen-accounts-putting-parents-in-control/) | The article with the trailing slash covers under-16 permissions and overnight notifications. Updated the link. |
| 51 | [Apple child parental controls](https://support.apple.com/en-gb/guide/child-safety/kmp239668ukx/web) | The old article now opens [personal Mac settings](https://support.apple.com/en-euro/guide/mac-help/mchle4e2edfe/mac). The [other regional destination](https://support.apple.com/guide/mac-help/set-up-screen-time-for-yourself-mchle4e2edfe/mac) is also for personal use. Linked Apple’s child setup instructions covering macOS and the passcode. Clarified whose settings to open and removed the assumption that setup is nearly complete. |
| 52 | [Apple Screen Time and Family Sharing](https://support.apple.com/guide/child-safety/whats-new-with-parental-controls-k6zl0kw9zbgr/web) | Linked the full address for the same article. It confirms the browsing defaults and Communication Safety. Limited the defaults to the latest controls. |
| 59 | [Copilot for young people](https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people) | Updated the title and link. Microsoft still covers age, model training, personalisation and available controls. |
| 60 | [Anthropic consumer terms](https://www.anthropic.com/legal/consumer-terms) | Updated the link. The minimum age clause still requires users to be at least 18. |
| 62 | [Royal Mail scam advice](https://www.royalmail.com/help/scam-protection) | Updated to the www address. The grey card and customs notification distinction remains. |
| 64 | [Pinterest teen safety options](https://help.pinterest.com/en/article/teen-safety-options) | Kept the source. Restricted search invisibility to private profiles and described comments as a default. Removed the unconditional public option for older teens. |
| 65 | [BeReal audience](https://help.bereal.com/hc/en-us/articles/10444893090205-Audience) | TinyFish returned 404 for the original and the [trailing slash](https://young.scot/get-informed/how-to-stay-safe-on-bereal/). The cached Young Scot article refers to Discovery. Replaced it with BeReal’s audience, [child safety](https://bereal.com/child-safety), [location](https://help.bereal.com/hc/en-us/articles/7531343765405-Share-your-Location) and [daily photo](https://help.bereal.com/hc/en-us/articles/7350386715165--Time-to-BeReal) pages. Removed the assumed audience, exact location and parent account claims. |
| 72 | [DfE filtering and monitoring core standard](https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/filtering-and-monitoring-core-standard) | Updated the link and title. The standard covers managed school devices taken home. |
| 74 | [RCPCH resources](https://www.rcpch.ac.uk/resources/screen-time-online-harms-resources-members) | Kept as background. The page identifies its 2019 guidance as archived. The [UK Chief Medical Officers’ commentary](https://assets.publishing.service.gov.uk/media/5c5b1510e5274a316cee5be8/UK_CMO_commentary_on_screentime_and_social_media_map_of_reviews.pdf) supports the bedtime and mealtime advice. No guide edit. |
| 78 | [Apple UK watch networks](https://www.apple.com/uk/watch/cellular/) | Updated the link. EE and BetterRoaming appear under the UK family watch listing. The [setup guide](https://support.apple.com/en-au/109036) says a plan is optional for setup, so removed it from the prerequisites. |
| 81 | [Steam Families FAQ](https://help.steampowered.com/en/faqs/view/054C-3167-DD7F-49D4) | Updated the English link. Readers rendered only an image or page navigation. Indexed text from this FAQ confirmed Family Management, playtime, access and purchases. Corrected the menu path and six-person total. Removed assumptions about age filtering and friends-only chat. |
| 84 | [TikTok UK Family Pairing](https://newsroom.tiktok.com/new-ways-we-are-supporting-parents-and-helping-teens-build-balanced-digital-habits-uk?lang=en-GB) | Updated the language-specific address. Time Away, daily limits and account visibility are still covered. |
| 86 | [ConnectSafely Twitch guide](https://connectsafely.org/twitch/) | Kept the original for whispers, gifts and chat filters. Indexed text from [Twitch’s parent guide](https://safety.twitch.tv/s/article/Guide-Parents-Educators?language=en_US) describes linked accounts. Its live article did not render. Removed the claims that Twitch has no parental controls or parent account. Narrowed the whispers wording. |
| 87 | [Twitch classification labels](https://blog.twitch.tv/en/2023/06/20/introducing-content-classification-labels) | Updated to the English post. It confirms the categories streamers label. |
| 89 | [Apple photo location metadata](https://support.apple.com/guide/personal-safety/manage-location-metadata-in-photos-ips0d7a5df82/web) | Updated the short link to the full article. Both denying Camera location access and omitting location when sharing are covered. |
| 90 | [Internet Matters WhatsApp guide](https://www.internetmatters.org/resources/whatsapp-safety-a-how-to-guide-for-parents/) | Updated the advice link and added [WhatsApp UK terms](https://www.whatsapp.com/legal/terms-of-service-uk). Limited the age statement to setting up one’s own account and removed the blanket dashboard claim. [WhatsApp’s rollout page](https://www.whatsapp.com/parentalcontrols) does not confirm UK availability. Removed the absolute assurance about two-step verification. |
| 92 | [Internet Matters Windows 11 guide](https://www.internetmatters.org/parental-controls/smartphones-and-other-devices/windows-11-parental-controls/) | Updated to the www address with trailing slash. The child account, personal sign-in and time limit instructions remain supported. |

### Offline editorial follow-up, 15 December 2026

**Source consultation.** The evidence comes from the 12 December audit and repairs above. No external page was opened on 15 December. The 13 December automated run received no HTTP responses. It provides no evidence that a publisher withdrew a page.

**Edits.** PR #110 had already changed 23 guides, including the replacements for the removed coursework briefing (2), superseded Discord announcement (25) and personal Mac instructions (51). The offline pass added missing `consultedOn` dates from the audit, including the Ofqual lesson plan and all four BeReal sources. No guide's `updatedAt` changed. The [catalogue tests](../../tests/guides/catalogue-labels.test.tsx) check the final citation in each affected guide against the original 13 findings.

| Original finding | Disposition in the guides |
| --- | --- |
| 23, 32, 46, 86 | Kept the original address recorded in section 4, including both uses each of 32 and 46. The parent guide at 86 is ConnectSafely's. Twitch's own parent article only appeared in indexed text. |
| 31, 47, 49, 52, 62, 65, 87, 89, 92 | Used the replacement addresses in section 4. The guides no longer cite the nine original addresses. |

**Still to check online**

- **Xbox (38).** Only the US hub was recorded as opened. The UK link stays under further reading. The guide asks families to check the controls on their own account and drops the blanket free-app claim.
- **Steam (81–82).** PCWorld opened on 12 December. The FAQ only yielded indexed text, so it stays as a help link without a consultation date. Check the exact menu path and group size before restoring those details.
- **Twitch (86–87).** The classification announcement describes labels. The guide no longer points to it as current settings help or assumes automatic filters. Check the current parent article and defaults directly.

## 5. Latest automated link check

Run `node scripts/content/check-guide-links.mjs` from the repository root to refresh the table below.
In GitHub Actions, choose **Check guide links** and **Run workflow**, then download **guide-link-report**.
The workflow leaves the repository unchanged.

Each distinct address appears once with every guide that cites it. Arrows show HTTP redirects.
`ENOTFOUND` means the runner could not resolve the hostname.
A response alone cannot confirm the advice. If a request fails, try the link in a browser before changing a guide.

<!-- guide-link-results:start -->
Checked 100 distinct URLs across 37 guides. Received HTTP responses from 0.

| Checked (UTC) | HTTP status | Guide | Source |
| --- | --- | --- | --- |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-and-schoolwork` | <https://www.jcq.org.uk/knowledge-hub/ai-use-in-assessments-your-role-in-protecting-the-integrity-of-qualifications/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-and-schoolwork` | <https://www.gov.uk/government/publications/ai-in-coursework-resources-for-schools/lesson-plan-ai-and-your-coursework-accessible--2> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-chatbots` | <https://openai.com/index/introducing-parental-controls/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-chatbots`, `ai-companions` | <https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-chatbots`, `first-android` | <https://support.google.com/gemini/answer/16109150?hl=en-GB> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions` | <https://www.gov.uk/government/consultations/growing-up-in-the-online-world-a-national-consultation/outcome/growing-up-in-the-online-world-progress-statement> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions` | <https://help.replika.com/hc/en-us/articles/360046490691-How-do-I-update-my-birthday-or-age> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions` | <https://blog.character.ai/an-update-on-changes-to-our-under-18-experience/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions` | <https://about.fb.com/news/2025/10/teen-ai-safety-approach/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions` | <https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `ai-companions`, `deepfake-of-your-child` | <https://www.ceop.police.uk/Safety-Centre/Should-I-make-a-report-to-CEOP-YP/Should-I-make-a-report-to-CEOP-parent/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `broadband-router` | <https://saferinternet.org.uk/guide-and-resource/parental-controls-offered-by-your-home-internet-provider> |
| 2026-12-13 | Unverified (ENOTFOUND) | `broadband-router` | <https://www.bt.com/help/broadband/manage-service/how-to-keep-your-family-safe-online-with-bt-parental-controls-an> |
| 2026-12-13 | Unverified (ENOTFOUND) | `chromebook` | <https://support.google.com/chromebook/answer/7680868?hl=en> |
| 2026-12-13 | Unverified (ENOTFOUND) | `chromebook` | <https://support.google.com/families/answer/9055704?hl=en> |
| 2026-12-13 | Unverified (ENOTFOUND) | `cyberbullying` | <https://www.nspcc.org.uk/advice-for-families/dealing-with-bullying/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `cyberbullying` | <https://www.childline.org.uk/info-advice/bullying-abuse-safety/types-bullying/bullying-cyberbullying/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `deepfake-of-your-child`, `nudify-apps` | <https://www.police.uk/advice/advice-and-information/online-safety/online-safety/sextortion/sextortion-reporting-it-to-us/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `deepfake-of-your-child` | <https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `deepfake-of-your-child` | <https://www.iwf.org.uk/en/uk-report/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `deepfake-of-your-child` | <https://www.nspcc.org.uk/keeping-children-safe/reporting-abuse/what-to-do-child-reveals-abuse/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `deepfake-of-your-child` | <https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline> |
| 2026-12-13 | Unverified (ENOTFOUND) | `discord-family-center` | <https://discord.com/safety/family-center-is-getting-an-update> |
| 2026-12-13 | Unverified (ENOTFOUND) | `discord-family-center` | <https://discord.com/blog/safer-for-teens-same-discord-for-adults> |
| 2026-12-13 | Unverified (ENOTFOUND) | `discord-family-center` | <https://discord.com/safety/adapting-discord-for-the-uk-online-safety-act> |
| 2026-12-13 | Unverified (ENOTFOUND) | `discord-family-center`, `growing-up-online`, `instagram-teen-accounts`, `pinterest-and-bereal`, `reddit-for-teens`, `snapchat-family-center`, `tiktok-family-pairing`, `twitch-settings`, `youtube-settings` | <https://www.gov.uk/government/news/childhood-first-government-raises-social-media-age-to-16-from-may-2027> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-android` | <https://support.google.com/families/answer/7101025> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-android` | <https://support.google.com/families/answer/9055704> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-android` | <https://support.google.com/families/answer/7106787> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-iphone` | <https://support.apple.com/en-us/102617> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-iphone`, `tablets` | <https://support.apple.com/en-gb/108806> |
| 2026-12-13 | Unverified (ENOTFOUND) | `first-iphone` | <https://www.apple.com/uk/newsroom/2025/06/apple-expands-tools-to-help-parents-protect-kids-and-teens-online/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `fortnite-settings` | <https://safety.epicgames.com/parental-controls> |
| 2026-12-13 | Unverified (ENOTFOUND) | `fortnite-settings` | <https://safety.epicgames.com/cabined-accounts> |
| 2026-12-13 | Unverified (ENOTFOUND) | `game-consoles` | <https://www.playstation.com/en-gb/support/account/ps-family-app/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `game-consoles` | <https://www.nintendo.com/en-gb/Support/Parental-Controls/Parental-Controls-for-Nintendo-Switch-2-and-Nintendo-Switch-Overview-FAQ-1494768.html> |
| 2026-12-13 | Unverified (ENOTFOUND) | `game-consoles` | <https://www.xbox.com/en-GB/family-hub> |
| 2026-12-13 | Unverified (ENOTFOUND) | `growing-up-online` | <https://www.gov.uk/government/news/whats-changing-for-children-on-social-media-from-25-july-2025> |
| 2026-12-13 | Unverified (ENOTFOUND) | `growing-up-online` | <https://www.ofcom.org.uk/online-safety/protecting-children/new-rules-for-a-safer-generation-of-children-online> |
| 2026-12-13 | Unverified (ENOTFOUND) | `growing-up-online`, `hacked-account-or-lost-phone` | <https://www.ncsc.gov.uk/news/ncsc-leave-passwords-in-the-past-passkeys-are-the-future> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hacked-account-or-lost-phone` | <https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hacked-account-or-lost-phone` | <https://support.apple.com/en-gb/101593> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hacked-account-or-lost-phone` | <https://support.google.com/android/answer/6160491> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hacked-account-or-lost-phone` | <https://www.ofcom.org.uk/phones-and-broadband/mobile-phones/lost-or-stolen-phone> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hacked-account-or-lost-phone` | <https://www.psni.police.uk/safety-and-support/keeping-safe/protecting-yourself/out-and-about/protect-your-mobile-phone-and> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hi-mum-texts`, `whatsapp-settings` | <https://www.psni.police.uk/safety-and-support/keeping-safe/scams-and-fraud/whatsapp-family-impersonation-scam> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hi-mum-texts`, `parcel-texts` | <https://www.reportfraud.police.uk/news/report-fraud-service-goes-live/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `hi-mum-texts` | <https://stopscamsuk.org.uk/our-programmes/159-phone-number/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `instagram-teen-accounts` | <https://about.fb.com/news/2026/04/instagram-expands-teen-accounts-inspired-by-13-content-ratings/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `instagram-teen-accounts` | <https://techcrunch.com/2024/09/17/instagram-tightens-restrictions-on-teen-accounts-putting-parents-in-control/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `instagram-teen-accounts` | <https://familycenter.meta.com/uk/our-products/instagram/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `mac-screen-time` | <https://support.apple.com/en-gb/guide/child-safety/kmp239668ukx/web> |
| 2026-12-13 | Unverified (ENOTFOUND) | `mac-screen-time` | <https://support.apple.com/guide/child-safety/whats-new-with-parental-controls-k6zl0kw9zbgr/web> |
| 2026-12-13 | Unverified (ENOTFOUND) | `minecraft-settings` | <https://www.minecraft.net/en-us/article/parental-controls> |
| 2026-12-13 | Unverified (ENOTFOUND) | `minecraft-settings` | <https://support.microsoft.com/en-us/family-safety/get-the-microsoft-family-safety-app> |
| 2026-12-13 | Unverified (ENOTFOUND) | `nudify-apps` | <https://www.cps.gov.uk/prosecution-guidance/indecent-and-prohibited-images-children> |
| 2026-12-13 | Unverified (ENOTFOUND) | `nudify-apps` | <https://www.legislation.gov.uk/ukpga/2025/18/section/138> |
| 2026-12-13 | Unverified (ENOTFOUND) | `nudify-apps` | <https://www.iwf.org.uk/news-media/news/hundreds-of-british-under-18s-reporting-nude-or-sexual-imagery-of-themselves-say-its-faked-or-manipulated/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `nudify-apps` | <https://www.gov.uk/government/publications/sharing-nudes-and-semi-nudes-advice-for-education-settings-working-with-children-and-young-people/sharing-nudes-and-semi-nudes-how-to-respond-to-an-incident-overview> |
| 2026-12-13 | Unverified (ENOTFOUND) | `other-ai-apps` | <https://support.microsoft.com/en-us/microsoft-copilot/microsoft-copilot-young-people> |
| 2026-12-13 | Unverified (ENOTFOUND) | `other-ai-apps` | <https://www.anthropic.com/legal/consumer-terms> |
| 2026-12-13 | Unverified (ENOTFOUND) | `other-ai-apps` | <https://techcrunch.com/2026/01/23/meta-pauses-teen-access-to-ai-characters-ahead-of-new-version/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `parcel-texts` | <https://www.royalmail.com/help/scam-protection> |
| 2026-12-13 | Unverified (ENOTFOUND) | `parcel-texts` | <https://www.ncsc.gov.uk/guidance/scam-missed-parcel-sms-messages> |
| 2026-12-13 | Unverified (ENOTFOUND) | `pinterest-and-bereal` | <https://help.pinterest.com/en/article/teen-safety-options> |
| 2026-12-13 | Unverified (ENOTFOUND) | `pinterest-and-bereal` | <https://help.bereal.com/hc/en-us/articles/10444893090205-Audience> |
| 2026-12-13 | Unverified (ENOTFOUND) | `pinterest-and-bereal` | <https://bereal.com/child-safety> |
| 2026-12-13 | Unverified (ENOTFOUND) | `pinterest-and-bereal` | <https://help.bereal.com/hc/en-us/articles/7531343765405-Share-your-Location> |
| 2026-12-13 | Unverified (ENOTFOUND) | `pinterest-and-bereal` | <https://help.bereal.com/hc/en-us/articles/7350386715165--Time-to-BeReal> |
| 2026-12-13 | Unverified (ENOTFOUND) | `reddit-for-teens` | <https://www.engadget.com/social-media/reddit-begins-age-verification-checks-for-uk-users-134516723.html> |
| 2026-12-13 | Unverified (ENOTFOUND) | `reddit-for-teens` | <https://www.engadget.com/social-media/reddit-fined-196-million-over-age-verification-checks-in-the-uk-173705048.html> |
| 2026-12-13 | Unverified (ENOTFOUND) | `roblox-chat-and-spending` | <https://about.roblox.com/newsroom/2026/01/roblox-age-checks-required-to-chat> |
| 2026-12-13 | Unverified (ENOTFOUND) | `roblox-chat-and-spending` | <https://about.roblox.com/newsroom/2026/05/what-families-should-know-roblox-kids-select> |
| 2026-12-13 | Unverified (ENOTFOUND) | `roblox-chat-and-spending` | <https://about.roblox.com/age-estimation> |
| 2026-12-13 | Unverified (ENOTFOUND) | `school-devices` | <https://www.gov.uk/guidance/safeguarding-devices> |
| 2026-12-13 | Unverified (ENOTFOUND) | `school-devices` | <https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/filtering-and-monitoring-core-standard> |
| 2026-12-13 | Unverified (ENOTFOUND) | `screen-time-agreement`, `what-a-photo-gives-away` | <https://www.gov.uk/government/publications/uk-cmo-commentary-on-screen-time-and-social-media-map-of-reviews> |
| 2026-12-13 | Unverified (ENOTFOUND) | `screen-time-agreement` | <https://www.rcpch.ac.uk/resources/screen-time-online-harms-resources-members> |
| 2026-12-13 | Unverified (ENOTFOUND) | `smart-speakers` | <https://digprjsurvey.amazon.co.uk/csad/help/node/GAA2RYUEDNT5ZSNK> |
| 2026-12-13 | Unverified (ENOTFOUND) | `smart-speakers` | <https://support.google.com/googlehome/answer/16686287> |
| 2026-12-13 | Unverified (ENOTFOUND) | `smartwatches` | <https://support.apple.com/en-au/109036> |
| 2026-12-13 | Unverified (ENOTFOUND) | `smartwatches` | <https://www.apple.com/uk/watch/cellular/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `snapchat-family-center` | <https://parents.snapchat.com/family-center?lang=en-US> |
| 2026-12-13 | Unverified (ENOTFOUND) | `snapchat-family-center` | <https://newsroom.snap.com/deeper-insights-with-family-center> |
| 2026-12-13 | Unverified (ENOTFOUND) | `steam-families` | <https://help.steampowered.com/en/faqs/view/054C-3167-DD7F-49D4> |
| 2026-12-13 | Unverified (ENOTFOUND) | `steam-families` | <https://www.pcworld.com/article/2270024/steam-family-feature-offers-better-sharing-and-parental-controls.html> |
| 2026-12-13 | Unverified (ENOTFOUND) | `tablets` | <https://www.aboutamazon.co.uk/news/devices/set-parental-controls-using-amazon-parent-dashboard> |
| 2026-12-13 | Unverified (ENOTFOUND) | `tiktok-family-pairing` | <https://newsroom.tiktok.com/new-ways-we-are-supporting-parents-and-helping-teens-build-balanced-digital-habits-uk?lang=en-GB> |
| 2026-12-13 | Unverified (ENOTFOUND) | `tiktok-family-pairing` | <https://techcrunch.com/2020/04/16/tiktok-to-launch-parental-controls-globally-disable-direct-messaging-for-users-under-16/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `twitch-settings` | <https://connectsafely.org/twitch/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `twitch-settings` | <https://blog.twitch.tv/en/2023/06/20/introducing-content-classification-labels> |
| 2026-12-13 | Unverified (ENOTFOUND) | `twitch-settings` | <https://www.tubefilter.com/2024/05/22/twitch-sexual-explicit-violent-content-classification-guidelines/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `what-a-photo-gives-away` | <https://support.apple.com/guide/personal-safety/manage-location-metadata-in-photos-ips0d7a5df82/web> |
| 2026-12-13 | Unverified (ENOTFOUND) | `whatsapp-settings` | <https://faq.whatsapp.com/695318248185629> |
| 2026-12-13 | Unverified (ENOTFOUND) | `whatsapp-settings` | <https://www.internetmatters.org/resources/whatsapp-safety-a-how-to-guide-for-parents/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `whatsapp-settings` | <https://www.whatsapp.com/legal/terms-of-service-uk> |
| 2026-12-13 | Unverified (ENOTFOUND) | `windows-pc` | <https://support.microsoft.com/en-gb/family-safety/filter-websites-and-searches-using-microsoft-family-safety> |
| 2026-12-13 | Unverified (ENOTFOUND) | `windows-pc` | <https://www.internetmatters.org/parental-controls/smartphones-and-other-devices/windows-11-parental-controls/> |
| 2026-12-13 | Unverified (ENOTFOUND) | `youtube-settings` | <https://support.google.com/youtube/answer/15253498?hl=en-GB> |
| 2026-12-13 | Unverified (ENOTFOUND) | `youtube-settings` | <https://support.google.com/youtube/answer/13877231?hl=en-gb> |
<!-- guide-link-results:end -->
