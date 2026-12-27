/** Academy, ages 13 to 14 and 15 to 16. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 13 to 14 ---------- */

export const AGES_13_14: Activity[] = [{
  id: "ad-or-opinion", title: "Ad or opinion?", pillar: "spot", minutes: 9,
  summary: "After this, you can say how you’d tell if a post is paid, and what you’d check before you buy. Creators and friends can both gain from a post.",
  practice: [
    { kind: "choice", title: "A creator you like", lead: "A creator you follow posts a glowing review. You’ve liked their videos for a year. What do you make of it?", cards: [{ from: "Creator post (made up)", text: "obsessed with this skin serum, cleared my skin in 3 DAYS 😍 use my code GLOW20 #gifted" }], options: [
      hmm("Trust it, because they’ve been honest with you before and you’ve liked their videos for a year", "Being honest before counts for something. A code and #gifted still mean they gain when you buy. What else could you check?"),
      no("It works: the comments are full of happy people, and lots of them say the same thing", "Comments can be from fans, or from people who got the same code. Look at who has nothing to gain from the post."),
      ok("Probably paid or gifted: the code and #gifted are clues", "Yes. A code usually means they earn from it. That doesn’t make them a liar, and it does change how much weight to give the post."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You asked: what does this person gain? Paid posts, gifted items and codes all pay the person who posts.",
      "Creators are meant to make clear when a post is an ad, with words like “ad” or “paid partnership”. Many do. Some don’t.",
      "The rule: look for the clues, then ask what they gain. That’s your call to make, and being paid doesn’t always mean they’re lying.",
    ] },
    { kind: "choice", title: "When a friend is the source", lead: "Your close friend messages you about the same serum. You trust them. Then they add one more line.", message: { from: "Your friend (made up)", text: "my cousin sells it, get 20 quid off with my link and I get a free one 😂 order tonight?" }, options: [
      ok("Say thanks, and check what the serum really claims before you order", "Yes. You can like your friend and still check. The label on the product and reviews from people with nothing to gain tell you more than the post."),
      hmm("Order it tonight, because it saves money and your friend would get one too", "Saving money is a fair reason. Does the price mean it works? Have a look at what the product itself says first."),
      no("Say no and tell them they’re only trying to make money from you", "Your friend may just be sharing a deal. Try asking: “Is it any good, or is it just the free one?”"),
      hmm("Ask your friend if they’ve used it", "Good question. Their answer is one view. Add a view from someone with nothing to gain."),
    ] },
    { kind: "choice", title: "An ad that says so", lead: "You need a new revision notebook. A creator posts one with a clear label. You look at reviews on a shop’s own site. People there say the same: plain, and it opens flat. The price is fine for you.", cards: [{ from: "Creator post (made up)", text: "#ad This is the £4 notebook I revise with. Plain pages, and it opens flat on the desk." }], options: [
      no("Skip it, because nothing in a paid post can be true", "Paid doesn’t mean false. Look at what they claim, and at what you found when you checked."),
      ok("Buy it if you want it", "Yes. The label is clear, the claim is small, and it held up when you checked. An ad can be honest."),
      no("Buy three, because the creator uses it and it must help you get good marks", "The post says it opens flat. It doesn’t say anything about marks. What do you need it for?"),
      hmm("Wait a day before you choose", "Waiting is a good habit, and there’s no rush here. If you still need one tomorrow, your check still counts."),
    ] },
    { kind: "choice", title: "No label at all", lead: "A video from a creator has no “ad” label. They say: “Not sponsored, just my honest opinion.” The product is a sleep supplement they say “fixes your sleep”. The label rule doesn’t help here. What do you do?", options: [
      no("No label means nobody paid them, so the video is just an honest opinion", "A missing label doesn’t tell you what is behind the video. Look at the clues in the video and where the claim comes from."),
      hmm("See if they’ve posted about the same brand before, and how often", "That’s a useful clue. It doesn’t tell you if the claim is true, so you need a second check."),
      ok("Ask what they might gain, and check the sleep claim somewhere else", "Yes. An opinion is worth hearing. Check a sleep claim with a source that isn’t selling or sharing it, such as the NHS, and ask an adult or pharmacist before you take any supplement."),
      no("Ignore every creator from now on, because they’re all selling something", "Many opinions are real, and a lot of what you watch is just people enjoying things. What could help you sort the two?"),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, explain to your adult how you’d tell an ad from an opinion, in your own words. Then finish: “If a post makes me want to buy, then I ...” Adult: just listen, then ask “what would you check next?”", example: ["Example: “If a post makes me want to buy, then I look for ‘ad’ or a code, ask what they gain, and check the claim somewhere else.”"] },
    end("find three posts in your feed and sort them: ad, maybe, or not.", ["Recall: without scrolling up, name two clues that a post might be paid.", "Come back in a week and see if your sort still looks right. Nothing is stored."]),
  ],
  mission: { title: "Sort your feed", steps: [
    "Pick a day this week and a time when you and your adult are both around.",
    "Scroll your feed for five minutes. Sort what you see: clearly an ad, maybe paid, or not.",
    "Choose one post and show your adult how you checked the claim.",
    "Agree one if-then: “If a post makes me want to buy, then I wait a day and check it somewhere else.”",
  ] },
  talk: ["Which creators do you trust most, and why?", "Have you ever bought something because of a post?", "Adult: if your teen got one wrong, say “that one is tricky, what would you look at next?” and move on. Stop if it turns into a row."],
}, {
  id: "lost-phone-plan", title: "If your phone is lost", pillar: "setup", minutes: 6,
  summary: "After this, you can say your plan for getting your accounts back if your phone goes missing, and set up the way in before you need it.",
  practice: [
    { kind: "choice", title: "Phone gone", lead: "You left your phone on the bus. You’re at a friend’s house now. It has your messages, photos and the codes for your accounts. What do you do first?", options: [
      hmm("Ring your number from your friend’s phone", "Worth a try, but lock it first. Someone could open it before they answer. Then ring."),
      no("Sign in to your accounts on the first computer you can find, to check for messages", "Another person’s device can keep your sign-in. Use another device of your own, or one you trust, to find and lock the phone."),
      hmm("Wait a day to see if someone hands it in, since buses often send things to lost property", "It might turn up. In the meantime it can still open your accounts, so lock it."),
      ok("Use a device you trust to lock or find it with Find My or Find Hub, then tell your adult", "Yes. Lock first, then look for it. Then your adult can help you ring your mobile provider to block the SIM, the bank if a banking app or card is on it, and the bus company."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Your phone often holds the codes that let you into your accounts. If it’s lost, you need another way in.",
      "The rule: lock first, then get back in using a way you set up earlier. Setting it up takes about ten minutes.",
    ] },
    { kind: "choice", title: "Getting back in", lead: "Your account wants a code sent to the lost phone. You saved your backup codes in the Notes app, on the same phone.", options: [
      hmm("Order a new SIM and use the code when it arrives in the post", "That can work for texts, and tell your mobile provider too. It takes time, and not every account sends codes that way. What else did you set up?"),
      no("Ask a stranger online who says they can get you back in for a small fee", "People who offer this often want your login for themselves. Try your own recovery email or the app’s own help page."),
      ok("Use your recovery email, or a paper copy of the codes if you have one", "Yes. A way in that doesn’t depend on the lost phone is the point. Next, put your codes on paper."),
    ] },
    { kind: "choice", title: "Nobody is around", lead: "You’re on a school trip with no adult from home. Your phone is gone and you can’t get to your recovery email either.", options: [
      ok("Tell the trip leader and lock the phone from a trusted device", "Yes. You do the first step yourself and the rest can wait. Recovery isn’t a race."),
      hmm("Wait until you’re home and do nothing until then, so you don’t make it worse", "Waiting is understandable. Locking takes two minutes and stops others using it."),
      no("Sign in to your accounts on a friend’s phone and stay signed in so you can chat", "Your login can stay on their phone, and their things may mix with yours. Ask the trip leader to help you use a trusted device, and sign out after."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, tell your adult your plan if your phone goes missing, in your own words. Then finish: “If my phone goes missing, then I ...”", example: ["Example: “If my phone goes missing, then I lock it from a device I trust, tell someone, and use my backup codes from paper.”"] },
    end("set up recovery for your two main accounts.", ["Recall: name where your backup codes are kept, without looking.", "Come back next month and check your recovery email still opens. Nothing is stored."]),
  ],
  mission: { title: "Set up recovery", steps: [
    "Pick a time this week when you and your adult can both look at your accounts, and decide what your adult needs to know and what stays yours.",
    "For your two main accounts, check the recovery email and phone are ones you can get into.",
    "Write backup codes on paper and keep them at home, not on the phone.",
    "Check Find My or Find Hub is on.",
    "Agree one if-then: “If my phone goes missing, then I lock it first and use my paper codes.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["Which account would be worst to lose?", "Who would you contact first?", "Adult: if the plan has a gap, say “good find, let’s fix that one” and leave it there. Stop if it feels like a test."],
}, {
  id: "screenshot-problem", title: "The screenshot problem", pillar: "grow", minutes: 6,
  summary: "After this, you can say what you’d do before passing on someone else’s message or photo, and what you’d do if you’ve already shared one.",
  practice: [
    { kind: "choice", title: "A private message", lead: "Your friend Sam sends you a private message about falling out with Jo. A classmate hears about it and messages you.", message: { from: "Classmate (made up)", text: "send me a screenshot of what Sam said about Jo 👀" }, options: [
      no("Send it, because Sam wrote it and must have known that it could get around", "Sam wrote it for you. Where else could it end up once you send it on?"),
      hmm("Tell Sam someone is asking for it", "That helps Sam. You still need to answer your classmate."),
      ok("Say no: it was written to you", "Yes. A screenshot moves a message to people it wasn’t written for."),
      no("Send just the part that isn’t about Jo, as that bit is harmless", "A smaller piece is still Sam’s message. Say no to the whole thing."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Even disappearing messages can be screenshotted. Once something is shared on, you can’t control where it goes.",
      "The rule: ask who it was written for before you pass it on. That’s true for messages, photos and voice notes.",
      "Asking for help is different. If the words in a message worry you, show them to an adult you trust on your own phone. That isn’t spreading it. If there’s a private picture or video of someone, don’t save, screenshot, show or send it on. Tell the adult what happened instead.",
    ] },
    { kind: "choice", title: "When your close friend sends it to you", lead: "Your best friend sends you a screenshot from a group chat you’re not in.", message: { from: "Your best friend (made up)", text: "look what Alex said about you!! 😳 should I send this round?" }, options: [
      hmm("Say nothing back for now, and try to work out why Alex would say that about you", "Taking time is a good start. Your friend is still waiting to send it round. What do you want to tell them?"),
      ok("Ask your friend not to send it round, then take some time", "Yes. It’s hard to read something like this. You can talk to Alex later, in person, or with an adult."),
      no("Say yes, so that everyone in the group sees what Alex is really like", "It would feel fair in the moment. It spreads Alex’s message to more people, and it can come back on you."),
      hmm("Ask your friend how they got the screenshot", "Fair question. A next step could be to ask them not to send it on."),
    ] },
    { kind: "choice", title: "When you’ve already shared it", lead: "You posted a photo of a friend from a party on your story three hours ago. They message you.", message: { from: "Your friend (made up)", text: "can you take that down? I look awful" }, options: [
      hmm("Take it down quietly and say nothing, so that it doesn’t turn into a big thing between you", "Taking it down helps. A line like “sorry, it’s gone” helps your friend know."),
      no("Say it’s too late now, because lots of people have already seen it and it’ll be gone by tomorrow", "It’s true that some people saw it. You can still take it down and ask them not to pass it on."),
      ok("Take it down, say sorry, and ask people not to pass it on", "Yes. You can’t undo it all. You can still limit it."),
      hmm("Ask a grown-up to get it removed", "Asking is never wrong. Here you can take it down yourself first, and an adult can help if it spreads."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, explain to your adult what you’d do before sharing a message or photo that isn’t just yours. Then finish: “If a message or photo isn’t mine, then I ...”", example: ["Example: “If a message or photo isn’t mine, then I don’t pass it on unless the person who wrote or took it, and anyone in it, says yes. If it’s a private picture or video, I never pass it on, even with a yes.”"] },
    end("check who can see your stories and posts.", ["Recall: without scrolling up, say the question to ask before you pass something on.", "Come back in a week and name one time you stopped before you forwarded something. Nothing is stored."]),
  ],
  mission: { title: "Who sees your posts", steps: [
    "Pick a day this week to open privacy settings on your main app, with your adult nearby.",
    "Check who can see stories, posts and your friends list.",
    "Remove any followers you don’t actually know.",
    "Agree one if-then: “If someone sends me a photo, video or message that isn’t theirs, then I don’t pass it round. If it worries me, I tell an adult I trust.”",
  ], link: { href: "/guides/instagram-teen-accounts", label: "Open the Instagram guide" } },
  talk: ["Has a screenshot ever caused trouble at school?", "What would you do if a photo of you was shared without asking?", "Adult: if your teen says they’ve shared something, say “thanks for telling me, what would help now?” Don’t press for names straight away. Stop if it gets heated."],
}, {
  id: "why-this-feed", title: "Why am I seeing this?", pillar: "grow", minutes: 6,
  summary: "After this, you can say why your feed shows what it does and name two things you can do to change it.",
  practice: [
    { kind: "choice", title: "Your feed changes", lead: "After a few clips of one game, your feed is nearly all that game, and your evenings vanish into it. What do you do?", options: [
      hmm("Keep scrolling and wait, because it’ll probably change by itself soon", "It might. The feed learns from what you watch, so if you keep watching the same clips, it may keep sending them. What could you do to show it something new?"),
      ok("Use “not interested”, and follow more of what you like", "Yes. You steer it with what you do."),
      hmm("Delete the app", "That’s one choice and it’s yours to make. It also drops the parts you like. A smaller step may do the job."),
      ok("Set your own timer for the evenings", "Yes. A limit you choose is easier to keep than one set for you."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Apps notice what you watch, pause on and share, then show you more of it. That can be great for hobbies.",
      "The rule: what you do teaches the feed. You can steer it, and you can set the limit yourself.",
    ] },
    { kind: "choice", title: "A creator you like", lead: "A creator you like starts posting angry videos about people they’ve fallen out with. Your feed fills with more. You notice you feel wound up after.", options: [
      hmm("Unfollow the creator", "A fair choice. The feed may keep suggesting the same kind of video, so check other things as well."),
      no("Comment to argue with them, so they know you disagree and others can see it", "On many apps, comments and replies can count as interest, so the feed may show you more. Look for a way to tell it you want less."),
      ok("Use “not interested” on the ones that wind you up, even from someone you like", "Yes. How a feed makes you feel is a good clue, and you can tell it so."),
      hmm("Watch to the end to see what they say", "Curiosity is normal. On many apps, finishing a video can tell the feed you want more. Is that what you want?"),
    ] },
    { kind: "choice", title: "When the tools don’t work", lead: "You’ve pressed “not interested” a few times and the same videos keep coming. The rule alone isn’t enough. What next?", options: [
      no("Give up, because the app decides everything you see anyway", "The app has a lot of say, but it doesn’t have all of it. Look in settings for a reset."),
      ok("Try a reset, search for what you want, take a break", "Yes. Several small steps can work where one doesn’t. Not every app has a reset, so look in the settings first."),
      hmm("Keep pressing “not interested” every time one comes up, however long it takes", "It can help over time. Add a second step to speed it up."),
      hmm("Ask a friend how they sort theirs", "A friend’s tips may help. Settings differ between apps, so check yours too."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, explain to your adult why your feed shows what it does, and one way you can change it. Then finish: “If my feed starts to take over, then I ...”", example: ["Example: “If my feed starts to take over, then I use not interested, reset it or set a timer.”"] },
    end("tidy your feed for ten minutes.", ["Recall: without scrolling up, name two things you can do to change your feed.", "Come back in a week and check whether your feed looks different. Nothing is stored."]),
  ],
  mission: { title: "Tidy the feed", steps: [
    "Pick a time this week. Your adult can sit with you or stay nearby, your choice.",
    "Find the “not interested” or “show less” option on your main app.",
    "Use it on three things you don’t want more of, and follow two accounts for something you love.",
    "Agree one if-then: “If my feed starts to take over, then I steer it and set my own timer.”",
  ], link: { href: "/guides/tiktok-family-pairing", label: "Open the TikTok guide" } },
  talk: ["What does your feed think you like? Is it right?", "How do you feel after an hour of scrolling?", "Adult: if your teen says it’s fine, say “good, I’m glad” and let it go. Stop if it turns into a lecture."],
}, {
  id: "going-live", title: "Before you go live", pillar: "grow", minutes: 9,
  summary: "After this, you can check three things before you go live: who can watch, what they can see and hear, and how you’ll stop.",
  practice: [
    { kind: "choice", title: "Ten seconds to go", lead: "You want to go live from your bedroom and play a new song. The app says “Who can watch: everyone”. Your school hoodie hangs behind you. Through the window you can see the street sign. What do you do first?", options: [
      no("Start now, and fix things if someone in the comments points them out", "By then people have seen it, and some may have recorded it. What could you change before you press the button?"),
      ok("Change it to friends you know, then turn the camera to a plain wall", "Yes. You set who can watch and what they can see. Next, think about how you’ll stop."),
      hmm("Move the hoodie out of shot, then start", "That’s one clue gone. Look again at the window, and at who can watch."),
      no("Put a filter on your face so that nobody knows it’s you", "A filter changes your face. The hoodie and the street sign still say where you are. Look past yourself at the room."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Live means people see it as it happens. You can’t check it first, and viewers can record it and share it without asking.",
      "First, check the app’s age rule. You must be 18 or over for TikTok LIVE, and Instagram needs a parent’s permission if you’re under 16.",
      "The rule is three checks. Who can watch? What can they see and hear? How will I stop?",
      "Sound counts too. Someone calling your name, or a station announcement, can give away who or where you are.",
      "Check that the app isn’t sharing your location.",
    ] },
    { kind: "choice", title: "The comments turn", lead: "You’re live, and it’s going well. Then three people start to push you. You feel silly saying no with everyone watching.", cards: [{ from: "Comments on your live (made up)", text: "boring 😴 climb on the wardrobe and jump off or we’re all leaving" }], options: [
      hmm("Ignore them and carry on with your song", "You don’t owe them an answer. If they keep going, what else could you do? Think about your third check."),
      no("Do a smaller jump from the bed, so that they stop asking and stay to watch", "It’s hard to say no with people watching. A small yes often brings a bigger ask. You choose what happens on your live."),
      ok("Say “no, not doing that”, and end the live if they don’t stop", "Yes. You can stop at any time, with no reason and no goodbye. Block and report the people pushing you, and tell an adult you trust."),
      no("Say something nasty back, so that the others can see you’re not scared of them", "It’s normal to be angry. A row can keep them there, and someone may be recording. What would get you out of it?"),
    ] },
    { kind: "choice", title: "Someone walks in", lead: "You’re live at your friend Priya’s house. Only people you both know can watch. Priya walks in with wet hair and says, “Wait, am I on this?” Your settings are right, but there’s a new problem. What do you do?", options: [
      ok("Turn the camera away, then ask her", "Yes. She didn’t agree to be on it, so take her out of shot before you talk. If she says no, keep her out or stop."),
      no("Tell her it’s fine, because only friends are watching and it’ll be over soon", "You picked those viewers. She didn’t. One of them could record it too. What does she want?"),
      hmm("Ask her if she minds while you keep filming", "Asking is right. She’s still on screen while she thinks about it. What could you do with the camera first?"),
      no("Carry on, then say sorry to her when it’s finished", "A sorry helps, but it can’t take back what people saw or recorded. What could you do right now?"),
    ] },
    { kind: "choice", title: "Friday’s song", lead: "It’s Friday. The app lets people your age go live, and your parent or carer has said yes. Six friends you know in real life want to hear your song. You check the list, and it’s only them. The wall behind you is plain. Everyone at home knows you’ll be live. You know where the stop button is. What do you do?", options: [
      no("Don’t do it. Going live is always a bad idea, even with friends", "Live can be fun, and you’ve done your checks. Go through the three again. Is anything missing?"),
      hmm("Ask an adult to look at your set-up first", "Asking is never wrong. Tell them your three checks. If they’re happy too, enjoy it."),
      no("Change it to everyone just before you start, so that more people can hear the song", "That undoes your first check. More viewers means more people you don’t know. Who did you plan this for?"),
      ok("Go live, and stop when you planned to", "Yes. You know who can watch, what they’ll see and hear, and how to stop. A friend could still record it, so play what you’d be happy for them to keep."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, tell your adult the three checks in your own words, and why each one matters. Then finish: “If I’m about to go live, then I ...” Adult: just listen, then ask “how would you stop?”", example: ["Example: “If I’m about to go live, then I check who can watch, look and listen round the room, and find the stop button.”"] },
    end("practise the three checks with your camera, without going live.", ["Recall: without scrolling up, name the three checks.", "Come back in a week and say the three checks again before you look. Nothing is stored."]),
  ],
  mission: { title: "A practice run, not live", steps: [
    "Pick a day this week and an adult or friend to do this with. You don’t need to go live, or have an app that does it.",
    "Open your normal camera where you might film. Look at the screen together and name everything that shows who or where you are.",
    "Close your eyes for thirty seconds. Name what someone could hear.",
    "Agree what you’ll say if a comment pushes you, such as “no, not doing that”. Then agree who you’d tell.",
    "Agree one if-then: “If I’m about to go live, then I check who can watch, what they’ll see and hear, and how I’ll stop.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What makes it hard to stop when people are watching?", "How would you like a friend to ask before you’re in their video?", "Adult: if your teen tells you a live went wrong, say “thanks for telling me, what would help now?” Don’t ask to see it, or any recording of it. Stop if it turns into a telling-off."],
}];

/* ---------- Ages 15 to 16 ---------- */

export const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 10,
  summary: "After this, you can spot three warning signs in a job offer: pay us first, let us use your account, or pass money on. You can also say what you’d do about each.",
  practice: [
    { kind: "choice", title: "A job post", lead: "You want some weekend money. You see this in a local jobs group. What do you do?", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      ok("Don’t pay. A fee before you start is the stop sign", "Yes. You can stop there, however good the rest looks. If you’ve already paid for a job like this, call your bank now, on the number on your card, and tell an adult you trust."),
      no("Pay the £30, you get it back in a week", "Not quite. A promise to refund it doesn’t mean you’ll get it. If you’ve already paid for a job like this, call your bank now, on the number on your card, and tell an adult you trust."),
      ok("Scroll past it", "Yes. You’ve kept your money, and that’s enough. You can report the post to the group admin if you want to. If you’ve already paid for a job like this, call your bank now, on the number on your card, and tell an adult you trust."),
      no("Look the company up on Companies House, and pay if it’s listed there", "Checking is a good habit, but being listed doesn’t prove a business is honest. They still want your money before you start. If you’ve already paid, call your bank now, on the number on your card, and tell an adult you trust."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Part-time work from home can be real. But some “jobs” are built to take your money or use your bank account.",
      "Stop if a job asks you to pay first, let someone use your account, or pass money on for someone else. Being paid doesn’t prove that a job is real.",
      "Companies House is the official list of UK companies. It’s one check, and it can’t settle it alone. A dishonest business can be listed. A small, honest employer may not be, because some are sole traders and not companies.",
      "If you’ve paid, shared bank details or had money come in, call your bank now. Then tell an adult you trust. That can be a teacher or someone else outside your home. If you’ve been tricked, you still deserve help.",
    ] },
    { kind: "choice", title: "Money arrives first", lead: "A different job, a different trick. After a short chat, a cheque for £250 is paid into your bank account. Then the “manager” messages you.", message: { from: "“Manager” (made up)", text: "That’s your first week paid early! Our supplier needs £200 of it today, please send it on. Keep the £50." }, options: [
      no("Send the £200 on to the supplier and keep the £50 for yourself", "Not quite. The cheque may be no good, or the money may be stolen. Then you’re the one who moved it. If you’ve already sent some on, stop now. Call your bank and tell an adult you trust."),
      ok("Send nothing. Call your bank and tell them who asked and why", "Yes. Someone may want to use your account to hide where money came from, so it looks as if you moved it. Don’t spend it or send it on. Stop replying, and tell an adult you trust. If you’ve already sent some, you can still get help from your bank."),
      no("Wait until it shows as cleared in your account, then send it", "Not quite. Cleared doesn’t tell you whose money it is. If it came from a crime, passing it on can get your account closed, and may be against the law. If you’ve already sent some, stop now. Call your bank and tell an adult you trust."),
      hmm("Block the “manager” and leave the money where it is", "Good start. The money is still in your account, so call your bank now and tell them what happened. Tell an adult you trust too."),
    ] },
    { kind: "choice", title: "The Saturday job", lead: "A café you know has a card in the window for Saturday help. You went in with an adult, met the owner and saw where you’d work. The owner is a sole trader, so the café isn’t on Companies House. She offers you the job and gives you a form. It shows your hours and pay, and asks for your name, sort code and account number for your wages.", options: [
      ok("Check the form with an adult you trust, then take the job if you want it", "Yes. You met her, saw the place, and she hasn’t asked you for money. Check the hours and the pay. If you’re still school age, ask her if she needs a permit for you. Those bank details let her pay you. She never needs your PIN, password or a code."),
      no("Say no, because a real job never asks for any bank details", "You can say no to any job. It’s good to be careful with bank details too. But an employer needs somewhere to pay your wages. Look at what she asks for, and what she leaves out."),
      no("Say no, because every real employer is on Companies House", "You can say no to any job. But some small employers are sole traders, and they aren’t companies. Look at what you’ve seen for yourself."),
      ok("Tell her you’d like some time to think about it", "Yes. You can take your time, ask questions or say no. If you decide you want it, check the hours, the pay and the form with an adult you trust first."),
    ] },
    { kind: "choice", title: "A friend’s offer", lead: "Nobody asks you to pay first this time. Your friend says they earn £50 a week from a “payments job”. They message you.", message: { from: "Your friend (made up)", text: "My boss needs more accounts. Let them pay into yours as well. You get £20 each time, just give me your sort code and number." }, options: [
      hmm("Ask your friend who the money belongs to, and what the account is for, before you decide", "You don’t need to find out. Even if your friend’s explanation sounds convincing, say no. Don’t share your account details or use your account to receive and pass on their money. If you already have, call your bank now and tell an adult you trust."),
      no("Share only your sort code and account number, and keep your card to yourself", "Not quite. Those two numbers let people pay money in. That’s fine for your own wages. This is someone else’s money, and it would look like yours. If you’ve already shared them, call your bank now and tell an adult you trust."),
      no("Try it once with a small amount", "Not quite. One payment is enough for your account to be used to move someone else’s money. If money has already come in, don’t spend it or send it on. Call your bank now and tell an adult you trust."),
      ok("Say no, share nothing, and tell an adult you trust", "Yes. Letting someone else’s money go through your account can get it closed, and may be against the law. Your friend may need help too, and you don’t have to sort it out alone. If you’ve already shared details or had money come in, call your bank now. You can still get help."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "How was the café job different from the other three? Then finish this in your own words: “If a job wants me to pay first, lend my account or pass money on, then I ...” Say it, point to it or think it.", example: ["Example: “If a job wants me to pay first, lend my account or pass money on, then I stop, send nothing, and tell my bank and an adult I trust.”"] },
    end("sort four made-up job offers.", ["Recall: without scrolling up, think of the three things that mean stop. Why might someone want money to go through your account?", "Come back in a week and see if you still remember them. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, ask “what would you look at next?” and let them try again. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Sort the job offers", steps: [
    "Choose an adult you trust to try this with. You don’t need a bank app or a real job post.",
    "Read these made-up offers. “Shop work, paid by the hour.” “Pay £25 for your training first.” “Get £20 each time we use your account.” “Great pay, message us for details.”",
    "Sort them: ordinary wages, wants money first, wants to use my account, or can’t tell yet. If you can’t tell, send no money and no bank details.",
    "Know where to find your bank’s number: it’s on your bank card. You can also dial 159 yourself, if your bank takes part. If a call says it’s from 159, hang up.",
    "This part is up to you. If you have a bank app, look at it in private. Check that it locks, and whether alerts show your money on a locked phone. Keep your PIN, codes and balance to yourself. Leave it if someone who worries you could notice a change.",
    "Agree one if-then: “If a job asks me to pay first, lend my account or pass money on, then I stop and tell my bank and an adult I trust.”",
  ], link: { href: "/first-hour", label: "Already paid or shared details? See the first steps after a scam" } },
  talk: ["What would a real first job ask you for, and what would it never ask for?", "What would you say if a friend wanted someone else’s money paid into your account?", "Adult: if your teen got one wrong, say “that one is tricky, what would you check next?” and move on. Stop if it turns into a row. If they’ve paid, shared bank details or moved money, stop the practice and thank them for telling you. Help them call their bank now, on the number on their card. Then report it: Report Fraud on 0300 123 2040 in England and Wales, or the police on 101 in Scotland and Northern Ireland. If anyone is threatening them, call 101, or 999 if they’re in immediate danger."],
}, {
  id: "search-yourself", title: "Search yourself", pillar: "grow", minutes: 7,
  summary: "After this, you can say what a public page gives away, choose what to change on your own pages, and tell a friend privately about theirs.",
  practice: [
    { kind: "choice", title: "Your name, searched", lead: "This is made up, so you don’t need to search for anything. You search your own name. The top result is a public account from when you were 12. It shows your full name, your school and a photo in uniform. What do you do first?", options: [
      hmm("Delete the whole account straight away, photos and all", "You can do that. Check first whether you’d miss anything, because you may not get it back. What could you take out or hide without losing the rest?"),
      no("Post new things so the old one sinks down the page", "Not quite. New posts don’t remove old ones, and they add more for people to find. Look at the old account’s own settings instead."),
      no("Leave it, nobody scrolls back that far", "Not quite. It was the top result, and it shows your school. Look at which parts are public, then change who can see them."),
      ok("Check which parts are public, then take out your school and the photo, or make the account private", "Yes. Look at the profile as well as the posts. Check again another day to see what still shows. You don’t have to delete the whole account."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Public posts and profiles can tell other people things about you, such as your school or where you go.",
      "You can check what’s out there and change some of it. You may not be able to change everything, so what you post now matters too.",
      "If you find a threat, your address or something that upsets you, stop. Don’t copy it. Tell an adult you trust, such as a teacher. You can tell them what happened. You don’t have to show them.",
    ] },
    { kind: "choice", title: "A tagged photo", lead: "A friend posts a photo from a party and tags you. It’s public. You don’t like how you look in it.", options: [
      ok("Remove the tag, then ask your friend to take it down", "Yes. You’re in the photo, so you have a say. If they don’t take it down, you can report it in the app or ask an adult you trust for help."),
      hmm("Remove the tag from your profile and say nothing to your friend", "That’s enough if it’s all you want. The photo may still be public. If you want it gone, you can ask your friend, report it, or ask an adult you trust for help."),
      no("Do nothing, because it’s their post and their call", "Not quite. It’s their post, but you’re in it, so you have a say. You can ask them to take it down, report it, or ask an adult you trust for help."),
      ok("Report the photo to the app as something you don’t want shown", "Yes. You don’t have to ask your friend first, especially if they worry you. An adult you trust can help you report it."),
    ] },
    { kind: "choice", title: "It’s a friend’s page", lead: "Now it’s someone else’s. While you’re looking for a game, you come across an old public profile of your friend’s. It shows their real name, their school and the road they live on.", options: [
      no("Post it in the group chat so they and everyone else see it", "Not quite. That shows it to everyone in the chat. Look for a private way to tell them."),
      ok("Tell them privately where to look, and offer to help", "Yes. It’s their page, so they choose what to change. You don’t need to send a link or a copy."),
      no("Screenshot the page and send the picture to them", "Telling them is the right idea. But a screenshot makes one more copy of where they live. Just tell them where to look, with no picture and no link."),
      no("Ignore it, it’s their page", "Not quite. You can’t edit their page, but they may not know it’s there. Look for a private way to tell them."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What could someone learn from the old account in the first case? Then finish this in your own words: “If I find something about me, or a friend, that shouldn’t be public, then I ...” Say it, point to it or think it.", example: ["Example: “If it’s about me, then I change who can see it. If it’s about my friend, then I tell them privately where to look, without sending a copy.”"] },
    end("tidy a made-up profile.", ["Recall: without scrolling up, think of two things you can do about an old post or a tag.", "Come back in a week and see if you still remember them. You don’t have to search your own name. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, say what is hard about it, then ask what they’d try next. Keep it light. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Footprint check", steps: [
    "Choose an adult you trust to try this with. You don’t need to search for anything real.",
    "Read this made-up public profile: “Alex Reed, 15. Hill Street School. Football at Park Road every Tuesday at 6. Photo: me in uniform outside number 12.” Find what a stranger could learn.",
    "Choose what Alex could take out, and what Alex could show to friends only.",
    "This part is up to you. You can search your own name, in private. A private window doesn’t hide what you do from everyone. If you find a threat, your address or something upsetting, stop and tell an adult you trust. You don’t have to show anyone.",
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
      ok("Change your email password and turn on two-step", "Yes. Your email can be used to reset other accounts, so here it comes first. Next, change the password on the site that leaked, and anywhere else you used it. Use a different one each time."),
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
      ok("Send nothing. Check your own account, and tell an adult you trust", "Yes. Someone may be trying to get into your account, so open the app yourself and check it. If you’ve already sent a code, change your password now and sign out other devices. If it was a bank code, call your bank first."),
      no("Send it, it’s your friend", "Not quite. The code could let someone into your account, and it may not be your friend asking. If you’ve already sent one, open the app yourself, change your password now and sign out other devices. If it was a bank code, call your bank first. An adult you trust can help."),
      hmm("Call your friend to check it’s really them who is asking", "You can ring them on a number you already have. But even if it’s them, don’t pass the code on. They can use the app’s own help to get back in. What should you check on your own account?"),
      no("Send a screenshot of the text so they can read it themselves", "Not quite. A screenshot still hands over the code. If you’ve already sent one, open the app yourself, change your password now and sign out other devices. If it was a bank code, call your bank first. An adult you trust can help."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What does two-step sign-in add, and why is a friend’s request for a code still a no? Then finish: “If anyone asks me for a code or a password, even a friend, then I ...” Say it, point to it or think it.", example: ["Example: “Even with my password, they’d need the code from my phone.”", "Example: “If anyone asks me for a code or a password, even a friend, then I don’t send it. I check my own account and tell an adult I trust.”"] },
    end("plan a strong sign-in for a made-up account.", ["Recall: without scrolling up, think back to the leak. Which accounts needed a new password, and which came first?", "Come back in a week and see if you still remember what to do when someone asks for a code. Your practice answers aren’t saved.", "Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d look at next. Keep it light. Don’t ask to see their passwords. Stop if it gets long, and carry on another day."]),
  ],
  mission: { title: "Plan a strong sign-in", steps: [
    "Choose an adult you trust to try this with. Use a made-up email account that belongs to Sam. You don’t need to open a real one.",
    "Plan Sam’s sign-in: a passkey, or a new strong password. Then two-step sign-in. Then a way back in if Sam’s phone is lost.",
    "Sam gets backup codes. Choose what matters about where Sam keeps them: private, and easy to reach without the phone.",
    "This part is up to you. If you want to set up your own account, do it in private, on a device you control. Search the security settings for “two-step verification” or “two-factor authentication”. Keep your passwords and codes to yourself, and check you can sign in before you finish.",
    "If someone who worries you can get into your account or phone, get help from an adult you trust before you change anything.",
    "Agree one if-then: “If anyone asks me for a code or a password, then I say no and tell an adult I trust.”",
  ] },
  talk: ["Why might someone’s email account matter more than their other accounts?", "What would you say if a friend asked you for a code?", "Adult: if your teen says they’ve shared a code or password, say “thanks for telling me, let’s sort it now.” If it was for a bank, help them call the bank first. Otherwise, help them open the real app, change the password there and anywhere else they used it, and sign out other devices. Look away while they type. If they’re locked out, use the app’s own help page. Don’t ask whose fault it was. Stop if it gets heated."],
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
      "If you’ve already sent money and think it was a scam, whoever the account belongs to should call the bank now, using the number on their card. If you’ve already sent the item, tell the app now. Tell an adult you trust too. That can be a teacher or someone else outside your home.",
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price. The seller wants payment first, by bank transfer. What do you do?", options: [
      ok("Walk away, and don’t send any money", "Yes. A very low price and “pay first by transfer” are both warning signs. You can report the listing in the app. If you’ve already sent money this way, whoever the account belongs to should call the bank now, using the number on their card. Tell an adult you trust too."),
      hmm("Ask for more photos of the console from the seller", "You can ask, but photos can be copied from elsewhere. They don’t prove the console is there. Look at how the seller wants to be paid."),
      no("Pay a small deposit by bank transfer to hold it for you", "Not quite. A deposit is still money sent outside the app, and it can be hard to get back. If you’ve already sent one, whoever the account belongs to should call the bank now, using the number on their card. Tell an adult you trust too."),
    ] },
    { kind: "choice", title: "A buyer in a hurry", lead: "Someone buys your old headphones through the app, at the price you asked. You open the app yourself, and the order shows as paid. Then they send this.", message: { from: "Buyer, in the app’s chat (made up)", text: "Hi! Could you post them tomorrow please? It’s for my brother’s birthday on Friday 🎂" }, options: [
      no("Cancel the sale, because anyone who rushes you is up to something", "You can stop a sale that worries you. A hurry can be a clue, but it isn’t proof. Look at what they want you to do. Has anything moved off the app?"),
      ok("Ask an adult you trust to go over it with you first", "Yes. It’s always fine to ask. Tell them the order shows as paid and the chat is in the app. If you’re both happy, post the parcel the way the app tells you."),
      ok("Say yes, and post them tomorrow the way the app tells you", "Yes. You checked the paid order yourself, and the buyer hasn’t asked you to leave the app. Follow the app’s steps for posting."),
      no("Ask them to pay a bit extra by bank transfer for the quick post", "That moves money off the app, and this time you’d be the one doing it. Look at how the app handles postage."),
    ] },
    { kind: "choice", title: "No app this time", lead: "This sale didn’t start on an app, so the in-app rule doesn’t help. Your friend Sam is selling an old bike. An adult Sam trusts has set up the collection and is dealing with the buyer. The buyer holds up a screenshot. Sam messages to tell you what it says.", message: { from: "Buyer’s screenshot (made up)", text: "Payment sent: £120 to Sam. Status: complete. Please hand over the bike." }, options: [
      ok("Say: keep the bike until you’ve checked your own bank account", "Yes. A buyer’s picture doesn’t show that the money has arrived. Sam looks in private. If anything still seems wrong, they can stop the sale and ask the bank."),
      no("Tell your friend it looks real, so they can hand the bike over", "Not quite. A screenshot like this can be faked. Look for what Sam can see in their own account."),
      ok("Tell your friend to keep the bike inside while you both think about it", "Yes. There’s no rush, and Sam can say no to the sale. The picture won’t settle it, so Sam can check their own bank account in private. If the buyer threatens anyone, call 999."),
      no("Hand it over, and sort it out later if the money doesn’t arrive", "Not quite. After the bike has gone, it’s hard to get it back. Look at whether the money is in Sam’s account first. If something like this has already happened to you, tell an adult you trust now."),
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
  talk: ["How could someone check that a payment has really arrived?", "What would you say to a buyer who wants to move the chat to another app?", "Adult: if your teen says a deal went wrong, say “thank you for telling me, it isn’t your fault.” If money or bank details have gone, whoever the account belongs to should call the bank now, using the number on their card. If they’ve sent the item, tell the app, and ask the delivery company if it can be stopped. Then report it: Report Fraud on 0300 123 2040 in England and Wales, or the police on 101 in Scotland and Northern Ireland. Stop if it turns into a lecture."],
}, {
  id: "someone-posted-your-details", title: "Someone posted your details", pillar: "grow", minutes: 10,
  summary: "After this, you can say what comes first if someone posts an address, school or phone number without consent, and choose not to pass on anyone else’s.",
  practice: [
    { kind: "choice", title: "Your address, in a post", lead: "If someone is coming to your home, is nearby or is threatening violence, call 999 first. In this made-up case, nobody is. You fell out with someone over a game. Tonight they posted your address and phone number on a page that half your year follows. People are starting to comment. What do you do first?", options: [
      hmm("Report the post in the app straight away", "A good step, and you can do it without saving a copy. The app may take time, and you don’t have to handle this alone. Who could help you tonight?"),
      no("Reply and tell them to delete it, or you’ll make them sorry", "Being angry makes sense. A reply can keep the row going, and a threat can come back on you. Who could help you with this instead?"),
      no("Ask your friends to comment under it until the person takes it down", "It’s good to have friends on your side. More comments can bring more people to the post. Who could help you get it taken down?"),
      ok("Tell an adult you trust, then report the post", "Yes. You can tell them what happened. You don’t have to show them. They can help you call the police on 101 and report the post in the app. You don’t need a copy to report it. If someone is coming, nearby or threatening violence, call 999 first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. That comes before everything else here.",
      "If not, tell an adult you trust, call the police on 101, and report the post in the app. Then you can block the account.",
      "Don’t copy the post or pass it on. You can report it without saving anything. If it’s easy, note the account name and when you saw it. Don’t reply or hit back.",
      "If you’re afraid of someone at home or school, tell a different adult you trust. Don’t tell the person you’re afraid of. You can also call Childline free, any time, on 0800 1111.",
      "Sharing someone’s private details online without their consent is called doxxing. It’s often done to scare or punish someone. It isn’t your fault, whatever the row was about.",
    ] },
    { kind: "choice", title: "Nobody’s home yet", lead: "Another evening, another made-up post. This one shows your school and the time you walk home. Nobody is threatening violence. You’ve reported it, and the app says it will take a look. The adult you live with is at work until midnight. What now?", options: [
      no("Leave it there, because you’ve reported it and the app will sort it out", "Reporting it was a good step. The post may still be up tomorrow, when you walk home. Which adult you trust could help you now?"),
      ok("Call another adult you trust, and plan tomorrow’s journey", "Yes. They can help you call the police on 101, tell the school and plan tomorrow. If nobody answers, call Childline free on 0800 1111. If someone is threatening violence, call 999 first."),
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
      ok("Offer to go with her to an adult she trusts, and help her report it and block the account", "Yes. She isn’t alone with it, and you don’t need a copy of her number. If there are threats, or the messages keep coming, call the police on 101. If she’s in immediate danger, call 999 first."),
      no("Tell her to message the person and ask what their problem is", "Wanting to know why is natural. A message can start a new row, and they have her number. What could she do without replying?"),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What comes first if someone is in danger? What comes next if nobody is? Then finish: “If someone posts my details, or asks me to post someone else’s, then I ...” Say it, point to it or think it.", example: ["Example: “If I’m in danger, then I call 999. If not, I tell an adult I trust, call 101 and report the post. If someone asks me to post another person’s details, then I say no.”"] },
    end("make a plan for a made-up case.", ["Recall: without scrolling up, think of what comes first, what comes next, and one thing not to do.", "Come back in a week and see if you still remember the steps. Your practice answers aren’t saved."]),
  ],
  mission: { title: "A plan before you need it", steps: [
    "Choose an adult you trust to try this with. You don’t have to tell them who you’d go to for help.",
    "Read this made-up case: someone posts Sam’s address, and Sam is afraid of someone at home.",
    "Plan what Sam could do: call 999 if anyone is in danger. If not, tell a different adult Sam trusts, call 101, report the post and block the account.",
    "In private, think of two adults you trust, in case one can’t answer. You can keep their names to yourself.",
    "This part is up to you. Look at your own profile in private. If strangers can see your address, school or phone number, you can take it out. If someone who scares you might notice, get advice from an adult you trust first.",
    "Agree one if-then: “If someone posts my details, then I call 999 if I’m in danger. If not, I tell an adult I trust, call 101 and report the post, and I don’t hit back.”",
  ], link: { href: "/emergency", label: "Open the emergency page" } },
  talk: ["Why might someone post another person’s address when they’re angry?", "What would help someone choose an adult to tell? You can keep your own choice to yourself.", "Adult: if your teen says this has happened, stop the practice. Say “thank you for telling me, this isn’t your fault. Are you in danger right now?” If anyone is in immediate danger, call 999 now. If not, help them call 101 and report the post. Don’t ask to see it, and don’t copy it. Don’t reply to the person who posted it."],
}];
