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
  summary: "After this, you can say what to do first if your phone goes missing, and plan another way into your accounts before you need it.",
  practice: [
    { kind: "choice", title: "Phone gone", lead: "You left your phone on the bus. You’re at a friend’s house now. It has your messages, photos and the codes for your accounts. What do you do first?", options: [
      hmm("Ring your number from your friend’s phone", "Worth a try. But someone could open the phone before anyone answers. Tell an adult you trust now, and try to lock it."),
      no("Sign in to your accounts on the first computer you can find, to check for messages", "Your sign-in could stay on someone else’s device. Tell an adult you trust now. They can help you try to lock the phone from a device you trust."),
      hmm("Wait a day to see if someone hands it in, since buses often send things to lost property", "It might turn up. But someone could get into your accounts while you wait. Tell an adult you trust now, and try to lock it."),
      ok("Tell an adult you trust, then try to lock it from a device you trust", "Yes. If a banking app or card is on the phone, whoever the account belongs to calls the bank first. Then ask your mobile provider to block the SIM. Do this even if the lock doesn’t work. If a map shows where the phone is, don’t go there yourself."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Your phone may hold the codes that let you into your accounts. If it’s lost, you need another way in.",
      "The rule: tell an adult you trust straight away, then try to lock the phone. If you can’t lock it, get help with the bank and your mobile provider anyway. If the first adult can’t help, try another, such as a teacher.",
      "Don’t go looking for the phone on your own. If someone took it and may still be nearby, or anyone is hurt or in danger, call 999 first.",
    ] },
    { kind: "choice", title: "Getting back in", lead: "You’ve told an adult you trust, and your phone is locked. Now your account wants a code sent to the lost phone. You saved your backup codes in the Notes app, on the same phone.", options: [
      hmm("Ask your mobile provider for a new SIM, then ask the account for a new code", "That can work if the account sends codes by text. It may take time, and not every account sends codes that way. What else did you set up?"),
      no("Ask a stranger online who says they can get you back in for a small fee", "They may want your account for themselves. Don’t pay them, and never give them a password or a code. Already done it? Tell an adult you trust now. If you paid, whoever the account belongs to calls the bank first."),
      ok("Use your recovery email, or backup codes you keep away from the phone", "Yes. The point is a way in that doesn’t depend on the lost phone. If an account gives you backup codes, keep them somewhere private that you can get to without your phone. You don’t need to tell anyone where."),
    ] },
    { kind: "choice", title: "On a school trip", lead: "You’re on a school trip with no adult from home. Your phone is gone and you can’t get to your recovery email either.", options: [
      ok("Tell the trip leader now, and ask for help to lock the phone", "Yes. They can help you try to lock it, and contact your mobile provider, and the bank if money could be at risk. If the lock doesn’t work, still get that help. Getting back into your accounts can come afterwards."),
      hmm("Wait until you’re home and do nothing until then, so you don’t make it worse", "It makes sense to worry about that. But someone could use the phone while you wait. Tell the trip leader now, so they can help you lock it."),
      no("Sign in to your accounts on a friend’s phone and stay signed in so you can chat", "Your sign-in could stay on their phone. Tell the trip leader now. They can help you lock yours. If you borrow a device, don’t save your sign-in, and sign out after."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "What’s your plan if your phone goes missing? Say it, point to it or think it. Then finish: “If my phone goes missing, then I ...” Keep where your codes are to yourself.", example: ["Example: “If my phone goes missing, then I tell an adult I trust straight away and try to lock it. If I can’t lock it, I still get help. I don’t go looking for it on my own.”"] },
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
      "If there’s a private picture or video of someone, don’t open, save, screenshot, copy, download or forward it, and don’t show it to anyone. Tell an adult you trust what happened, even if you’ve already passed it on. If the first adult doesn’t help, try another, such as a teacher.",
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
      no("Do part of the dare, so that they stay to watch", "It’s hard to say no with people watching. You don’t owe anyone a dare. End the live now, then tell an adult you trust. If anyone is hurt or in danger, call 999 first."),
      ok("End the live straight away, without answering them", "Yes. You can stop at any time, with no reason and no goodbye. If anyone is hurt or in danger, call 999 first. Then tell an adult you trust. They can help you report and block the people pushing you."),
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
    "Picture this made-up room. There’s a school bag on the chair and a street sign outside the window, and someone is calling your name. What gives away who or where you are? Say it, point to it or think it.",
    "If you want to, think about a room where you might film, or look at it through your normal camera without recording. Keep what you find to yourself.",
    "Practise stopping without replying. Then think of an adult you trust. You can keep their name to yourself.",
    "Make one if-then plan: “If I’m about to go live, then I check I’m allowed, who can watch, what they’ll see and hear, and how I’ll stop.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What makes it hard to stop when people are watching?", "How would you like a friend to ask before you’re in their video?", "Adult: if your teen tells you a live went wrong, say “thanks for telling me, what would help now?” Don’t ask to see it, or any recording of it. Stop if it turns into a telling-off."],
}];

/* ---------- Ages 15 to 16 ---------- */

export const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 10,
  summary: "After this, you can tell a real job from one that wants your money or your bank account, and say what you’d do about each.",
  practice: [
    { kind: "choice", title: "A job post", lead: "You want some weekend money. You see this in a local jobs group. What do you do?", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      hmm("Scroll past it", "That’s a fair choice, and you’ve kept your money. Add one step: report the post to the group admin so others don’t pay."),
      no("Pay the £30, you get it back in a week", "Not quite. A promise to refund it doesn’t mean you’ll get it. Look at who is paying who before any work starts. If you’ve already paid, tell an adult and call your bank straight away on the number on your card. Then report it to Report Fraud on 0300 123 2040, or call 101 in Scotland."),
      ok("Don’t pay. A fee before you start is the stop sign", "Yes. You can stop there, however good the rest looks. Looking up the company is an extra check, not a reason to pay."),
      no("Look the company up on Companies House, and pay if it’s listed there", "Checking is a good habit, but being listed doesn’t prove a business is honest. They still want your money before you start. Look at that first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Part-time work from home can be real. But some “jobs” are built to take money from you, not pay you.",
      "The rule: a real job pays you. It doesn’t ask you to pay first, for a kit, training or a sign-up fee.",
      "Companies House is the official list of UK companies. It’s one check, and it works best with others. A dishonest business can be listed. A small, honest employer may not be, because some are sole traders and not companies.",
    ] },
    { kind: "choice", title: "Money arrives first", lead: "A different job, a different trick. After a short chat, a cheque for £250 is paid into your bank account. Then the “manager” messages you.", message: { from: "“Manager” (made up)", text: "That’s your first week paid early! Our supplier needs £200 of it today, please send it on. Keep the £50." }, options: [
      no("Send the £200 on to the supplier and keep the £50 for yourself", "Not quite. The £250 may be someone else’s money, and your bank may take it back from you. Look at who has really lost out here."),
      ok("Send nothing. Tell your bank who asked and why", "Yes. Being paid first, then asked to pass money on, is a known pattern."),
      no("Wait until it shows as cleared in your account, then send it", "Not quite. Cleared means the money has arrived. It doesn’t tell you whose money it is. If it came from a crime, passing it on can get your account closed, and may be against the law. Don’t send it. Tell your bank and an adult you trust."),
      hmm("Block the “manager” and leave the money where it is", "Good start. Add one step: tell your bank about the payment so they can sort it out."),
    ] },
    { kind: "choice", title: "The Saturday job", lead: "A café you know has a card in the window for Saturday help. You went in with an adult, met the owner and saw where you’d work. The owner is a sole trader, so the café isn’t on Companies House. She offers you the job and gives you a form. It shows your hours and pay, and asks for your name, sort code and account number for your wages.", options: [
      ok("Fill in the form and take the job, if you want it", "Yes. You met her, saw the place, and nobody asked you for money. Those details let her pay you. She’d never need your PIN, password or a code. If you’re still school age, she may need a permit before you start, so ask her first."),
      no("Say no, because a real job never asks for any bank details", "It’s good to be careful with them. An employer needs somewhere to pay you. Look at what she asks for, and whose money will arrive."),
      no("Say no, because every real employer is on Companies House", "Some small employers are sole traders, and they aren’t companies. Look at what you’ve seen for yourself."),
      hmm("Ask the adult to read the form with you before you fill it in", "Asking is never wrong. Look for the hours, the pay and anything you have to pay for. If it all fits, take the job."),
    ] },
    { kind: "choice", title: "A friend’s offer", lead: "The rule “don’t pay first” doesn’t fit this one, because nobody asks you to pay. Your friend says they earn £50 a week from a “payments job”. They message you.", message: { from: "Your friend (made up)", text: "My boss needs more accounts. Let them pay into yours as well. You get £20 each time, just give me your sort code and number." }, options: [
      hmm("Ask your friend who the money belongs to, and what the account is for, before you decide", "A fair question to ask. Even if your friend’s explanation sounds convincing, say no. Don’t share your account details or use your account to receive and pass on their money."),
      no("Share only your sort code and account number, and keep your card to yourself", "Not quite. Those two numbers let money be paid in. That’s fine for your own wages. Look at whose money this would be."),
      no("Try it once with a small amount", "Not quite. One payment is enough for your account to be used. Look for the question that matters: whose money is it?"),
      ok("Say no, and tell your friend why. Offer to look at the job together", "Yes. Letting money pass through your account for someone else can get it closed, and may be against the law. Tell an adult you trust, as your friend may need help. If you’ve already shared your details or had money come in, tell your bank too."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Tell the adult how the café job was different from the other three. Then finish this in your own words, and say it out loud: “If a job wants me to pay first, or to pass money on, then I ...”", example: ["Example: “If a job wants me to pay first, or to pass money on, then I stop, don’t send anything, and tell my bank and a grown-up.”"] },
    end("check your bank app’s settings together.", ["Recall: without scrolling up, name the two things that mean stop: one about paying, one about your account.", "Come back in a week and say them again, then tell someone about one job post you saw. Nothing is stored.", "Adult alongside: if they pick a wrong option, ask “what would you look at next?” and let them try again. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Bank app check", steps: [
    "Pick a day this week and an adult you trust. Open your bank app’s security settings together.",
    "Turn on payment notifications and check the app lock.",
    "Save the number on the back of your bank card in your contacts. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Next week, look at the job posts in your feed and sort them: pays you, or asks for money.",
    "Agree one if-then: “If a job asks me to pay or to pass money on, then I stop and tell my bank and a grown-up.”",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["What would a real first job ask you for, and what would it never ask for?", "If a friend told you about a job that pays into your account, what would you say?", "Adult: if your teen got one wrong, say “that one is tricky, what would you check next?” and move on. Stop if it turns into a row."],
}, {
  id: "search-yourself", title: "Search yourself", pillar: "grow", minutes: 7,
  summary: "After this, you can check what comes up when someone searches a name, change what you can on your own pages, and tell a friend privately about theirs.",
  practice: [
    { kind: "choice", title: "Your name, searched", lead: "You search your own name. The top result is a public account from when you were 12. It shows your full name, your school and a photo in uniform. What do you do first?", options: [
      hmm("Delete the whole account straight away, photos and all", "That works for this account. Add one step: search again in a few days to see what else shows up."),
      no("Post new things so the old one sinks down the page", "Not quite. New posts don’t remove old ones, and they add more for people to find. Look at the old account’s own settings instead."),
      no("Leave it, nobody scrolls back that far", "Not quite. A search takes seconds, and this one shows your school. Look at what the post shows, then change who can see it."),
      ok("Make the account private, or delete the post", "Yes. You have changed what is easy to find, and you can search again to check."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Everything public you post adds up to a picture of you. Later, colleges, employers and others might look you up.",
      "You can check what’s out there and change some of it. You can’t change everything, so what you post now matters too.",
    ] },
    { kind: "choice", title: "A tagged photo", lead: "A friend posts a photo from a party and tags you. It’s public. You don’t like how you look in it.", options: [
      ok("Remove the tag, then ask your friend to take it down", "Yes. Most friends take a photo down when you ask."),
      hmm("Remove the tag from your profile and say nothing to your friend", "That takes it off your profile. The photo is still public, so add a message asking your friend to take it down."),
      no("Do nothing, because it’s their post and their call", "Not quite. It’s their post, but you can still remove the tag and ask. Look for the tag settings in the app."),
      hmm("Report the photo to the app as something you don’t want shown", "Reporting is there if asking doesn’t work. Try a message to your friend first, as it’s quicker."),
    ] },
    { kind: "choice", title: "It’s a friend’s page", lead: "Now it’s someone else’s. Searching for fun, you find an old gaming profile of your friend. It shows their real name, their school and the road they live on.", options: [
      no("Post it in the group chat so they and everyone else see it", "Not quite. That shows it to everyone in the chat. Look for a private way to tell them."),
      ok("Message them privately and offer to help change it", "Yes. You can’t change their page, but you can help them do it."),
      hmm("Screenshot the page and send the picture to them", "Telling them is the right idea. A screenshot makes one more copy, so send the link or just say where to look."),
      no("Ignore it, it’s their page", "Not quite. You can’t edit their page, but telling them takes a minute. Look for a private message to send."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Tell the adult what someone could learn from the old account in the first case. Then finish this in your own words, and say it out loud: “If I find something about me, or a friend, that I’d rather wasn’t public, then I ...”", example: ["Example: “If I find something about me or a friend that I’d rather wasn’t public, then I change who can see it, and message my friend privately.”"] },
    end("search your name and tidy what you find.", ["Recall: without scrolling up, name two things you can do about an old post or a tag.", "Come back in a week, search your name again and see if anything has changed. Nothing is stored.", "Adult alongside: if they pick a wrong option, say what is hard about it, then ask what they’d try next. Keep it light, and let them choose what to change. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Footprint check", steps: [
    "Pick a day this week, and an adult or friend to have nearby. Search your full name in a private browser window.",
    "Change or delete anything you don’t want public. If you can’t get into an old account, look for the app’s help page and ask your adult.",
    "Review tags and who can tag you.",
    "Choose a day next week to search again and see what changed.",
    "Agree one if-then: “If I find something I’d rather wasn’t public, then I change it that day and tell a grown-up if I can’t.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What came up when you searched your name, and what would you change?", "What would you say to a friend whose old page shows where they live?", "Adult: if your teen finds something they’d rather hide, say “thanks for showing me, what would help?” Don’t ask for the details. Stop if it feels like a telling-off."],
}, {
  id: "two-step", title: "Two-step and passwords", pillar: "setup", minutes: 7,
  summary: "After this, you can set up a strong sign-in for an account and say what to do when someone asks you for a code.",
  practice: [
    { kind: "choice", title: "A leak", lead: "An email says a site you used once has had its passwords leaked. You don’t tap the link. You open the site yourself, and it says the same. You used that password for your email too. What do you do first?", options: [
      hmm("Change the password on the site that leaked", "That’s needed. Your email uses the same password, so change that one too."),
      ok("Change your email password and turn on two-step", "Yes. Email can reset the others, so it comes first."),
      no("Add a number to the end of your old password and keep going", "Not quite. Passwords with a small change are easy to guess from the old one. Look for a completely different one."),
      no("Leave it, you hardly use that site", "Not quite. The leaked password still opens your email. Look at which other accounts use it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If you use the same password everywhere, one leak opens every account.",
      "Two fixes: a different password for each account (a passkey, or a password manager that remembers them), and two-step sign-in, so a password alone isn’t enough.",
    ] },
    { kind: "choice", title: "Choosing a password", lead: "You’re making a new account. What do you pick?", options: [
      no("Your name and birth year", "Not quite. People can guess it from your profile. Look at what a stranger could find out about you."),
      no("Three random words you remember, the same on all your accounts", "Long and random is good. Using it everywhere is the problem: one leak opens them all. Look for a way to have a different one each time."),
      hmm("Three random words, with new words for each account, kept in your head", "Long and different is right. That gets hard to remember after a few accounts. What could do the remembering for you?"),
      ok("A passkey, or a long password from a password manager", "Yes. The NCSC recommends passkeys over passwords where they’re offered, and a password manager makes long passwords easy."),
    ] },
    { kind: "choice", title: "A friend asks for a code", lead: "Passwords aren’t the only thing people ask for. A text arrives with a sign-in code you didn’t ask for. Seconds later, your friend messages you.", message: { from: "Your friend (made up)", text: "omg sorry, I typed your number by mistake. Can you send me the code that just came? I’m locked out" }, options: [
      ok("Send nothing. Warn your friend another way, and tell an adult", "Yes. A code sent to your phone is for you only, even if you trust who’s asking. Their account may have been taken over, so ring them on a number you already have. Tell an adult too."),
      no("Send it, it’s your friend", "Not quite. A code opens an account, and it may not be your friend sending this. Look at who the code is really for."),
      hmm("Call your friend to check it’s really them who is asking", "Calling is never wrong. But even if it’s them, don’t pass the code on. Tell them to ask the app to send a new code to their own phone."),
      no("Send a screenshot of the text so they can read it themselves", "Not quite. A screenshot still hands over the code. Look for a way to help that doesn’t pass it on."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Explain two-step to the adult in one sentence, and say why a friend’s request for a code is still a no. Then finish: “If anyone asks me for a code or a password, even a friend, then I ...”", example: ["Example: “Even with my password, they’d need the code from my phone.”", "Example: “If anyone asks me for a code or a password, even a friend, then I don’t send it and I help them another way.”"] },
    end("turn on two-step for your email and main social app.", ["Recall: without scrolling up, say which password to change first after a leak, and why.", "Come back in a week and check you can still get into both accounts. Nothing is stored.", "Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d look at next. Keep it light. Don’t ask to see their passwords. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Lock down two accounts", steps: [
    "Pick a day this week, and an adult to sit nearby. Turn on two-step sign-in for your email.",
    "Do the same for your main social app. If you’re given backup codes, write them on paper and keep them at home.",
    "Set up a passkey where an app offers one, or try a password manager, such as the one built into the phone.",
    "Next week, check that you can still get into both accounts with the new sign-in.",
    "Agree one if-then: “If anyone asks me for a code or a password, then I say no and tell a grown-up.”",
  ] },
  talk: ["Which account would you most hate to lose, and is it locked with two-step yet?", "What would you say if a friend asked you for a code?", "Adult: if your teen says they’ve shared a code or password, say “thanks for telling me, let’s change it now.” Don’t ask whose fault it was. Stop if it gets heated."],
}, {
  id: "buying-and-selling", title: "Buying and selling online", pillar: "spot", minutes: 8,
  summary: "After this, you can keep a deal in the app, and check a payment is real before you hand anything over.",
  practice: [
    { kind: "choice", title: "A buyer", lead: "You’re selling an old pair of trainers on a marketplace app. A buyer messages you. What do you do?", message: { from: "Buyer (made up)", text: "I'll pay extra if you take payment by bank transfer instead, and message me on WhatsApp, easier" }, options: [
      no("Agree, because it’s extra money", "Not quite. Moving off the app takes away its buyer and seller help. Look at what changes if the deal leaves the app."),
      ok("Say: “I only sell through the app, sorry”", "Yes. A short answer is enough."),
      no("Keep the payment in the app, but give them your WhatsApp number to chat", "Not quite. Your number goes to someone you don’t know. Look for a way to chat inside the app."),
      hmm("Stop replying and let the message sit", "That’s a fair choice. Add one step: report the message in the app so others are warned."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Selling old clothes or buying a second-hand console is normal. Some marketplace apps are for over-18s, so check the age rule first. If you’re under it, only buy or sell with an adult, through their account, and only if the app allows that. Many problems start when someone moves the deal off the app.",
      "Many apps give some buyer or seller help when you pay through them. Outside the app, they usually can’t. The rule: payment and chat stay in the app.",
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price. The seller wants payment first, by bank transfer. What do you do?", options: [
      ok("Walk away, or pay through the app checkout", "Yes. A low price plus “pay first by transfer” is a pattern."),
      hmm("Ask for more photos of the console from the seller", "Fine to ask. Photos can be copied from elsewhere, so look at the payment method too."),
      no("Pay a small deposit by bank transfer to hold it for you", "Not quite. A deposit is still money sent outside the app, and it can be hard to get back. Look at what the app’s checkout would offer. If you’ve already sent money this way and think it was a scam, tell an adult and call your bank straight away on the number on your card. Then report it to Report Fraud on 0300 123 2040, or call 101 in Scotland."),
    ] },
    { kind: "choice", title: "A buyer in a hurry", lead: "Someone buys your old headphones through the app, at the price you asked. You open the app yourself, and the order shows as paid. Then they send this.", message: { from: "Buyer, in the app’s chat (made up)", text: "Hi! Could you post them tomorrow please? It’s for my brother’s birthday on Friday 🎂" }, options: [
      no("Cancel the sale, because anyone who rushes you is up to something", "A hurry can be a clue. Look at what they want you to do. Has anything moved off the app?"),
      hmm("Ask an adult to look at the order with you first", "Asking is never wrong. Show them that the order is paid and the chat is in the app. Then post the parcel."),
      ok("Say yes, and post them tomorrow the way the app tells you", "Yes. They paid in the app, the chat is in the app, and you checked the order yourself. Most sales are like this."),
      no("Ask them to pay a bit extra by bank transfer for the quick post", "That moves money off the app, and this time you’d be the one doing it. Look at how the app handles postage."),
    ] },
    { kind: "choice", title: "No app this time", lead: "The in-app rule doesn’t help here. Your friend is selling their old bike face to face. An adult is home with them, and the buyer is at the door. Your friend sends you the buyer’s screenshot.", message: { from: "Buyer’s screenshot (made up)", text: "Payment sent: £120 to Sam. Status: complete. Please hand over the bike." }, options: [
      ok("Say: hand it over once the £120 shows in your own bank app", "Yes. Your own account is the proof, not a picture the buyer sent."),
      no("Tell your friend it looks real, so they can hand the bike over", "Not quite. Anyone can make a screenshot like this. Look for what your friend can see in their own account."),
      hmm("Tell your friend to keep the bike inside while you both think about it", "Good: there’s no rush. The picture still won’t settle it. Where could your friend look to see if the money is there?"),
      no("Hand it over, and sort it out later if the money doesn’t arrive", "Not quite. After the bike has gone, it’s hard to get it back. Look at whether the payment is in your account first."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Tell the adult what made the birthday buyer fine and the first buyer not. Then finish this in your own words, and say it out loud: “If someone wants to move the chat or the payment off the app, then I ...”", example: ["Example: “If someone wants to move the chat or the payment off the app, then I say I only sell through the app.”"] },
    end("check the buyer and seller help on the app you use.", ["Recall: without scrolling up, say how you check a payment is real in the app, and how you check a bank transfer.", "Come back in a week and say both checks again, before your next sale. Nothing is stored.", "Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d check next. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Know your app’s help", steps: [
    "Pick a day this week and an adult you trust. Look up a marketplace app’s age rule together. If you’re under it, use the app only with an adult, through their account, and only if the app allows that. Then find what help a buyer gets for paying in the app.",
    "Agree two things with them: an amount you’ll always check together first, and that an adult is there if anyone meets you to buy or sell.",
    "If you sell through the app’s checkout, check that the order shows as paid in the app before you post the item.",
    "If a buyer pays you directly by bank transfer, check that the money has arrived in your own bank account before you hand over the item.",
    "Agree one if-then: “If anyone asks me to move a deal off the app, then I say no and tell a grown-up.”",
  ] },
  talk: ["What was the last thing you bought or sold online, and how did you pay?", "What would you say to a buyer who wants to move the chat to another app?", "Adult: if your teen says a deal went wrong, say “thank you for telling me, it isn’t your fault.” If they sent money or shared bank details, help them call the bank straight away, on the number on their card. Then report it in the app and to Report Fraud on 0300 123 2040, or call 101 in Scotland. Stop if it turns into a lecture."],
}, {
  id: "someone-posted-your-details", title: "Someone posted your details", pillar: "grow", minutes: 10,
  summary: "After this, you can say the first steps if someone posts an address, school or phone number without consent, and choose not to pass on anyone else’s.",
  practice: [
    { kind: "choice", title: "Your address, in a post", lead: "You fell out with someone over a game. Tonight they posted your address and phone number on a page that half your year follows. People are starting to comment. What do you do first?", options: [
      hmm("Report the post in the app straight away", "A good step, and you’ll need it. The post could disappear once it’s reported. What would you want to keep a note of first?"),
      no("Reply and tell them to delete it, or you’ll make them sorry", "Being angry makes sense. A reply can keep the row going, and a threat can come back on you. Who could help you with this instead?"),
      no("Ask your friends to comment under it until the person takes it down", "It’s good to have friends on your side. More comments can bring more people to the post. Think about what gets it seen by fewer people."),
      ok("Show an adult you trust, and screenshot the post", "Yes. Now someone is helping, and you have a record. Note where it was posted, when, and by which account. Then report it and block the account."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Sharing someone’s private details online without their consent is called doxxing. It’s often done to scare or punish someone. It isn’t your fault, whatever the row was about.",
      "If you’re in danger now, call 999 first. Don’t work through a list. Then tell an adult, and use the KeepWise emergency page at /emergency.",
      "First steps: tell an adult you trust. Screenshot the post, and note where and when. Report it in the app. Block the account once you’ve saved what you need.",
      "Don’t reply or hit back. Keep the screenshot for the people helping you, and don’t post it anywhere.",
    ] },
    { kind: "choice", title: "Nobody’s home yet", lead: "Another evening, another post. This one shows your school and the time you walk home. You’ve saved it and reported it, and the app says it will take a look. The adult you live with is at work until midnight. What now?", options: [
      no("Leave it there, because you’ve reported it and the app will sort it out", "You’ve done two good things. The post may still be up tomorrow, when you walk home. Who needs to know before then?"),
      ok("Call another adult you trust, and plan tomorrow’s journey", "Yes. You’ve asked the app to act on the post. A person can help with tomorrow, and with telling the school."),
      hmm("Wait up and tell the adult at home when they get in", "They do need to know. Midnight is a long time to carry this alone. Who else could you ring now?"),
      no("Post a different school and time in the comments, to throw people off", "It’s a clever idea, but it keeps the post busy, and could send people to someone else. Think about who can help you offline."),
    ] },
    { kind: "choice", title: "A friend wants payback", lead: "This time it’s your best friend’s details that were posted. Your friend is upset, and has found out where the person who did it lives.", message: { from: "Your best friend (made up)", text: "got his address 😤 post it from your account, he deserves to know how it feels" }, options: [
      ok("Say no, and offer to help report his post", "Yes. You’re on your friend’s side without doing the same thing to someone else. An address can also lead people to his family, who did nothing. Help your friend tell an adult they trust today."),
      no("Post only the name of the street, and leave off the house number", "Part of an address can be enough to find someone. What does your friend need most right now?"),
      hmm("Say you’d rather not get involved, and leave it there", "You’ve kept his address off your account. Your friend is still upset, and may post it alone. What could you offer to do instead?"),
      no("Send it to a few people you trust, so that it isn’t public", "Once it’s sent, you can’t choose where it goes next. Look for a way to help that doesn’t pass it on."),
    ] },
    { kind: "choice", title: "Someone in your year", lead: "A girl in your year finds her phone number in a comment that says “everyone spam her”. She doesn’t know what to do, so she asks you. What do you suggest?", options: [
      no("Share the comment on your story, and ask everyone to report it", "You want people to help. Sharing it shows her number to more of them. How could you help without passing it on?"),
      hmm("Report the comment yourself, then tell her it’s done", "That helps. She’ll still want a record of it, and an adult to back her up. Which first steps are missing?"),
      ok("Tell an adult with her. Save the comment, report it, then block the account", "Yes. Those are the first steps, in an order that keeps a record. You haven’t passed her number on to anyone new."),
      no("Tell her to message the person and ask what their problem is", "Wanting to know why is natural. A message can start a new row, and they have her number. What could she do without replying?"),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Tell the adult the first steps in your own words, and why you save the post before you block. Then finish: “If someone posts my details, or asks me to post someone else’s, then I ...”", example: ["Example: “If someone posts my details, then I tell an adult, save the post, report it and block. If someone asks me to post another person’s, then I say no.”"] },
    end("make a short plan before you need it.", ["Recall: without scrolling up, say the first steps in order, and one thing not to do.", "Come back in a week and say the steps again to someone else. Nothing is stored."]),
  ],
  mission: { title: "A plan before you need it", steps: [
    "Pick a day this week and an adult you trust to do this with.",
    "Agree two adults you could call, in case one can’t answer.",
    "Look at your own profiles. Take out your address, school or phone number if strangers can see them.",
    "Find the report button and the block button on the app you use most. You don’t need to press them.",
    "Agree one if-then: “If someone posts my details, then I tell an adult, save the post, report it and block, and I don’t hit back.”",
  ], link: { href: "/emergency", label: "Open the emergency page" } },
  talk: ["Why might someone post another person’s address when they’re angry?", "Which two adults would you call, and why them?", "Adult: if your teen says this has happened, say “thank you for telling me, this isn’t your fault, let’s do the first step together.” Don’t reply to the person who posted it. Stop the practice and deal with the real thing."],
}];
