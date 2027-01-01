/** Academy, ages 13 to 14 and 15 to 16. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 13 to 14 ---------- */

export const AGES_13_14: Activity[] = [{
  id: "ad-or-opinion", title: "Ad or opinion?", pillar: "spot", minutes: 9,
  summary: "After this, you can spot clues that a post might be paid for, and say what you’d check before you buy. Creators and friends can both gain from a post.",
  practice: [
    { kind: "choice", title: "A creator you like", lead: "A creator you follow posts a glowing review. You’ve liked their videos for a year. What do you make of it?", cards: [{ from: "Creator post (made up)", text: "obsessed with this skin serum, cleared my skin in 3 DAYS 😍 use my code GLOW20 #gifted" }], options: [
      hmm("Trust it, because they’ve been honest with you before and you’ve liked their videos for a year", "Being honest before counts for something. The code and #gifted are still clues that they may gain something. What else could you check?"),
      no("It works: the comments are full of happy people, and lots of them say the same thing", "Comments can be from fans, or from people who got the same code. Look at who has nothing to gain from the post."),
      ok("Probably paid or gifted: the code and #gifted are clues", "Yes. They say it was a gift, and they might earn something when people use the code. The post doesn’t tell you for sure. That doesn’t make them a liar, and it does change how much weight to give the post."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You asked: what might this person gain? It could be money, a free product, or a reward when someone uses their code. A clue tells you to check. It doesn’t tell you the exact deal.",
      "Creators are meant to make it clear from the start when a post is an ad. Look for a clear “Ad” label. If there’s no label, you can’t be sure either way.",
      "The rule: look for the clues, then ask what they gain. That’s your call to make, and being paid doesn’t always mean they’re lying.",
      "Already paid for something and it feels wrong? Tell an adult you trust now. If the first one can’t help, try another, such as a teacher.",
    ] },
    { kind: "choice", title: "When a friend is the source", lead: "Your close friend messages you about the same serum. You trust them. Then they add one more line.", message: { from: "Your friend (made up)", text: "my cousin sells it, get 20 quid off with my link and I get a free one 😂 order tonight?" }, options: [
      ok("Say thanks, and check what the serum really claims before you decide", "Yes. You can like your friend and still check. The label only tells you what the seller says, so look for people with nothing to gain too. You can still decide not to buy it."),
      hmm("Order it tonight, because it saves money and your friend would get one too", "Saving money is a fair reason. But a low price doesn’t tell you if it works, and you don’t have to decide tonight. Before you pay for anything, ask the person who looks after buying."),
      no("Tell them they’re only trying to make money from you", "Your friend may just be sharing a deal. You can say no without blaming them. Try: “Thanks, I’m going to leave it.”"),
      ok("Say no thanks", "Yes. You can say no to a friend, and you don’t have to give a reason."),
    ] },
    { kind: "choice", title: "An ad that says so", lead: "You need a new revision notebook. A creator posts one with a clear label. You read reviews from people who bought it. They say the same: plain, and it opens flat. The price is fine, and the person who looks after buying says it’s OK.", cards: [{ from: "Creator post (made up)", text: "#ad This is the £4 notebook I revise with. Plain pages, and it opens flat on the desk." }], options: [
      no("Decide it must be bad, because nothing in a paid post can be true", "You never have to buy it. But paid doesn’t mean false. Look at what they claim, and at what you found when you checked."),
      ok("Buy it if you want it", "Yes. The label is clear, the claim is small, and it matched what you found when you checked. An ad can be honest. Waiting or not buying would be fine too."),
      no("Buy three, because the creator uses it and it must help you get good marks", "The post says it opens flat. It doesn’t say anything about marks. What do you need it for?"),
      ok("Wait, or decide you don’t need it", "Yes. There’s no rush, and not buying is always fine."),
    ] },
    { kind: "choice", title: "No label at all", lead: "A video from a creator has no “ad” label. They say: “Not sponsored, just my honest opinion.” The product is a revision app they say “gets everyone better marks”. The label rule doesn’t help here. What do you do?", options: [
      no("No label means nobody paid them, so the video is just an honest opinion", "A missing label doesn’t tell you what is behind the video. Look at the clues in the video and where the claim comes from."),
      hmm("See if they’ve posted about the same brand before, and how often", "That’s a useful clue. It doesn’t tell you if the claim is true, so you need a second check."),
      ok("Ask what they might gain, and check the claim about marks somewhere else", "Yes. An opinion is worth hearing. Look for a check by someone who isn’t selling or sharing the app. If you can’t find one, you can leave it."),
      no("Decide every creator is lying, because they’re all selling something", "Some people just share things they enjoy. Someone can be paid and still mean what they say. What clues could you look for?"),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What tells you a post might be an ad, and how would you check what it claims? Say it, point to it or think it. Then finish: “If a post makes me want to buy, then I ...” Adult: just listen, then ask “what would you check next?”", example: ["Example: “If a post makes me want to buy, then I look for ‘ad’ or a code, ask what they might gain, and check the claim somewhere else.”"] },
    end("sort three made-up posts: clearly an ad, maybe an ad, or can’t tell.", ["Recall: without scrolling up, think of two clues that a post might be paid.", "Come back in a week and try the recall again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Sort three posts", steps: [
    "Pick a time that suits you. An adult you trust can join in. You don’t need to open or show your own feed.",
    "Read these made-up posts. One: “#ad These are my favourite pens.” Two: “Use my code SAVE10 on these trainers.” Three: “Loved this film.”",
    "Sort them: clearly an ad, maybe an ad, or can’t tell. Choose one and think how you’d check it.",
    "Make one if-then plan: “If a post makes me want to buy, then I wait a day and check it somewhere else.”",
  ] },
  talk: ["Which creators do you trust most, and why?", "Have you ever bought something because of a post?", "Adult: if your teen got one wrong, say “that one is tricky, what would you look at next?” and move on. Stop if it turns into a row."],
}, {
  id: "lost-phone-plan", title: "If your phone is lost", pillar: "setup", minutes: 6,
  summary: "Was your phone stolen? Call 999 now if anyone feels unsafe, the theft is happening or the thief may still be nearby. In England and Wales, also call 999 if the theft has only just happened. After this, you can say what to do first if your phone goes missing, and plan another way into your accounts before you need it.",
  practice: [
    { kind: "choice", title: "Phone gone", lead: "You left your phone on the bus. You’re at a friend’s house now. It has your messages, photos and the codes for your accounts. What do you do first?", options: [
      hmm("Ring your number from your friend’s phone", "Worth a try. But someone could open the phone before anyone answers. Tell an adult you trust now, and try to lock it."),
      no("Sign in to your accounts on the first computer you can find, to check for messages", "Your sign-in could stay on someone else’s device. Tell an adult you trust now. They can help you try to lock the phone from a device you trust."),
      hmm("Wait a day to see if someone hands it in, since buses often send things to lost property", "It might turn up. But someone could get into your accounts while you wait. Tell an adult you trust now, and try to lock it."),
      ok("Tell an adult you trust, then try to lock it from a device you trust", "Yes, for a phone left on a bus. If someone took it and may still be nearby, call 999 first. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check, before you change anything. Otherwise, if a banking app or card is on the phone, whoever the account belongs to calls the bank. Then ask your mobile provider to block the SIM. Do this even if the lock doesn’t work. If a map shows where the phone is, don’t go there yourself."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Your phone may hold the codes that let you into your accounts. If it’s lost, you need another way in.",
      "The rule: tell an adult you trust straight away, then try to lock the phone. If you can’t lock it, get help with the bank and your mobile provider anyway. If the first adult can’t help, try another, such as a teacher.",
      "Losing a phone and having one stolen are different. If it was stolen, call 999 now if anyone feels unsafe, the theft is happening, the thief may still be nearby or you need urgent help. In England and Wales, also call 999 if the theft has only just happened. For any other theft, call 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Don’t go looking for the phone on your own.",
    ] },
    { kind: "choice", title: "Getting back in", lead: "You’ve told an adult you trust, and your phone is locked. Now your account wants a code sent to the lost phone. You saved your backup codes in the Notes app, on the same phone. You can still open your recovery email on your own laptop.", options: [
      hmm("Ask your mobile provider for a new SIM, then ask the account for a new code", "That can work if the account sends codes by text. It may take time, and not every account sends codes that way. What else did you set up?"),
      no("Ask a stranger online who says they can get you back in for a small fee", "They may want your account for themselves. Don’t pay them, and never give them a password or a code. Already done it? Tell an adult you trust now. Did you pay? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest."),
      ok("Use your recovery email, because it doesn’t need the phone", "Yes. The point is a way in that doesn’t depend on the lost phone. If you couldn’t open that email either, you’d use the account’s own recovery page. Next time, keep backup codes somewhere private that you can get to without your phone. You don’t need to tell anyone where."),
    ] },
    { kind: "choice", title: "On a school trip", lead: "You’re on a school trip with no adult from home. Your phone is gone and you can’t get to your recovery email either.", options: [
      ok("Tell the trip leader now, and ask for help to lock the phone", "Yes. They can help you try to lock it, and contact your mobile provider, and the bank if money could be at risk. If the lock doesn’t work, still get that help. Getting back into your accounts can come afterwards."),
      hmm("Wait until you’re home and do nothing until then, so you don’t make it worse", "It makes sense to worry about that. But someone could use the phone while you wait. Tell the trip leader now, so they can help you lock it."),
      no("Sign in to your accounts on a friend’s phone and stay signed in so you can chat", "Your sign-in could stay on their phone. Tell the trip leader now. They can help you lock yours. If you borrow a device, don’t save your sign-in, and sign out after."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What’s your plan if you lose your phone? Say it, point to it or think it. Then finish: “If I lose my phone, then I ...” Keep where your codes are to yourself.", example: ["Example: “If I lose my phone, then I tell an adult I trust straight away and try to lock it. If it was stolen, I call 999 first if anyone is in danger or the thief may still be nearby. In England and Wales, I also call 999 if the theft has only just happened. If I can’t lock it, I still get help. I don’t go looking for it on my own.”"] },
    end("plan a way back into a made-up account.", ["Recall: what do you do first if your phone goes missing?", "Come back next month and go over your plan. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Plan a way back in", steps: [
    "Start with a made-up account. It sends its sign-in codes to a phone, and the phone is gone.",
    "Choose a way in that doesn’t need that phone. It could be a recovery email you can still open, or backup codes kept somewhere private.",
    "If you want to, check your own recovery options another time, in private. Nobody needs to see your passwords or codes, or know where you keep them.",
    "You can also check how you’d lock or find your own phone, and who else can see where it is. If changing something could cause trouble, leave it and ask an adult you trust for help first.",
    "Make one if-then plan: “If my phone goes missing, then I tell an adult I trust straight away and try to lock it.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What would you miss most if your phone was gone?", "What would make it easier to tell someone straight away?", "Adult: if the plan has a gap, say “good find, let’s fix that one” and leave it there. Don’t ask to see their accounts or codes. Stop if it feels like a test."],
}, {
  id: "screenshot-problem", title: "The screenshot problem", pillar: "grow", minutes: 6,
  summary: "After this, you can say what you’d do before passing on someone else’s message or photo, and what you’d do if you’ve already shared one.",
  practice: [
    { kind: "choice", title: "A private message", lead: "Your friend Sam sends you a private message about falling out with Jo. A classmate hears about it and messages you.", message: { from: "Classmate (made up)", text: "send me a screenshot of what Sam said about Jo 👀" }, options: [
      no("Send it, because Sam wrote it and must have known that it could get around", "Sam wrote it for you. Where else could it end up once you send it on? If you’ve already sent something like this, ask them not to share it. An adult you trust can help."),
      ok("Tell Sam someone is asking for it", "Yes. Sam knows, and the message stays private. You don’t have to reply to your classmate. If you want to, you can say, “No, that was private.”"),
      ok("Say no: it was written to you", "Yes. Sending the screenshot would share Sam’s private words with someone else. You don’t have to give a reason, or reply at all."),
      no("Send just the part that isn’t about Jo, as that bit is harmless", "A smaller piece is still Sam’s message. You can say no to the whole thing, or not reply."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Don’t count on a disappearing message staying private. Someone may still find a way to keep it. Once something is shared on, you can’t control where it goes.",
      "The rule: if someone sends you something private, don’t pass it on. That’s true for messages, photos and voice notes.",
      "Asking for help is different. If a message worries you, tell an adult you trust. You can tell them what happened. You don’t have to show them.",
      "If a picture or video of someone is intimate or sexual, or was shared without their yes and worries you, don’t open, save, screenshot, copy, download or forward it, and don’t show it to anyone. Tell an adult you trust what happened, even if you’ve already passed it on. If the first adult doesn’t help, try another, such as a teacher.",
    ] },
    { kind: "choice", title: "When your close friend sends it to you", lead: "Your best friend sends you a screenshot from a group chat you’re not in.", message: { from: "Your best friend (made up)", text: "look what Alex said about you!! 😳 should I send this round?" }, options: [
      ok("Say nothing back for now, and take some time", "Yes. You don’t have to answer straight away, or at all. When you’re ready, you could ask your friend not to send it round. If it hurts or worries you, tell an adult you trust."),
      ok("Ask your friend not to send it round, then take some time", "Yes. It’s hard to read something like this. You don’t have to speak to Alex. If you want help, talk to an adult you trust. It can be someone outside home, such as a teacher."),
      no("Say yes, so that everyone in the group sees what Alex is really like", "It would feel fair in the moment. It spreads Alex’s message to more people, and it can come back on you. If it has already gone round, an adult you trust can help."),
      hmm("Ask your friend how they got the screenshot", "Fair question. A next step could be to ask them not to send it on."),
    ] },
    { kind: "choice", title: "When you’ve already shared it", lead: "You posted a photo of a friend from a party on your story three hours ago. They message you.", message: { from: "Your friend (made up)", text: "can you take that down? I look awful" }, options: [
      hmm("Take it down quietly and say nothing, so that it doesn’t turn into a big thing between you", "Taking it down now is the right first step. A line like “sorry, I’ve taken it down” lets your friend know."),
      no("Say it’s too late now, because lots of people have already seen it and it’ll be gone by tomorrow", "Some people may have seen it. You can still take it down now. If you know someone has a copy, you can ask them not to share it."),
      ok("Take it down now, and say sorry", "Yes. You can’t undo it all. You can still limit it. If you know someone has a copy, you can ask them not to share it. If it spreads, an adult you trust can help."),
      ok("Ask an adult you trust for help to get it removed", "Yes. Asking for help is always right. You can take it down now too. You don’t have to wait for them."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What would you do before sharing a message or photo that isn’t just yours? Say it, point to it or think it. Then finish: “If someone sends me something private, then I ...”", example: ["Example: “If someone sends me something private, then I don’t pass it on. If it worries me, I tell an adult I trust what happened, without showing it. Before I post a photo I took, I ask the people in it, and I only post it if they say yes.”"] },
    end("choose who should see a made-up account.", ["Recall: without scrolling up, what do you do when someone sends you something private?", "Come back in a week and try the recall again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Who sees the posts?", steps: [
    "Make up an account for someone your age. It has a story, some photos and a friends list.",
    "Choose who should see each one: close friends, everyone who follows the account, or nobody. Nobody is always a fine choice.",
    "If you want to, check your own privacy settings another time, in private. If someone might react badly to a change, don’t change anything yet. Ask an adult you trust for help first.",
    "Make one if-then plan: “If someone sends me something private, then I don’t pass it on. If it worries me, I tell an adult I trust what happened.”",
  ], link: { href: "/guides/instagram-teen-accounts", label: "Open the Instagram guide" } },
  talk: ["Has a screenshot ever caused trouble at school?", "What could someone do if a photo of them was shared without asking? If it has happened to you, it isn’t your fault. You can tell an adult you trust.", "Adult: if your teen says something was shared, stop and say “Thank you for telling me. I’m listening.” Check whether anyone is in danger now. Don’t press for names, and don’t ask to see a picture. If it gets heated, pause the activity and keep helping."],
}, {
  id: "why-this-feed", title: "Why am I seeing this?", pillar: "grow", minutes: 6,
  summary: "After this, you can say why your feed might show what it does and name two things you can try.",
  practice: [
    { kind: "choice", title: "Your feed changes", lead: "After a few clips of one game, your feed is nearly all that game, and your evenings vanish into it. What do you do?", options: [
      hmm("Keep scrolling and wait, because it’ll probably change by itself soon", "It might. Some apps use what you watch to help choose what comes next, so the same clips may keep coming. What could you try instead?"),
      ok("Use “not interested”, and follow more of what you like", "Yes. That can tell the app what you want more or less of. It may take time, and you can’t control everything it shows you."),
      ok("Delete the app", "Yes. You can leave any app, and that’s your choice to make. If you’d miss parts of it, a smaller step is fine too."),
      ok("Set your own timer for the evenings", "Yes. A timer is one thing you can try. If it’s still hard to stop, ask someone you trust to help you make a plan."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Some apps use what you watch, comment on and share to help choose what you see next. Different apps work differently. It can be great for hobbies.",
      "The rule: try changing one thing, and take a break when you want one.",
      "You can’t control everything that appears. If upsetting things keep coming, it isn’t your fault. Close the app and tell an adult you trust. It can be someone outside home, such as a teacher.",
    ] },
    { kind: "choice", title: "A creator you like", lead: "A creator you like starts posting angry videos about people they’ve fallen out with. Your feed fills with more. You notice you feel wound up after.", options: [
      ok("Unfollow the creator", "Yes. You can stop following anyone, even someone you liked. Some apps may still suggest the same kind of video, so you could use “not interested” too."),
      no("Comment to argue with them, so they know you disagree and others can see it", "It’s tempting to answer back. On some apps, a comment can count as interest, so you may see more. What could you do that gets you away from it?"),
      ok("Use “not interested” on the ones that wind you up, even from someone you like", "Yes. How a feed makes you feel is a good clue. You don’t have to keep watching."),
      hmm("Watch to the end to see what they say", "Curiosity is normal. On some apps, watching to the end can count as interest. You can stop at any point. Is that what you want?"),
    ] },
    { kind: "choice", title: "When the tools don’t work", lead: "You’ve pressed “not interested” a few times and the same videos keep coming. The rule alone isn’t enough. What next?", options: [
      no("Keep watching, because the app decides everything you see anyway", "The app has a lot of say, but you can still close it. What else could you try?"),
      ok("Take a break, then search for something you like if you go back", "Yes. Taking a break is enough by itself. Some apps let you refresh what they suggest. Read what it changes before you use it, and leave any other reset alone."),
      hmm("Keep pressing “not interested” every time one comes up, however long it takes", "It may help over time. You don’t have to keep looking at videos you don’t want. You can close the app."),
      hmm("Ask a friend how they sort theirs", "A friend’s tips may help. Settings differ between apps, so check yours too."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What’s one reason a feed might show what it does, and one thing you could try? Say it, point to it or think it. Then finish: “If my feed starts to take over, then I ...”", example: ["Example: “If my feed starts to take over, then I put the phone down, use ‘not interested’ or set a timer.”"] },
    end("tidy a made-up feed.", ["Recall: without scrolling up, think of two things you can try when a feed takes over.", "Come back in a week and try the recall again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Tidy the feed", steps: [
    "Picture a made-up feed. It has ten game clips, two angry videos and one drawing tip.",
    "Choose what you’d press “not interested” on, what you’d look for instead, and when you’d stop.",
    "If you want to change your own feed, pick one change and do it in private. Don’t go looking for things that upset you. If something does, close it and tell an adult you trust.",
    "Make one if-then plan: “If my feed starts to take over, then I take a break and change one thing.”",
  ], link: { href: "/guides/tiktok-family-pairing", label: "Open the TikTok guide" } },
  talk: ["What does your feed think you like? Is it right?", "How do you feel after an hour of scrolling?", "Adult: if your teen says it’s fine, say “Good, I’m glad. If anything ever bothers you, you can tell me or another adult you trust.” Then let it go. Stop if it turns into a lecture."],
}, {
  id: "going-live", title: "Before you go live", pillar: "grow", minutes: 9,
  summary: "After this, you can check that you’re allowed to go live, who can watch, what they can see and hear, and how you’ll stop. You can also decide not to.",
  practice: [
    { kind: "choice", title: "Ten seconds to go", lead: "In this made-up story, the app lets people your age go live, and your parent or carer has said yes. In real life, if you’re not sure about either, don’t start. You want to play a new song from your bedroom. The app says “Who can watch: everyone”. Your school hoodie hangs behind you. Through the window you can see the street sign. What do you do first?", options: [
      no("Start now, and fix things if someone in the comments points them out", "By then people have seen it, and some may have recorded it. If you’ve already started, end it now. What could you change before you press the button?"),
      ok("Change it to friends you know, turn the camera to a plain wall, and turn location sharing off", "Yes. You’ve checked who can watch and what they can see. Next, listen for sounds that show where you are, and think about how you’ll stop."),
      hmm("Move the hoodie out of shot, then start", "That’s one clue gone. Look again at the window, and at who can watch."),
      no("Put a filter on your face so that nobody knows it’s you", "A filter changes your face. The hoodie and the street sign still say where you are. Look past yourself at the room."),
      ok("Don’t go live", "Yes. You can decide not to at any point, and you don’t need a reason."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Live means people see it as it happens. You can’t check it first, and viewers can record it and share it without asking.",
      "First, check the app’s age rule and whether you need permission. TikTok says you must be 18 or over to go live. Instagram says you need a parent’s permission if you’re under 16. If you’re not sure, don’t go live.",
      "Then do three checks. Who can watch? What can they see and hear? How will I stop?",
      "Sound counts too. Someone calling your name, or a station announcement, can give away who or where you are.",
      "Check that the app isn’t sharing your location.",
      "If anything goes wrong on a live, end it straight away and tell an adult you trust. It can be someone outside home, such as a teacher.",
    ] },
    { kind: "choice", title: "The comments turn", lead: "You’re live, and it’s going well. Then three people start to push you to do something dangerous. You feel silly saying no with everyone watching.", cards: [{ from: "Comments on your live (made up)", text: "boring 😴 do the dare or we’re all leaving" }], options: [
      hmm("Ignore them and carry on with your song", "You don’t owe them an answer. You don’t have to stay either. End the live now, then tell an adult you trust."),
      no("Do part of the dare, so that they stay to watch", "It’s hard to say no with people watching. You don’t owe anyone a dare. If anyone is badly hurt or in immediate danger, or someone is threatening violence, call 999 first. End the live now, then tell an adult you trust."),
      ok("End the live straight away, without answering them", "Yes. You can stop at any time, with no reason and no goodbye. If anyone is badly hurt or in immediate danger, or someone is threatening violence, call 999 first. Then tell an adult you trust. They can help you report and block the people pushing you."),
      no("Say something nasty back, so that the others can see you’re not scared of them", "It’s normal to be angry. A row keeps you there with them, and someone may be recording. End the live now, then tell an adult you trust."),
    ] },
    { kind: "choice", title: "Someone walks in", lead: "You’re live at your friend Priya’s house. Only people you both know can watch. Priya walks in with wet hair and says, “Wait, am I on this?” Your settings are right, but there’s a new problem. What do you do?", options: [
      ok("End the live, then ask Priya what she wants", "Yes. She didn’t agree to be seen or heard. If you only turn the camera away, people can still hear her. Don’t include her again unless she says yes."),
      no("Tell her it’s fine, because only friends are watching and it’ll be over soon", "You picked those viewers. She didn’t. One of them could record it too. End the live now, then ask what she wants."),
      hmm("Ask her if she minds while you keep filming", "Asking is right. But people can still see and hear her while she thinks about it. What could you do before you ask?"),
      no("Carry on, then say sorry to her when it’s finished", "A sorry helps, but it can’t take back what people saw or recorded. What could you do right now?"),
    ] },
    { kind: "choice", title: "Friday’s song", lead: "It’s Friday. The app lets people your age go live, and your parent or carer has said yes. Six friends you know in real life want to hear your song. You check the list, and it’s only them. The wall behind you is plain. The app isn’t sharing your location, and you’ve listened for anything that gives away where you are. Everyone at home knows you’ll be live. You know where the stop button is. What do you do?", options: [
      ok("Decide not to, or play it to them another way", "Yes. You never have to go live, even when everything is ready."),
      ok("Ask an adult you trust to look at your set-up first", "Yes. Asking for help is always right. You can go through the three checks together, and you can still decide not to."),
      no("Change it to everyone just before you start, so that more people can hear the song", "That undoes your first check. People you don’t know could watch. Who did you plan this for?"),
      ok("Go live, and stop when you planned to", "Yes, you can go ahead if you still want to. You can stop or change your mind at any time. A friend could still record it, so only play what you’d be happy for them to keep."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What are the three checks, and why does each one matter? Say it, point to it or think it. Then finish: “If I’m about to go live, then I ...” Adult: just listen, then ask “how would you stop?”", example: ["Example: “If I’m about to go live, then I check I’m allowed, who can watch, what they’ll see and hear, and how I’ll stop. If I’m not sure, I don’t start.”"] },
    end("practise the three checks on a made-up room, without going live.", ["Recall: without scrolling up, think of the three checks.", "Come back in a week and try the recall again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "A practice run, not live", steps: [
    "Pick a time that suits you. An adult you trust can join in. Don’t go live for this. You don’t need an app that does it.",
    "Picture this made-up live. The app says “Who can watch: everyone”. Who would you let watch, or would you choose nobody? Now look at the room. There’s a school bag on the chair and a street sign outside the window, and someone is calling your name. What gives away who or where you are? Say it, point to it or think it.",
    "If you want to, think about a room where you might film, or look at it through your normal camera without recording. Keep what you find to yourself.",
    "Practise stopping without replying. Then think of an adult you trust. You can keep their name to yourself.",
    "Make one if-then plan: “If I’m about to go live, then I check I’m allowed, who can watch, what they’ll see and hear, and how I’ll stop.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What makes it hard to stop when people are watching?", "How would you like a friend to ask before you’re in their video?", "Adult: if your teen tells you a live went wrong, say “thanks for telling me, what would help now?” Don’t ask to see it, or any recording of it. Stop if it turns into a telling-off."],
}];

/* ---------- Ages 15 to 16 ---------- */

export const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 10,
  summary: "After this, you can spot three warning signs in a job offer: pay us first, let us use your account, or pass money on. You can also say what you’d do about each.",
  practice: [
    { kind: "choice", title: "A job post", lead: "You want some weekend money. You see this in a local jobs group. What do you do?", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      ok("Don’t pay. A fee before you start is the stop sign", "Yes. You can stop there, however good the rest looks. Already paid for a job like this? Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Pay the £30, you get it back in a week", "Not quite. A promise to refund it doesn’t mean you’ll get it. Already paid for a job like this? Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Scroll past it", "Yes. You’ve kept your money, and that’s enough. You can report the post to the group admin if you want to. Already paid for a job like this? Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Look the company up on Companies House, and pay if it’s listed there", "Checking is a good habit, but being listed doesn’t prove a business is honest. They still want your money before you start. Already paid? Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Part-time work from home can be real. But some “jobs” are built to take your money or use your bank account.",
      "Stop if a job asks you to pay first, let someone use your account, or pass money on for someone else. Being paid doesn’t prove that a job is real.",
      "Companies House is the official list of UK companies. It’s one check, and it can’t settle it alone. A dishonest business can be listed. A small, honest employer may not be, because some are sole traders and not companies.",
      "If you’ve paid, shared bank details or had money come in, tell an adult you trust now. That can be a teacher or someone else outside your home. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. If you’ve been tricked, you still deserve help.",
    ] },
    { kind: "choice", title: "Money arrives first", lead: "A different job, a different trick. After a short chat, a cheque for £250 is paid into your bank account. Then the “manager” messages you. Nobody has threatened you, and nobody is watching your phone. What do you do?", message: { from: "“Manager” (made up)", text: "That’s your first week paid early! Our supplier needs £200 of it today, please send it on. Keep the £50." }, options: [
      no("Send the £200 on to the supplier and keep the £50 for yourself", "Not quite. The cheque may be no good, or the money may be stolen. Then you’re the one who moved it. If you’ve already sent some on, stop now. Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Send nothing. Call your bank, and say who asked and why", "Yes. Has this really happened to you? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. Someone may want to use your account to hide where money came from, so it looks as if you moved it. Don’t spend it or send it on. Stop replying, and tell an adult you trust. If you’ve already sent some, you can still get help from your bank."),
      no("Wait until it shows as cleared in your account, then send it", "Not quite. Cleared doesn’t tell you where the money came from, or whether the job is real. If it came from a crime, passing it on can get your account closed, and may be against the law. If you’ve already sent some, stop now. Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      hmm("Block the “manager” and leave the money where it is", "Good start. The money is still in your account, so your bank needs to know. Tell an adult you trust too. Has this really happened to you? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
    ] },
    { kind: "choice", title: "The Saturday job", lead: "A café you know has a card in the window for Saturday help. You went in with an adult, met the owner and saw where you’d work. The owner is a sole trader, so the café isn’t on Companies House. She offers you the job and gives you a form. It shows your hours and pay, and asks for your name, sort code and account number for your wages.", options: [
      ok("Check the form with an adult you trust, then take the job if you want it", "Yes. You met her, saw the place, and she hasn’t asked you for money. Check the hours and the pay. If you’re still school age, ask her if she needs a permit for you. Those bank details let her pay you. She never needs your bank PIN, password or a one-time security code from your bank."),
      no("Take the job, but tell her a real job never asks for any bank details", "It’s good to be careful with bank details. But an employer needs somewhere to pay your wages. Look at what she asks for, and what she leaves out."),
      no("Ask her to put the café on Companies House before you decide", "Some small employers are sole traders. They aren’t companies, so they won’t be listed there. Look at what you’ve seen for yourself. You can still say no to any job."),
      ok("Tell her you’d like some time to think about it", "Yes. You can take your time, ask questions or say no. If you decide you want it, check the hours, the pay and the form with an adult you trust first."),
    ] },
    { kind: "choice", title: "A friend’s offer", lead: "Nobody asks you to pay first this time. Your friend says they earn £50 a week from a “payments job”. They message you.", message: { from: "Your friend (made up)", text: "My boss needs more accounts. Let them pay into yours as well. You get £20 each time, just give me your sort code and number." }, options: [
      hmm("Ask your friend who the money belongs to, and what the account is for, before you decide", "You don’t need to find out. Even if your friend’s explanation sounds convincing, say no. Don’t share your account details or use your account to receive and pass on their money. If you already have, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Share only your sort code and account number, and keep your card to yourself", "Not quite. Those two numbers let people pay money in. That’s fine for your own wages. This is someone else’s money, and it would look like yours. Already shared them? Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      no("Try it once with a small amount", "Not quite. One payment is enough for your account to be used to move someone else’s money. If money has already come in, don’t spend it or send it on. Tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest."),
      ok("Say no, share nothing, and tell an adult you trust", "Yes. Letting someone else’s money go through your account can get it closed, and may be against the law. Your friend may need help too, and you don’t have to sort it out alone. Have you already shared details or had money come in? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, call your bank now, on the number on your card. “Need help now?” at the top of this page has the rest. You can still get help."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "How was the café job different from the other three? Then finish this in your own words: “If a job wants me to pay first, lend my account or pass money on, then I ...” Say it, point to it or think it.", example: ["Example: “If a job wants me to pay first, lend my account or pass money on, then I stop, send nothing and tell an adult I trust. If anyone is in immediate danger or someone threatens violence, I call 999. For other threats, I get help from an adult I trust. If I’ve paid or shared my account, I act now. If someone who hurts or controls me could be watching my device or my accounts, I get help first, from a device they can’t check. Otherwise, I call my bank straight away.”"] },
    end("sort four made-up job offers.", ["Recall: without scrolling up, think of the three things that mean stop. Why might someone want money to go through your account?", "Come back in a week and see if you still remember them. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, ask “what would you look at next?” and let them try again. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Sort the job offers", steps: [
    "Choose an adult you trust to try this with. You don’t need a bank app or a real job post.",
    "Read these made-up offers. “Shop work, paid by the hour.” “Pay £25 for your training first.” “Get £20 each time we use your account.” “Great pay, message us for details.”",
    "Sort them: ordinary wages, wants money first, wants to use my account, or can’t tell yet. If you can’t tell, send no money and no bank details.",
    "Know where to find your bank’s number: it’s on your bank card. You can also dial 159 yourself, if your bank and phone provider support it. If a call says it’s from 159, hang up.",
    "This part is up to you. If you have a bank app, look at it in private. Check that it locks, and whether alerts show your money on a locked phone. Keep your PIN, codes and balance to yourself. Leave it if someone who worries you could notice a change.",
    "Agree one if-then: “If a job asks me to pay first, lend my account or pass money on, then I stop, send nothing and tell an adult I trust. If anyone is in immediate danger or someone threatens violence, I call 999. For other threats, I get help from an adult I trust. If I’ve paid or shared my account, I act now. If someone who hurts or controls me could be watching my device or my accounts, I get help first, from a device they can’t check. Otherwise, I call my bank straight away.”",
  ], link: { href: "/first-hour", label: "Already paid or shared details? See the first steps after a scam" } },
  talk: ["What would a real first job ask you for, and what would it never ask for?", "What would you say if a friend wanted someone else’s money paid into your account?", "Adult: if your teen got one wrong, say “that one is tricky, what would you check next?” and move on. Stop if it turns into a row. If they’ve paid, shared bank details or moved money, stop the practice and thank them for telling you. If anyone is in immediate danger, someone is threatening violence, or the scammer is still there, call 999 now. In Scotland, also call 999 if the scam is happening right now, even if the scammer isn’t there with you. If someone who hurts or controls you or your teen could be watching your devices or accounts, get help first, from a device they can’t check. Otherwise, help them call their bank now, on the number on their card. Then call the police on 101 now too if someone is making other threats, if someone has tried to use your teen to move money, even if nobody has threatened them, or if the scam is still happening in England, Wales or Northern Ireland. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. In Scotland, report all other fraud on 101. In England and Wales, also call 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or your teen may be vulnerable, which can be because of their age. In Northern Ireland, also call 101 if it happened within the last 24 hours, your teen may be vulnerable, which can be because of their age, you know the suspect and they live in Northern Ireland, or the police could prevent a loss or secure evidence. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040."],
}, {
  id: "search-yourself", title: "Search yourself", pillar: "grow", minutes: 7,
  summary: "After this, you can say what a public page gives away, choose what to change on your own pages, and tell a friend privately about theirs.",
  practice: [
    { kind: "choice", title: "Your name, searched", lead: "This is made up, so you don’t need to search for anything. You search your own name. The top result is a public account from when you were 12. It shows your full name, your school and a photo in uniform. What do you do first?", options: [
      hmm("Delete the whole account straight away, photos and all", "You can do that. Check first whether you’d miss anything, because you may not get it back. What could you take out or hide without losing the rest?"),
      no("Post new things so the old one sinks down the page", "Not quite. New posts don’t remove old ones, and they add more for people to find. Look at the old account’s own settings instead."),
      no("Leave it, nobody scrolls back that far", "Not quite. It was the top result, and it shows your school. Look at which parts are public, then change who can see them."),
      ok("Check which parts are public, then take out your school and the photo", "Yes. Look at the profile as well as the posts. You can make the account private too. Do both, because your name and profile photo may still show on a private account. Check again another day to see what still shows. You don’t have to delete the whole account."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Public posts and profiles can tell other people things about you, such as your school or where you go.",
      "You can check what’s out there and change some of it. You may not be able to change everything, so what you post now matters too.",
      "If you find a threat, your address or something that upsets you, stop. If you think someone is coming to hurt you, you’re in immediate danger or someone is threatening violence, call 999 first. If not, tell an adult you trust now, such as a teacher. You can tell them what happened. You don’t have to show them or make a copy. They can help you call the police on 101 about a threat or your address. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    ] },
    { kind: "choice", title: "A tagged photo", lead: "A friend posts a photo from a party and tags you. It’s public. You don’t like how you look in it.", options: [
      ok("Remove the tag, then ask your friend to take it down", "Yes. You’re in the photo, so you have a say. If they don’t take it down, you can report it in the app or ask an adult you trust for help."),
      ok("Remove the tag from your profile and say nothing to your friend", "Yes. That’s enough if it’s all you want. The photo may still be public. If you want it gone, you can ask your friend, report it, or ask an adult you trust for help."),
      no("Do nothing, because it’s their post and their call", "Not quite. It’s their post, but you’re in it, so you have a say. You can ask them to take it down, report it, or ask an adult you trust for help."),
      ok("Report the photo to the app as something you don’t want shown", "Yes. You don’t have to ask your friend first, especially if they worry you. An adult you trust can help you report it."),
    ] },
    { kind: "choice", title: "It’s a friend’s page", lead: "Now it’s someone else’s. While you’re looking for a game, you come across an old public profile of your friend’s. It shows their real name, their school and the road they live on.", options: [
      no("Post it in the group chat so they and everyone else see it", "Not quite. That shows it to everyone in the chat. Look for a private way to tell them."),
      ok("Tell them privately where to look, and offer to help", "Yes. It’s their page, so they choose what to change. You don’t need to send a link or a copy."),
      no("Screenshot the page and send the picture to them", "Telling them is the right idea. But a screenshot makes one more copy of where they live. Just tell them where to look, with no picture and no link."),
      no("Ignore it, it’s their page", "Not quite. You can’t edit their page, but they may not know it’s there. Look for a private way to tell them."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What could someone learn from the old account in the first case? Then finish this in your own words: “If I find something about me, or a friend, that shouldn’t be public, then I ...” Say it, point to it or think it.", example: ["Example: “If it’s about me, then I take it out, and check who can see the rest. If it’s about my friend, then I tell them privately where to look, without sending a copy.”"] },
    end("tidy a made-up profile.", ["Recall: without scrolling up, think of two things you can do about an old post or a tag.", "Come back in a week and see if you still remember them. You don’t have to search your own name. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, say what is hard about it, then ask what they’d try next. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Footprint check", steps: [
    "Choose an adult you trust to try this with. You don’t need to search for anything real.",
    "Read this made-up public profile: “Alex Reed, 15. Hill Street School. Football at Park Road every Tuesday at 6. Photo: me in uniform outside number 12.” Find what a stranger could learn.",
    "Choose what Alex could take out, and what Alex could show to friends only.",
    "This part is up to you. You can search your own name, in private. A private window doesn’t hide what you do from everyone. If you find a threat, your address or something upsetting, stop. If you think someone is coming to hurt you, you’re in immediate danger or someone is threatening violence, call 999 first. If not, tell an adult you trust now. You don’t have to show anyone.",
    "If you want to change your own page, start with your address, phone number and school. If someone who scares you might notice, get advice from an adult you trust before you change anything.",
    "Agree one if-then: “If I find something about me that shouldn’t be public, then I change it, or ask an adult I trust for help.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What might someone want to change on an old profile?", "What would you say to a friend whose old page shows where they live?", "Adult: if your teen finds something they’d rather hide, say “thanks for telling me, what would help?” Don’t ask to see it, and don’t ask for the details. Stop if it feels like a telling-off. If it’s a threat or their address, stop the practice and use the help at the top of this page."],
}, {
  id: "two-step", title: "Two-step and passwords", pillar: "setup", minutes: 7,
  summary: "After this, you can plan a strong sign-in for an account and say what to do when someone asks you for a code.",
  practice: [
    { kind: "choice", title: "A leak", lead: "An email says a site you used once has had its passwords leaked. You don’t tap the link. You open the site yourself, and it says the same. You used that password for your email too. What do you do first?", options: [
      hmm("Change the password on the site that leaked", "That’s needed too. But you used the same password for your email, and your email can be used to reset others. Which one comes first here?"),
      ok("Change your email password and turn on two-step", "Yes. If this is real and someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check, before you change anything. Your email can be used to reset other accounts, so here it comes first. Next, change the password on the site that leaked, and anywhere else you used it. Use a different one each time."),
      no("Add a number to the end of your old password and keep going", "Not quite. A password with a small change can be easy to guess from the old one. Look for a completely different one."),
      no("Leave it, you hardly use that site", "Not quite. Someone could try the leaked password on your email. Look at which other accounts use it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If you use the same password in lots of places, one leak puts all of those accounts at risk.",
      "Use a passkey where an app offers one. If it doesn’t, use a different strong password for each account. A password manager can remember them for you.",
      "Two-step sign-in adds another check, so a password alone isn’t enough.",
      "Your passwords and codes are private, also from friends.",
    ] },
    { kind: "choice", title: "Choosing a password", lead: "You’re making a new account. What do you pick?", options: [
      no("Your name and birth year", "Not quite. People can guess it from your profile. Look at what a stranger could find out about you."),
      no("Three random words you remember, the same on all your accounts", "Long and random is good. Using it everywhere is the problem: one leak puts them all at risk. Look for a way to have a different one each time."),
      ok("Three random words, with new words for each account, kept in your head", "Yes. Long, random and different each time is right. If it gets hard to remember them all, a password manager can do it for you."),
      ok("A passkey, or a long password from a password manager", "Yes. The NCSC, which gives the UK’s official advice on online security, recommends passkeys where they’re offered. A password manager can remember long passwords for you."),
    ] },
    { kind: "choice", title: "A friend asks for a code", lead: "Passwords aren’t the only thing people ask for. A text arrives with a sign-in code you didn’t ask for. Seconds later, your friend messages you.", message: { from: "Your friend (made up)", text: "omg sorry, I typed your number by mistake. Can you send me the code that just came? I’m locked out" }, options: [
      ok("Send nothing. Check your own account, and tell an adult you trust", "Yes. Someone may be trying to get into your account, so open the app yourself and check it. If you’ve already sent a code, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check, before you change anything. Otherwise, if it was a bank code, call your bank now, on the number on your card. After that, change your password and sign out other devices."),
      no("Send it, it’s your friend", "Not quite. The code could let someone into your account, and it may not be your friend asking. If you’ve already sent one, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check, before you change anything. Otherwise, if it was a bank code, call your bank now, on the number on your card. After that, open the app yourself, change your password and sign out other devices."),
      hmm("Call your friend to check it’s really them who is asking", "You can ring them on a number you already have. But even if it’s them, don’t pass the code on. They can use the app’s own help to get back in. What should you check on your own account?"),
      no("Send a screenshot of the text so they can read it themselves", "Not quite. A screenshot still hands over the code. If you’ve already sent one, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check, before you change anything. Otherwise, if it was a bank code, call your bank now, on the number on your card. After that, open the app yourself, change your password and sign out other devices."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What does two-step sign-in add, and why is a friend’s request for a code still a no? Then finish: “If anyone asks me for a code or a password, even a friend, then I ...” Say it, point to it or think it.", example: ["Example: “Even with my password, they’d need the code from my phone.”", "Example: “If anyone asks me for a code or a password, even a friend, then I don’t send it. I check my own account and tell an adult I trust.”"] },
    end("plan a strong sign-in for a made-up account.", ["Recall: without scrolling up, think back to the leak. Which accounts needed a new password, and which came first?", "Come back in a week and see if you still remember what to do when someone asks for a code. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d look at next. Keep it light. Don’t ask to see their passwords. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Plan a strong sign-in", steps: [
    "Choose an adult you trust to try this with. Use a made-up email account that belongs to Sam. You don’t need to open a real one.",
    "Plan Sam’s sign-in: a passkey, or a new strong password with two-step sign-in. Then plan a way back in if Sam’s phone is lost. If Sam picks a passkey, check if a password still works too. If it does, make that a strong one with two-step.",
    "Sam gets backup codes. Choose what matters about where Sam keeps them: private, and easy to reach without the phone.",
    "This part is up to you. If you want to set up your own account, do it in private, on a device you control. Search the security settings for “two-step verification” or “two-factor authentication”. Keep your passwords and codes to yourself, and check you can sign in before you finish.",
    "If someone who worries you can get into your account or phone, get help from an adult you trust before you change anything.",
    "Agree one if-then: “If anyone asks me for a code or a password, then I say no and tell an adult I trust.”",
  ] },
  talk: ["Why might someone’s email account matter more than their other accounts?", "What would you say if a friend asked you for a code?", "Adult: if your teen says they’ve shared a code or password, say “thanks for telling me, let’s sort it now.” If anyone is in immediate danger or someone is threatening violence, call 999 now. If someone who hurts or controls you or your teen could be watching your devices or accounts, get help first, from a device they can’t check, before you change anything. Otherwise, if it was for a bank, help them call the bank now. For any other account, help them open the real app, change the password there and anywhere else they used it, and sign out other devices. Look away while they type. If they’re locked out, use the app’s own help page. Don’t ask whose fault it was. Stop if it gets heated."],
}, {
  id: "buying-and-selling", title: "Buying and selling online", pillar: "spot", minutes: 8,
  summary: "After this, you can keep a deal in the app, check for yourself whether a payment has arrived, and stop a sale that feels wrong.",
  practice: [
    { kind: "choice", title: "A buyer", lead: "This sale is made up. You and an adult you trust have checked the app’s age rule, and it lets you sell. You’re selling an old pair of trainers. A buyer messages you. What do you do?", message: { from: "Buyer (made up)", text: "I'll pay extra if you take payment by bank transfer instead, and message me on WhatsApp, easier" }, options: [
      no("Agree, because it’s extra money", "Not quite. If the deal leaves the app, you can lose the help the app gives. Look for an answer that keeps it there."),
      ok("Say: “I only sell through the app, sorry”", "Yes. A short answer is enough."),
      no("Keep the payment in the app, but give them your WhatsApp number to chat", "Not quite. Your number goes to someone you don’t know. Look for a way to chat inside the app."),
      ok("Stop replying and let the message sit", "Yes. You don’t have to answer. You can also report the message, so the app can look at it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Selling old clothes or buying a second-hand console is normal. Some marketplace apps are for over-18s, so check the age rule first. If an adult has to be the buyer or seller, the adult handles the account and the deal. If the rules don’t allow it, don’t use that app.",
      "Some apps help buyers or sellers when the payment goes through the app. Each app has its own rules, and you can lose that help if you pay outside it. The rule: payment and chat stay in the app.",
      "If you’ve already sent money and think it was a scam, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest. If you’ve already sent the item, tell the app now. The adult can be a teacher or someone else outside your home.",
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price. The seller wants payment first, by bank transfer. What do you do?", options: [
      ok("Walk away, and don’t send any money", "Yes. A very low price and “pay first by transfer” are both warning signs. You can report the listing in the app. If you’ve already sent money this way, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest."),
      hmm("Ask for more photos of the console from the seller", "You can ask, but photos can be copied from elsewhere. They don’t prove the console is there. Look at how the seller wants to be paid."),
      no("Pay a small deposit by bank transfer to hold it for you", "Not quite. A deposit is still money sent outside the app, and it can be hard to get back. If you’ve already sent one, tell an adult you trust now. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest."),
    ] },
    { kind: "choice", title: "A buyer in a hurry", lead: "Someone buys your old headphones through the app, at the price you asked. You open the app yourself, and the order shows as paid. Then they send this.", message: { from: "Buyer, in the app’s chat (made up)", text: "Hi! Could you post them tomorrow please? It’s for my brother’s birthday on Friday 🎂" }, options: [
      no("Reply that anyone in a hurry must be a scammer", "A hurry can be a clue, but it isn’t proof. Look at what they want you to do. Has anything moved off the app? If the sale worries you, pause before posting. Ask an adult you trust to help you check the app’s cancellation and refund rules."),
      ok("Ask an adult you trust to go over it with you first", "Yes. It’s always fine to ask. Tell them the order shows as paid and the chat is in the app. If you’re both happy, post the parcel the way the app tells you."),
      ok("Say yes, and post them tomorrow the way the app tells you", "Yes. You checked the paid order yourself, and the buyer hasn’t asked you to leave the app. Follow the app’s steps for posting."),
      no("Ask them to pay a bit extra by bank transfer for the quick post", "That moves money off the app, and this time you’d be the one doing it. Look at how the app handles postage."),
    ] },
    { kind: "choice", title: "No app this time", lead: "This sale didn’t start on an app, so the in-app rule doesn’t help. Your friend Sam is selling an old bike. An adult Sam trusts has set up the collection and is dealing with the buyer. The buyer is polite, and holds up a screenshot. Sam messages to tell you what it says.", message: { from: "Buyer’s screenshot (made up)", text: "Payment sent: £120 to Sam. Status: complete. Please hand over the bike." }, options: [
      ok("Say: keep the bike until you’ve checked your own bank account", "Yes. If you think a buyer is trying to scam you and they’re still there, move away from them and call 999 now. If not, remember that a buyer’s picture doesn’t show that the money has arrived. Sam checks in private. If anything still seems wrong, they can stop the sale and ask the bank."),
      no("Tell your friend it looks real, so they can hand the bike over", "Not quite. A screenshot like this can be faked. Look for what Sam can see in their own account."),
      ok("Tell your friend to keep the bike inside while you both think about it", "Yes. If you think a buyer is trying to scam you and they’re still there, move away from them and call 999 now. Call 999 too if they threaten violence or take the bike. If not, there’s no rush, and Sam can say no to the sale. The picture won’t settle it, so Sam can check their own bank account in private."),
      no("Hand it over, and sort it out later if the money doesn’t arrive", "Not quite. After the bike has gone, it’s hard to get it back. Look at whether the money is in Sam’s account first. If this has really happened, call 999 now if you’re in danger, someone is threatening violence, or the person who tried to scam you or took something from you is still there. In England and Wales, also call 999 if they’ve only just taken it. Otherwise, tell an adult you trust now."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Why did the birthday buyer’s request fit the app’s normal steps, when the first buyer’s didn’t? Then finish this in your own words: “If someone wants to move the chat or the payment off the app, then I ...” Say it, point to it or think it.", example: ["Example: “If someone wants to move the chat or the payment off the app, then I say I only sell through the app.”"] },
    end("find out what help an app gives buyers and sellers.", ["Recall: without scrolling up, think how you’d check that an app sale is paid, and why a buyer’s screenshot isn’t enough.", "Come back in a week and see if you still remember both. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d check next. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Know the app’s help", steps: [
    "Choose an adult you trust to try this with. Pick a marketplace app and use its public help pages. You don’t need an account.",
    "Find the age rule. If an adult has to be the buyer or seller, the adult handles the account and the deal. If the rules don’t allow it, don’t use that app.",
    "Find what help buyers get, and what help sellers get.",
    "If you sell through the app’s checkout, check that the order shows as paid in the app before you post the item.",
    "Don’t move an app sale off the app. If a sale never started on an app, an adult you trust sets it up and deals with the buyer. The next step is only for that kind of sale.",
    "If a buyer pays you directly by bank transfer, check that the money has arrived in your own bank account before you hand over the item.",
    "Agree one if-then: “If anyone asks me to move a deal off the app, then I say no and tell an adult I trust.”",
  ] },
  talk: ["How could someone check that a payment has really arrived?", "What would you say to a buyer who wants to move the chat to another app?", "Adult: if your teen says a deal went wrong, say “thank you for telling me, it isn’t your fault.” If anyone is in immediate danger, someone is threatening violence, or the scammer is still there, call 999 now. In England and Wales, also call 999 if someone has only just taken the item in person. In Scotland, also call 999 if the scam is happening right now, even if the scammer isn’t there with you. If someone who hurts or controls you or your teen could be watching your devices or accounts, get help first, from a device they can’t check. Otherwise, if money or bank details have gone, whoever the account belongs to should call the bank now, using the number on their card. If they’ve sent the item, tell the app, and ask the delivery company if it can be stopped. Then report it. If the scam is still happening in England, Wales or Northern Ireland, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. In Scotland, report all other fraud on 101. In England and Wales, also call 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or your teen may be vulnerable, which can be because of their age. In Northern Ireland, also call 101 if it happened within the last 24 hours, your teen may be vulnerable, which can be because of their age, you know the suspect and they live in Northern Ireland, or the police could prevent a loss or secure evidence. For other fraud in England, Wales or Northern Ireland, call Report Fraud on 0300 123 2040. Stop if it turns into a lecture."],
}, {
  id: "someone-posted-your-details", title: "Someone posted your details", pillar: "grow", minutes: 10,
  summary: "After this, you can say what comes first if someone posts an address, school or phone number without consent, and choose not to pass on anyone else’s.",
  practice: [
    { kind: "choice", title: "Your address, in a post", lead: "If someone is coming to your home, is nearby or is threatening violence, call 999 first. In this made-up case, nobody is. You fell out with someone over a game. Tonight they posted your address and phone number on a page that half your year follows. People are starting to comment. What do you do first?", options: [
      hmm("Report the post in the app straight away", "A good step, and you can do it without saving a copy. The app may take time, and you don’t have to handle this alone. Who could help you tonight?"),
      no("Reply and tell them to delete it, or you’ll make them sorry", "Being angry makes sense. A reply can keep the row going, and a threat can come back on you. Who could help you with this instead?"),
      no("Ask your friends to comment under it until the person takes it down", "It’s good to have friends on your side. More comments can bring more people to the post. Who could help you get it taken down?"),
      ok("Tell an adult you trust, then report the post", "Yes. If you think someone is coming to hurt you, you’re in immediate danger or someone is threatening violence, call 999 first. If not, tell the adult what happened. You don’t have to show them. They can help you call the police on 101 and report the post in the app. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. You don’t need a copy to report it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. That comes before everything else here.",
      "If not, tell an adult you trust, call the police on 101, and report the post in the app. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Then you can block the account.",
      "Don’t pass the post on. You can get help and report it without a copy, so don’t wait to make one. If it’s easy, note the app, the account name and when you saw it. If the police ask for a copy, an adult you trust can help you. Never copy a private or sexual picture or video. Don’t reply or hit back.",
      "If you’re afraid of someone at home or school, tell a different adult you trust. Don’t tell the person you’re afraid of. You can also call Childline free, any time, on 0800 1111.",
      "Sharing someone’s private details online without their consent is called doxxing. It’s often done to scare or punish someone. It isn’t your fault, whatever the row was about.",
    ] },
    { kind: "choice", title: "Nobody’s home yet", lead: "Another evening, another made-up post. This one shows your school and the time you walk home. Nobody is threatening violence. You’ve reported it, and the app says it will take a look. The adult you live with is at work until midnight. What now?", options: [
      no("Leave it there, because you’ve reported it and the app will sort it out", "Reporting it was a good step. The post may still be up tomorrow, when you walk home. Which adult you trust could help you now?"),
      ok("Call another adult you trust, and plan tomorrow’s journey", "Yes. If someone is threatening violence, call 999 first. If not, the adult can help you call the police on 101, tell the school and plan tomorrow. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. If you can’t reach an adult you trust, call Childline free on 0800 1111."),
      hmm("Wait up and tell the adult at home when they get in", "You don’t have to wait until midnight. You don’t have to tell someone at home either, if you’re afraid of them. Which other adult you trust could you call now? If nobody answers, call Childline free on 0800 1111."),
      no("Post a different school and time in the comments, to throw people off", "It makes sense to want to protect yourself. But posting another school or time could put someone else at risk. Think about which adult you trust could help you now."),
    ] },
    { kind: "choice", title: "A friend wants payback", lead: "This time it’s your best friend’s details that were posted. Your friend is upset, and has found out where the person who did it lives.", message: { from: "Your best friend (made up)", text: "got his address 😤 post it from your account, he deserves to know how it feels" }, options: [
      ok("Say no, and offer to help report his post", "Yes. You’re on your friend’s side without doing the same thing to someone else. An address can also lead people to his family, who did nothing. Your friend can tell an adult they trust now, and you can go with them."),
      no("Post only the name of the street, and leave off the house number", "Part of an address can be enough to find someone. What does your friend need most right now?"),
      ok("Say no, and step away", "Yes. You can say no and leave it there. If you’re worried about what your friend might do, tell an adult you trust now. If you think someone is about to be hurt, call 999."),
      no("Send it to a few people you trust, so that it isn’t public", "Once it’s sent, you can’t choose where it goes next. Look for a way to help that doesn’t pass it on."),
    ] },
    { kind: "choice", title: "Someone in your year", lead: "A girl in your year finds her phone number in a comment that says “everyone spam her”. She doesn’t know what to do, so she asks you. What do you suggest?", options: [
      no("Share the comment on your story, and ask everyone to report it", "You want people to help. Sharing it shows her number to more of them. How could you help without passing it on?"),
      hmm("Report the comment yourself, then tell her it’s done", "That helps. Ask her what else she wants. Who could back her up, so she isn’t dealing with it alone?"),
      ok("Offer to go with her to an adult she trusts, and help her report it and block the account", "Yes. She isn’t alone with it, and you don’t need a copy of her number. If she’s in immediate danger or someone is threatening violence, call 999 first. For other threats, or if the messages keep coming, call the police on 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101."),
      no("Tell her to message the person and ask what their problem is", "Wanting to know why is natural. A message can start a new row, and they have her number. What could she do without replying?"),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What comes first if someone is in danger? What comes next if nobody is? Then finish: “If someone posts my details, or asks me to post someone else’s, then I ...” Say it, point to it or think it.", example: ["Example: “If I’m in danger, then I call 999. If not, I tell an adult I trust, call 101 and report the post. If someone asks me to post another person’s details, then I say no.” In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101."] },
    end("make a plan for a made-up case.", ["Recall: without scrolling up, think of what comes first, what comes next, and one thing not to do.", "Come back in a week and see if you still remember the steps. Your practice answers aren’t saved."]),
  ],
  mission: { title: "A plan before you need it", steps: [
    "Choose an adult you trust to try this with. You don’t have to tell them who you’d go to for help.",
    "Read this made-up case: someone posts Sam’s address, and Sam is afraid of someone at home.",
    "Plan what Sam could do: call 999 if anyone is in danger. If not, tell a different adult Sam trusts, call 101, report the post and block the account. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "In private, think of two adults you trust, in case one can’t answer. You can keep their names to yourself.",
    "This part is up to you. Look at your own profile in private. If strangers can see your address, school or phone number, you can take it out. If someone who scares you might notice, get advice from an adult you trust first.",
    "Agree one if-then: “If someone posts my details, then I call 999 if I’m in danger. If not, I tell an adult I trust, call 101 and report the post, and I don’t hit back.” In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  ], link: { href: "/emergency", label: "Open the emergency page" } },
  talk: ["Why might someone post another person’s address when they’re angry?", "What would help someone choose an adult to tell? You can keep your own choice to yourself.", "Adult: if your teen says this has happened, stop the practice. Say “thank you for telling me, this isn’t your fault. Are you in danger right now?” If anyone is in immediate danger or someone is threatening violence, call 999 now. If not, help them call 101 and report the post. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Don’t ask your teen to show you, and don’t pass it on. If the police want a copy, ask them how to keep it. Never copy a private or sexual picture or video. Don’t reply to the person who posted it."],
}];
