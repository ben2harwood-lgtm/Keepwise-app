/** Academy, ages 13 to 14 and 15 to 16. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 13 to 14 ---------- */

export const AGES_13_14: Activity[] = [{
  id: "ad-or-opinion", title: "Ad or opinion?", pillar: "spot", minutes: 12,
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
    { kind: "choice", title: "No label at all", lead: "A video from a creator has no “ad” label. They say: “Not sponsored, just my honest opinion.” The product is a sleep supplement they say “fixes your sleep”. The label rule doesn’t help here. What do you do?", options: [
      no("No label means nobody paid them, so the video is just an honest opinion", "A missing label doesn’t tell you what is behind the video. Look at the clues in the video and where the claim comes from."),
      hmm("See if they’ve posted about the same brand before, and how often", "That’s a useful clue. It doesn’t tell you if the claim is true, so you need a second check."),
      ok("Treat it as an opinion, ask what they gain, and check the claim somewhere that isn’t them", "Yes. An opinion is worth hearing. A claim about sleep needs a source that isn’t the person selling or sharing it, such as the NHS."),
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
  id: "lost-phone-plan", title: "If your phone is lost", pillar: "setup", minutes: 12,
  summary: "After this, you can say your plan for getting your accounts back if your phone goes missing, and set up the way in before you need it.",
  practice: [
    { kind: "choice", title: "Phone gone", lead: "You left your phone on the bus. You’re at a friend’s house now. It has your messages, photos and the codes for your accounts. What do you do first?", options: [
      hmm("Ring your number from your friend’s phone", "Worth a try, but lock it first. Someone could open it before they answer. Then ring."),
      no("Sign in to your accounts on the first computer you can find, to check for messages", "Another person’s device can keep your sign-in. Use your own settings or a device you trust to find and lock the phone."),
      hmm("Wait a day to see if someone hands it in, since buses often send things to lost property", "It might turn up. In the meantime it can still open your accounts, so lock it."),
      ok("Use a device you trust to lock or find it with Find My or Find Hub, then tell your adult", "Yes. Lock first, then look for it."),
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
  id: "screenshot-problem", title: "The screenshot problem", pillar: "grow", minutes: 12,
  summary: "After this, you can say what you’d do before passing on someone else’s message or photo, and what you’d do if you’ve already shared one.",
  practice: [
    { kind: "choice", title: "A private message", lead: "A friend sends you a private message about a falling-out. A classmate hears about it and messages you.", message: { from: "Classmate (made up)", text: "send me a screenshot of what Sam said about Jo 👀" }, options: [
      no("Send it, because they wrote it and it’s Sam’s own choice what happens to it", "Sam wrote it for you. Where else could it end up once you send it on?"),
      hmm("Tell Sam someone is asking for it", "That helps Sam. You still need to answer your classmate."),
      ok("Say no: it was written to you", "Yes. A screenshot moves a message to people it wasn’t written for."),
      no("Send just the part that isn’t about Jo, as that bit is harmless", "A smaller piece is still Sam’s message. Say no to the whole thing."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Even disappearing messages can be screenshotted. Once something is shared on, you can’t control where it goes.",
      "The rule: ask who it was written for before you pass it on. That’s true for messages, photos and voice notes.",
    ] },
    { kind: "choice", title: "When your close friend sends it to you", lead: "Your best friend sends you a screenshot from a group chat you’re not in.", message: { from: "Your best friend (made up)", text: "look what Alex said about you!! 😳 should I send this round?" }, options: [
      hmm("Reply to Alex straight away and ask what they meant by it", "It makes sense to want to. Anger and hurt can lead to a quick reply. Sleeping on it first can help."),
      ok("Thank your friend, ask them not to send it round, and take time before you decide what to do", "Yes. It’s hard to read something like this. You can talk to Alex later, in person, or with an adult."),
      no("Say yes and send it round, so everyone sees what Alex is really like", "It would feel fair in the moment. It spreads Alex’s message to more people, and it can come back on you."),
      hmm("Ask your friend how they got the screenshot", "Fair question. A next step could be to ask them not to send it on."),
    ] },
    { kind: "choice", title: "When you’ve already shared it", lead: "You posted a photo of a friend from a party on your story three hours ago. They message you.", message: { from: "Your friend (made up)", text: "can you take that down? I look awful" }, options: [
      hmm("Take it down quietly and say nothing, so it doesn’t turn into a thing", "Taking it down helps. A line like “sorry, it’s gone” helps your friend know."),
      no("Say it’s too late now, because other people have already seen it", "It’s true that some people saw it. You can still take it down and ask them not to pass it on."),
      ok("Take it down now, say sorry, and ask anyone who has a copy not to pass it on", "Yes. You can’t undo it all. You can still limit it."),
      hmm("Ask a grown-up to get it removed", "Asking is never wrong. Here you can take it down yourself first, and an adult can help if it spreads."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, explain to your adult what you’d do before sharing a message or photo that isn’t just yours. Then finish: “If a message or photo isn’t mine, then I ...”", example: ["Example: “If a message or photo isn’t mine, then I ask the person it’s about before I pass it on.”"] },
    end("check who can see your stories and posts.", ["Recall: say the question to ask before you pass something on.", "Next week, notice one time you almost forwarded something. Nothing is stored."]),
  ],
  mission: { title: "Who sees your posts", steps: [
    "Choose a time this week to open privacy settings on your main app with your adult nearby.",
    "Check who can see stories, posts and your friends list.",
    "Remove any followers you don’t actually know.",
    "Agree one if-then: “If someone sends me a photo or message that isn’t theirs, then I don’t pass it on and I tell them why.”",
  ], link: { href: "/guides/instagram-teen-accounts", label: "Open the Instagram guide" } },
  talk: ["Has a screenshot ever caused trouble at school?", "What would you do if a photo of you was shared without asking?", "Adult: if your teen says they’ve shared something, say “thanks for telling me, what would help now?” Don’t ask who else. Stop if it gets heated."],
}, {
  id: "why-this-feed", title: "Why am I seeing this?", pillar: "grow", minutes: 10,
  summary: "After this, you can say why your feed shows what it does and name two things you can do to change it.",
  practice: [
    { kind: "choice", title: "Your feed changes", lead: "After a few clips of one game, your feed is nearly all that game, and your evenings vanish into it. What do you do?", options: [
      hmm("Keep scrolling and wait, because it’ll probably change by itself soon", "It might. The feed learns from what you do, so scrolling past without a choice teaches it little."),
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
      ok("Try a reset, search for what you want, take a break", "Yes. Several small steps can work where one doesn’t. Try one tonight."),
      hmm("Keep pressing “not interested” every time one comes up, however long it takes", "It can help over time. Add a second step to speed it up."),
      hmm("Ask a friend how they sort theirs", "A friend’s tips may help. Settings differ between apps, so check yours too."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Teen, explain to your adult why your feed shows what it does, and one way you can change it. Then finish: “If my feed starts to take over, then I ...”", example: ["Example: “If my feed starts to take over, then I use not interested, reset it or set a timer.”"] },
    end("tidy your feed for ten minutes.", ["Recall: name two things you can do to change your feed.", "Next week, check whether your feed looks different. Nothing is stored."]),
  ],
  mission: { title: "Tidy the feed", steps: [
    "Pick a time this week. Your adult can sit with you or stay nearby, your choice.",
    "Find the “not interested” or “show less” option on your main app.",
    "Use it on three things you don’t want more of, and follow two accounts for something you love.",
    "Agree one if-then: “If my feed starts to take over, then I steer it and set my own timer.”",
  ], link: { href: "/guides/tiktok-family-pairing", label: "Open the TikTok guide" } },
  talk: ["What does your feed think you like? Is it right?", "How do you feel after an hour of scrolling?", "Adult: if your teen says it’s fine, say “good, I’m glad” and let it go. Stop if it turns into a lecture."],
}];

/* ---------- Ages 15 to 16 ---------- */

export const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 12,
  summary: "After this, you can name what a real job never asks for (money first, or a way into your bank account) and say what you’d do instead.",
  practice: [
    { kind: "choice", title: "A job post", lead: "You want some weekend money. You see this in a local jobs group. What do you do?", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      hmm("Scroll past it", "That’s a fair choice. Add one step: report the post to the group admin so others don’t pay."),
      no("Pay the £30, you get it back in a week", "Not quite. Once the money has gone, nothing makes them send it back. Look at the post: does it name a company or an address you can check?"),
      ok("Don’t pay. Check the company on Companies House", "Yes. A real employer has a name you can check, and it pays you."),
      hmm("Read the comments under it for people who say they did the job", "Partly. Comments can be written by the poster’s own accounts. Add a place they don’t control, such as a review site."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Part-time work from home can be real. But some “jobs” are built to take money from you, not pay you.",
      "The rule: a real job pays you. It doesn’t ask you to pay first, for a kit, training or a sign-up fee.",
    ] },
    { kind: "choice", title: "Money arrives first", lead: "A different job, a different trick. After a short chat, a cheque for £250 is paid into your bank account. Then the “manager” messages you.", message: { from: "“Manager” (made up)", text: "That’s your first week paid early! Our supplier needs £200 of it today, please send it on. Keep the £50." }, options: [
      no("Send the £200 on to the supplier and keep the £50 for yourself", "Not quite. The £250 may be someone else’s money, and your bank may take it back from you. Look at who has really lost out here."),
      ok("Send nothing. Tell your bank who asked and why", "Yes. Being paid first, then asked to pass money on, is a known pattern."),
      no("Wait until it shows as cleared in your account, then send it", "Not quite. A cheque that looks cleared can be taken back once the bank finds it was fake. Look at your bank’s own help page on payments you didn’t expect."),
      hmm("Block the “manager” and leave the money where it is", "Good start. Add one step: tell your bank about the payment so they can sort it out."),
    ] },
    { kind: "choice", title: "A friend’s offer", lead: "The rule “don’t pay first” doesn’t fit this one, because nobody asks you to pay. Your friend says they earn £50 a week from a “payments job”. They message you.", message: { from: "Your friend (made up)", text: "My boss needs more accounts. Let them pay into yours as well. You get £20 each time, just give me your sort code and number." }, options: [
      hmm("Ask your friend who the money belongs to, and what the account is for, before you decide", "A fair question to ask. Even if your friend’s explanation sounds convincing, say no. Don’t share your account details or use your account to receive and pass on their money."),
      no("Share only your sort code and account number, and keep your card to yourself", "Not quite. Those two numbers are what lets money be paid in. Look at what the account will be used for."),
      no("Try it once with a small amount", "Not quite. One payment is enough for your account to be used. Look for the question that matters: whose money is it?"),
      ok("Say no, and tell your friend why. Offer to look at the job together", "Yes. Letting money pass through your account for someone else can get it closed, and may be against the law."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "First, recall: in the job post, what did they want you to do? Then finish this in your own words, and say it out loud to the adult: “If a job wants me to pay first, or to pass money on, then I ...”", example: ["Example: “If a job wants me to pay first, or to pass money on, then I stop, don’t send anything, and tell my bank and a grown-up.”"] },
    end("check your bank app’s settings together.", ["Adult alongside: if they pick a wrong option, ask “what would you look at next?” and let them try again. Keep it light. Stop when the 12 minutes are up and carry on another day."]),
  ],
  mission: { title: "Bank app check", steps: [
    "Open your bank app’s security settings together.",
    "Turn on payment notifications and check the app lock.",
    "Save the number on the back of your bank card in your contacts, and 159, which connects you to many UK banks if you get an unexpected call about money.",
    "Next week, look at the job posts in your feed and sort them: pays you, or asks for money.",
    "Agree one if-then: “If a job asks me to pay or to pass money on, then I stop and tell my bank and a grown-up.”",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["What would a real first job ask you for, and what would it never ask for?", "If a friend told you about a job that pays into your account, what would you say?", "Adult: if your teen got one wrong, say “that one is tricky, what would you check next?” and move on. Stop if it turns into a row."],
}, {
  id: "search-yourself", title: "Search yourself", pillar: "grow", minutes: 12,
  summary: "After this, you can check what comes up when someone searches your name, and change what you can.",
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
    { kind: "say", title: "Say it as an if-then", prompt: "First, recall: what did the old account show about you? Then finish this in your own words, and say it out loud to the adult: “If I find something about me, or a friend, that I’d rather wasn’t public, then I ...”", example: ["Example: “If I find something about me or a friend that I’d rather wasn’t public, then I change who can see it, and message my friend privately.”"] },
    end("search your name and tidy what you find.", ["Adult alongside: if they pick a wrong option, say what is hard about it, then ask what they’d try next. Keep it light, and let them choose what to change. Stop when the 12 minutes are up."]),
  ],
  mission: { title: "Footprint check", steps: [
    "Search your full name in a private browser window.",
    "Change or delete anything you don’t want public.",
    "Review tags and who can tag you.",
    "In a month, search again and see what changed.",
    "Agree one if-then: “If I find something I’d rather wasn’t public, then I change it that day and tell a grown-up if I can’t.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What came up when you searched your name, and what would you change?", "What would you say to a friend whose old page shows where they live?", "Adult: if your teen finds something they’d rather hide, say “thanks for showing me, what would help?” Don’t ask for the details. Stop if it feels like a telling-off."],
}, {
  id: "two-step", title: "Two-step and passwords", pillar: "setup", minutes: 12,
  summary: "After this, you can set up a strong sign-in for an account and say what to do when someone asks you for a code.",
  practice: [
    { kind: "choice", title: "A leak", lead: "An email says a site you used once has had its passwords leaked. You used the same password for your email. What do you do first?", options: [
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
      hmm("Three random words you remember, the same on all your accounts", "Long and random is good. Using it everywhere is the problem, so use a different one each time."),
      ok("A passkey, or a long password from a password manager", "Yes. The NCSC recommends passkeys over passwords where they’re offered, and a password manager makes long passwords easy."),
    ] },
    { kind: "choice", title: "A friend asks for a code", lead: "Passwords aren’t the only thing people ask for. A text arrives with a sign-in code you didn’t ask for. Seconds later, your friend messages you.", message: { from: "Your friend (made up)", text: "omg sorry, I typed your number by mistake. Can you send me the code that just came? I’m locked out" }, options: [
      no("Send it, it’s your friend", "Not quite. A code opens an account, and it may not be your friend sending this. Look at who the code is really for."),
      hmm("Call your friend to check it’s really them who is asking", "Calling is never wrong. But even if it’s them, don’t pass the code on. Tell them to ask the app to send a new code to their own phone."),
      no("Send a screenshot of the text so they can read it themselves", "Not quite. A screenshot still hands over the code. Look for a way to help that doesn’t pass it on."),
      ok("Send nothing. Tell them to ask the app for a new code", "Yes. A code is only for the person it’s sent to, even if you trust them."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "First, recall: what did the leak in the first case put at risk? Then explain two-step to the adult in one sentence, and finish: “If anyone asks me for a code or a password, even a friend, then I ...”", example: ["Example: “Even with my password, they’d need the code from my phone.”", "Example: “If anyone asks me for a code or a password, even a friend, then I don’t send it and I help them another way.”"] },
    end("turn on two-step for your email and main social app.", ["Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d look at next. Keep it light. Don’t ask to see their passwords. Stop when the 12 minutes are up."]),
  ],
  mission: { title: "Lock down two accounts", steps: [
    "Turn on two-step sign-in for your email.",
    "Do the same for your main social app.",
    "Set up a passkey where an app offers one, or try a password manager, such as the one built into the phone.",
    "Next week, check that you can still get into both accounts with the new sign-in.",
    "Agree one if-then: “If anyone asks me for a code or a password, then I say no and tell a grown-up.”",
  ] },
  talk: ["Which account would you most hate to lose, and is it locked with two-step yet?", "What would you say if a friend asked you for a code?", "Adult: if your teen says they’ve shared a code or password, say “thanks for telling me, let’s change it now.” Don’t ask whose fault it was. Stop if it gets heated."],
}, {
  id: "buying-and-selling", title: "Buying and selling online", pillar: "spot", minutes: 12,
  summary: "After this, you can keep a deal in the app, and check a payment is real before you hand anything over.",
  practice: [
    { kind: "choice", title: "A buyer", lead: "You’re selling an old pair of trainers on a marketplace app. A buyer messages you. What do you do?", message: { from: "Buyer (made up)", text: "I'll pay extra if you take payment by bank transfer instead, and message me on WhatsApp, easier" }, options: [
      no("Agree, because it’s extra money", "Not quite. Moving off the app takes away its buyer and seller help. Look at what changes if the deal leaves the app."),
      ok("Say: “I only sell through the app, sorry”", "Yes. A short answer is enough."),
      no("Keep the payment in the app, but give them your WhatsApp number to chat", "Not quite. Your number goes to someone you don’t know. Look for a way to chat inside the app."),
      hmm("Stop replying and let the message sit", "That’s a fair choice. Add one step: report the message in the app so others are warned."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Selling old clothes or buying a second-hand console is normal. Many problems start when someone moves the deal off the app.",
      "Many apps give some buyer or seller help when you pay through them. Outside the app, they usually can’t. The rule: payment and chat stay in the app.",
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price. The seller wants payment first, by bank transfer. What do you do?", options: [
      ok("Walk away, or pay through the app checkout", "Yes. A low price plus “pay first by transfer” is a pattern."),
      hmm("Ask for more photos of the console from the seller", "Fine to ask. Photos can be copied from elsewhere, so look at the payment method too."),
      no("Pay a small deposit by bank transfer to hold it for you", "Not quite. A deposit is still money sent with no help if it goes wrong. Look at what the app’s checkout would offer."),
    ] },
    { kind: "choice", title: "No app this time", lead: "The in-app rule doesn’t help here. Your friend is selling their old bike face to face, and the buyer is at the door. Your friend sends you a screenshot.", message: { from: "Buyer’s screenshot (made up)", text: "Payment sent: £120 to Sam. Status: complete. Please hand over the bike." }, options: [
      ok("Say: hand it over once the £120 shows in your own bank app", "Yes. Your own account is the proof, not a picture the buyer sent."),
      no("Tell your friend it looks real, so they can hand the bike over", "Not quite. Anyone can make a screenshot like this. Look for what your friend can see in their own account."),
      hmm("Ask the buyer to send the screenshot again, to be sure", "A second one won’t prove it. Add one step: look in your own account."),
      no("Hand it over, and sort it out later if the money doesn’t arrive", "Not quite. After the bike has gone, it’s hard to get it back. Look at whether the payment is in your account first."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "First, recall: what was the first buyer asking you to move? Then finish this in your own words, and say it out loud to the adult: “If someone wants to move the chat or the payment off the app, then I ...”", example: ["Example: “If someone wants to move the chat or the payment off the app, then I say I only sell through the app.”"] },
    end("check the buyer and seller help on the app you use.", ["Adult alongside: if they pick a wrong option, say what makes it hard, then ask what they’d check next. Keep it light. Stop when the 12 minutes are up."]),
  ],
  mission: { title: "Know your app’s help", steps: [
    "Open the help pages of the marketplace you use.",
    "Find what help you get if you pay in the app.",
    "Agree with an adult: anything over a set amount, you check together first.",
    "If you sell through the app’s checkout, check that the order shows as paid in the app before you post the item.",
    "If a buyer pays you directly by bank transfer, check that the money has arrived in your own bank account before you hand over the item.",
    "Agree one if-then: “If anyone asks me to move a deal off the app, then I say no and tell a grown-up.”",
  ] },
  talk: ["What was the last thing you bought or sold online, and how did you pay?", "What would you say to a buyer who wants to move the chat to another app?", "Adult: if your teen says a deal went wrong, say “that happens, what would you do differently?” and leave it there. Stop if it turns into a lecture."],
}];
