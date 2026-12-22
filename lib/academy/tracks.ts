/**
 * Academy age tracks (Team 11). One track per Children's Code age band, plus adults. Each track has four short
 * activities: a practice round played in Team 8's course player, a mission to do for real at home, and questions
 * to talk about together. Every case is made up. Nothing a family chooses in a practice round is stored or sent;
 * the only thing kept is "activity finished on <day>" (lib/academy/progress.ts), and only when the family says so.
 *
 * Rules (Team 8 copy rules): calm and specific; no "safe", "protected" or "guarantee"; never claim to detect fakes;
 * no statistics without a claims register entry; no topics held for the safeguarding review (G2): no AI companions,
 * and of online harms only cyberbullying, online challenges, livestreaming and doxxing. No course scenarios.
 */
import { L3_13_14, L3_15_16, L3_17_18, L3_ADULTS } from "./tracks-privacy-ai";
import { L2_ADULTS } from "./tracks-accounts-backup";
import { L1_13_14, L1_15_16, L1_17_18, L1_ADULTS } from "./tracks-scams-money";
import type { Option, Route, Step } from "../../components/course/types";
import { hmm, no, ok } from "./steps";

export type Pillar = "spot" | "setup" | "grow";
export const PILLARS: Record<Pillar, string> = {
  spot: "Spot the fakes",
  setup: "Set up right",
  grow: "Grow up online-wise",
};

export interface Activity {
  id: string;
  title: string;
  pillar: Pillar;
  minutes: number;
  summary: string;
  practice: Step[];
  mission: { title: string; steps: string[]; link?: { href: string; label: string } };
  talk: string[];
}

export const TRACK_IDS = ["8-10", "11-12", "13-14", "15-16", "17-18", "adults"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export interface Track {
  id: TrackId;
  name: string;
  ages: string;
  /** The household map's age band this track fits. */
  band?: "5-10" | "11-12" | "13-14" | "15-16" | "17-18";
  how: string;
  /** The player's route id: decides nothing but the label shown. */
  route: Route["id"];
  /** Which route of the family course fits this age (agreed with Team 8). */
  course: string;
  activities: Activity[];
}

const end = (mission: string, extra: string[] = []): Step => ({
  kind: "end", title: "Now do it for real",
  body: [...extra, `Your mission: ${mission} The steps are below this practice round.`],
  links: [{ label: "See the mission", href: "#mission" }],
});

/* ---------- Ages 8 to 10: together ---------- */

const AGES_8_10: Activity[] = [{
  id: "ask-before-you-tap", title: "Ask before you tap", pillar: "spot", minutes: 10,
  summary: "Pop-ups and “free” offers in games want a quick tap. The rule: stop and ask a grown-up first.",
  practice: [
    { kind: "choice", title: "A box pops up in a game", lead: "You’re playing a made-up game. A box flashes up with a timer counting down. What do you do?", message: { from: "Pop-up in a made-up game", text: "Out of lives! Watch 5 ads to keep playing, or get unlimited lives now. Offer ends in 0:30" }, options: [
      no("Tap the big button before the timer runs out", "The timer is there to make you hurry. When something hurries you, that’s a clue to stop."),
      hmm("Wait for the timer to run out and see what happens", "Timers like this are made to make you hurry. Closing the box or showing a grown-up works, and waiting does not."),
      ok("Stop, and show a grown-up", "Yes. You stopped before you tapped. A grown-up can read it with you."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A box that hurries you is a box to stop at. Today’s rule: stop, then ask a grown-up before you tap.",
      "Timers and flashing boxes are made so people tap fast. Stopping gives you time to think.",
    ] },
    { kind: "choice", title: "A shop button", lead: "Later in the game, a button says: “Super bundle, only £4.99. Buy now!”", options: [
      no("Press it, it’s only a little bit of money", "That’s real money from a real bank card, even in a game."),
      hmm("Ask a friend if it’s worth it", "A friend can tell you about the game. Only the grown-up who looks after the card can say yes to buying. Who could you ask?"),
      ok("Ask the grown-up first", "Yes. Buying anything, even small things, is something we ask about first."),
    ] },
    { kind: "choice", title: "When your grown-up isn’t there", lead: "Your grown-up has gone out. A box pops up that says “Tap now for a free gift!”", options: [
      ok("Close the game and tell them when they’re back", "Yes. The gift can wait. Telling them helps them check the game’s settings too."),
      no("Tap it, just this once", "A “free gift” box can ask for money or sign you up. It’s fine to close it and wait for your grown-up."),
      hmm("Ask your older brother to tap it", "Your brother can help you read it, but nobody taps a “free gift” box. Close it and tell your grown-up."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Child, finish this in your own words: “If a box says hurry or buy, then I ...” Grown-up, say it back.", example: ["Example: “If a box says hurry or buy, then I stop and ask a grown-up first.”"] },
    end("check together that buying in your games needs a grown-up’s OK."),
  ],
  mission: { title: "Check that buying needs a grown-up", steps: [
    "Open the device’s family settings together.",
    "Check that purchases need a grown-up to say yes (Ask to Buy on Apple, purchase approvals in Family Link).",
    "Try it: start a free download and see the request arrive.",
    "Agree one if-then: “If a game box asks me to tap or buy, then I stop and ask.”",
  ], link: { href: "/library/platforms/apple-screen-time", label: "Open the Screen Time guide" } },
  talk: ["What does a box that hurries you feel like?", "Which game asks you to buy things most?"],
}, {
  id: "what-a-picture-shows", title: "What a picture shows", pillar: "grow", minutes: 10,
  summary: "A photo can show more than you meant: a school badge, a house number, a street sign.",
  practice: [
    { kind: "choice", title: "A made-up photo", lead: "Imagine a photo of a child on a front doorstep in school uniform. The school badge is clear, and so is the door number, 14. What could a stranger learn from it?", options: [
      ok("Where the child goes to school, from the badge", "Yes. The badge shows the school. Anything else?"),
      ok("Which house it is, from the door number", "Yes. A number on a door shows which house. With the badge, it shows where they live and where they go to school."),
      no("Nothing, it’s just a nice photo", "It is a nice photo. The badge and the number are clues about where the child lives and goes to school."),
      hmm("Only the face matters", "Faces matter, but places matter too. Look again at the badge and the door."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You were a photo detective: you looked for clues before sharing. Photos can show where we live, where we go to school, or where we are right now.",
      "The rule: look for clues first, then choose who sees it.",
    ] },
    { kind: "choice", title: "What could we do?", lead: "We still want to share the photo with Grandad.", options: [
      ok("Send it just to Grandad, not post it for everyone", "Yes. Choosing who sees it is the big step."),
      ok("Take another one away from the door", "Yes, that works too. No clues, same smile."),
      no("Post it everywhere so lots of people see it", "Lots of people means lots of strangers. Let’s keep it to people we know."),
    ] },
    { kind: "choice", title: "A photo with no clues, posted right now", lead: "A photo at the park has no badge and no numbers. Your grown-up is about to post it with the words “At Elm Park right now!”", options: [
      no("It’s fine, there’s nothing in the photo", "The words say where you are, right now. A photo can be clear and the words can still give a clue."),
      ok("Leave out where you are, or post it after you’ve left", "Yes. Clues can be in the words as well as the picture."),
      hmm("Check there’s no one else’s face in it", "Good thing to check. And where you are right now matters too."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Child, finish this in your own words: “If we share a photo, then first I look for ...”", example: ["Example: “If we share a photo, then first I look for clues like a school badge, a street sign or a house number, and then I choose who sees it.”"] },
    end("look at three photos together and find the clues."),
  ],
  mission: { title: "Photo detectives at home", steps: [
    "Pick three photos on a grown-up’s phone together.",
    "Find any clues: badges, signs, numbers, and words that say where you are.",
    "Agree one family rule about which photos of the children get shared, and with whom.",
    "Agree one if-then: “If we want to share a photo, then we check for clues first.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["Which photos of you are you happy for people to see?", "Who do you want to ask before a photo of you is shared?"],
}, {
  id: "passwords-stay-private", title: "Passwords stay private", pillar: "setup", minutes: 10,
  summary: "Even a best friend doesn’t get your password. A grown-up at home can help.",
  practice: [
    { kind: "choice", title: "At playtime", lead: "A friend wants to help you in a game. What do you say?", message: { from: "A friend (made up)", text: "Tell me your password and I’ll get you to the next level tonight!" }, options: [
      no("Tell them, they’re your friend", "Friends can be kind and still make mistakes with a password. Keep it to yourself."),
      hmm("Tell them half of it", "Half a password is still a clue. Keep all of it private."),
      hmm("Say you’ll ask your grown-up first", "That’s a fair start. You can also just say no. A password is for you and the grown-up who looks after your accounts."),
      ok("Say no thanks, and keep it private", "Yes. You can say: “My grown-up says passwords stay private.”"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A password opens your games and accounts, like a key opens a door. We don’t give our door key to friends at school. Passwords are the same.",
      "The rule: passwords stay with you and the grown-up who looks after your accounts.",
    ] },
    { kind: "choice", title: "Who can know it?", lead: "Who can help with your password?", options: [
      ok("A grown-up at home who looks after your accounts", "Yes. They can help if you forget it."),
      no("Someone in a game who says they work there", "People in games can pretend. Real game staff don’t ask for passwords."),
    ] },
    { kind: "choice", title: "A message that looks official", lead: "A box pops up in your game. It says it’s from the game team.", message: { from: "Box in a made-up game", text: "Game team here. Type your password now to keep your account." }, options: [
      no("Type it in, it says it’s the game team", "Anyone can write “game team”. Real staff don’t ask for your password."),
      hmm("Ask the friend you’re playing with if it’s real", "Your friend might not know. A grown-up at home can check it with you."),
      ok("Close it and tell a grown-up", "Yes. You didn’t type anything, and a grown-up can look at it with you."),
    ] },
    { kind: "say", title: "Practise saying no", prompt: "Grown-up, ask for the password in a silly voice. Child, practise saying no, then finish this: “If anyone asks for my password, then I ...”", example: ["Example: “If anyone asks for my password, then I say ‘No thanks, passwords stay private. Ask my mum!’”"] },
    end("check who looks after each of your accounts."),
  ],
  mission: { title: "Who looks after each account?", steps: [
    "List the games and apps the child signs in to.",
    "Check the grown-up knows how to get back in to each one.",
    "Change any password a friend has been told.",
    "Agree one if-then: “If anyone asks for my password, then I say no and tell my grown-up.”",
  ] },
  talk: ["Has anyone ever asked for your password?", "What could you say if a friend keeps asking?"],
}, {
  id: "when-the-video-wont-stop", title: "When the video won’t stop", pillar: "grow", minutes: 10,
  summary: "Autoplay is built to keep you watching. A stopping point agreed in advance helps.",
  practice: [
    { kind: "choice", title: "One more?", lead: "You agreed two videos. The second ends, and a third starts by itself. What do you do?", options: [
      no("Watch it, it started anyway", "The app started it, but you can still stop it."),
      hmm("Ask for one more", "Asking is fair. Sometimes the answer will be yes. Agreeing first makes it easier."),
      ok("Stop now, like we agreed", "Yes. That’s choosing, not the app choosing."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Many apps start the next video on their own. That’s called autoplay. It’s made so it’s hard to stop.",
      "It isn’t your fault that it’s hard. The trick is to choose when to stop before you start.",
    ] },
    { kind: "choice", title: "At a friend’s house", lead: "At your friend’s house there’s no timer. A new video starts, and you’ve already watched two.", options: [
      ok("Use your own stopping cue and say you’re stopping now", "Yes. Your stopping cue goes with you."),
      no("Keep watching, there are no rules here", "Your cue is still yours. You can say “I’m stopping now” anywhere."),
      hmm("Ask your friend to decide", "Your friend can say what they like to do. You can still choose your own stopping point."),
    ] },
    { kind: "say", title: "Pick a stopping cue", prompt: "Together, choose what tells you it’s time to stop. Then finish this: “If a new video starts by itself, then I ...”", example: ["Examples: a timer, the end of an episode, when tea is ready.", "Example: “If a new video starts by itself, then I check my stopping cue.”"] },
    end("find the autoplay setting and agree your stopping cue."),
  ],
  mission: { title: "Turn off autoplay together", steps: [
    "Open the YouTube or streaming app’s settings together.",
    "Find autoplay and turn it off, or on a kids’ profile check the timer.",
    "Write your stopping cue on a sticky note by the screen.",
    "Agree one if-then: “If a new video starts by itself, then I check my stopping cue.”",
  ], link: { href: "/library/platforms/youtube", label: "Open the YouTube guide" } },
  talk: ["Which app is hardest to stop?", "What would you like to do after screen time?"],
}];

/* ---------- Ages 11 to 12 ---------- */

const AGES_11_12: Activity[] = [{
  id: "first-group-chat", title: "Your first big group chat", pillar: "grow", minutes: 15,
  summary: "Class chats get big and loud. You can mute, leave and step away, and someone unkind isn’t your job to fix alone.",
  practice: [
    { kind: "choice", title: "Late at night", lead: "It’s 10.30pm. The class chat has 140 new messages and your phone keeps buzzing. What do you do?", cards: [{ from: "Class chat (made up)", text: "who's still up?? 😂😂" }], options: [
      hmm("Read all 140 so you don’t miss anything", "It can feel that way. But most of it will still be there tomorrow."),
      hmm("Reply once, then mute it", "That’s fair if you want to. You don’t have to reply to a chat at night."),
      ok("Mute the chat and read it tomorrow", "Yes. Nothing in a class chat needs you at 10.30pm."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "When secondary school starts, many people get added to big group chats. Some are fun. Some get busy at night, or unkind.",
      "You’re allowed to mute a chat, leave it, or not reply. Someone being unkind in a chat isn’t yours to fix alone.",
    ] },
    { kind: "choice", title: "Someone is being picked on", lead: "Someone posts a picture of J in the chat. Don’t keep, save or forward J’s picture. What do you do?", cards: [{ from: "Someone in the chat (made up)", text: "lol look at this pic of J, add your best caption 🤣" }], options: [
      no("Add a caption, everyone else is", "Joining in makes it bigger, even as a joke."),
      { label: "Take a screenshot of J’s picture to show a grown-up", outcome: "retry", feedback: "Don’t save or share the picture. Tell a grown-up what happened instead." },
      ok("Tell a grown-up you trust what happened", "Yes. You can tell them without joining in or showing the picture."),
      ok("Message J privately to check they’re OK", "That’s kind. Telling a grown-up as well helps sort it."),
    ] },
    { kind: "choice", title: "When it’s your friend", lead: "It’s your best friend who posted the picture of J. They message you: “It’s just a joke, don’t make it a thing.” What do you do?", options: [
      no("Say nothing so you don’t fall out", "Saying nothing can feel easier, and it’s hard when it’s your friend. J still needs help, and a grown-up can give it."),
      hmm("Ask your friend to delete it", "That’s a good start. You can still tell a grown-up, even if they delete it."),
      ok("Tell a grown-up what you saw", "Yes. It’s harder when it’s a friend, and telling a grown-up is still right."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words: “If someone in a chat is being picked on, then I ...”", example: ["Example: “If someone in a chat is being picked on, then I don’t join in, I don’t save or share pictures or videos of them, and I tell a grown-up I trust.”"] },
    end("check the group settings on your messaging app together."),
  ],
  mission: { title: "Group chat settings, together", steps: [
    "Open the messaging app’s privacy settings with the phone in hand.",
    "Check who can add you to groups.",
    "Practise muting a chat, and agree that leaving one is always OK.",
    "Agree one if-then: “If a chat gets unkind, then I mute it and tell a grown-up.”",
  ], link: { href: "/library/platforms/whatsapp", label: "Open the WhatsApp guide" } },
  talk: ["What’s the best and worst thing about your group chats?", "Who would you tell if a chat got unkind?"],
}, {
  id: "free-skins", title: "The “free skins” offer", pillar: "spot", minutes: 10,
  summary: "Offers of free game currency or skins are a common way to take accounts. Real games don’t ask for your password.",
  practice: [
    { kind: "choice", title: "A trading site", lead: "You find a site that says it can swap your old skins for rare ones. A button says “Sign in with your game account to start trading”. What do you do?", options: [
      no("Sign in, it looks like the real game", "Sites can copy how the game looks. Signing in there can hand over your account."),
      hmm("Ask a friend if it worked for them", "A friend might have been tricked too. Check with a grown-up instead."),
      ok("Close it, and trade only inside the game itself", "Yes. If the game has trading, it’s inside the game, not on another site."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Lots of players want rare skins. Scammers know that.",
      "They make sites for trading skins that ask you to sign in with your game account. Once you do, they take the account. The rule: sign in only inside the game itself.",
    ] },
    { kind: "choice", title: "A “generator” video", lead: "A video shows someone getting free gift card codes from a “generator” app. You just need to type in your account name and do a quick survey.", options: [
      no("Try the survey, it’s only a few minutes", "The survey is how they collect your details."),
      no("Type only your account name, not your password", "Your account name is still something they want. They can use it to try to get in."),
      ok("Skip it: there’s no such thing as a free code generator", "Yes. Those apps collect accounts and details, and the codes don’t work."),
    ] },
    { kind: "choice", title: "When a friend sends it", lead: "A friend you trust sends you the link to a “free skins” page. They say, “It worked for me, I got 3.”", options: [
      no("Try it, a friend sent it", "Your friend’s account may already have been taken. Scammers use hacked accounts to send links."),
      hmm("Ask your friend if it’s really them", "Good idea. Ask a way that only they could answer, or check somewhere else."),
      ok("Don’t open it, and tell your friend their account may be hacked", "Yes. You helped your friend too."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words: “If an offer asks me to sign in anywhere except the game, then I ...”", example: ["Example: “If an offer asks me to sign in anywhere except the game, then I close it and show someone.”"] },
    end("turn on two-step sign-in for your main game account."),
  ],
  mission: { title: "Lock the game account", steps: [
    "Open the game account’s security settings together.",
    "Turn on two-step sign-in (a code or an app as well as the password).",
    "Check the email on the account is one a grown-up can get into.",
    "Agree one if-then: “If a site asks me to sign in with my game account, then I close it and ask.”",
  ], link: { href: "/guides/roblox-chat-and-spending", label: "Open the Roblox guide" } },
  talk: ["Have you seen offers like this?", "What would you do if your account was taken?"],
}, {
  id: "who-sees-where", title: "Who sees where you are", pillar: "setup", minutes: 10,
  summary: "Location sharing can help families. It should be a choice you agree, and you should know who can see it.",
  practice: [
    { kind: "choice", title: "An app asks", lead: "A new app says: “Share your location with friends?” What do you do?", options: [
      no("Yes to everyone, so people can find you", "Everyone includes people you don’t know."),
      hmm("Yes, it’s only friends", "Who counts as friends? Some apps include people you’ve only added online."),
      ok("Not now, and check with a grown-up", "Yes. You can always turn it on later if you agree it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Some apps can show your location to other people. Families often share location with each other for the journey home.",
      "That can be useful. The question is who else can see it, and whether you chose it.",
    ] },
    { kind: "choice", title: "A friend asks", lead: "A friend you know from school asks you to turn on location sharing so you can “meet up easier”.", options: [
      no("Turn it on, you know them", "You know them, but who else can see it, and for how long? Ask first, and share only for the meet-up if you agree it."),
      no("Turn it on for everyone so nobody has to ask", "That includes people you don’t know. Choose who, one by one."),
      ok("Say you’ll ask a grown-up, and share only for the meet-up if you agree it", "Yes. Sharing for a set time with one person is a choice you control."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words: “If an app asks to share where I am, then I ...”", example: ["Example: “If an app asks to share where I am, then I say not now and check with a grown-up about who can see it.”"] },
    end("check every app that can see your location."),
  ],
  mission: { title: "Location check", steps: [
    "Open the phone’s location or privacy settings together.",
    "Look at which apps can see location, and switch off any that don’t need it.",
    "Check any map-sharing in messaging or social apps is set to just you or chosen people. Apps like Snapchat are for 13 and over.",
    "Agree one if-then: “If an app asks for my location, then I ask who can see it before I say yes.”",
  ], link: { href: "/guides/snapchat-family-center", label: "Open the Snapchat guide" } },
  talk: ["When is sharing where you are helpful?", "When would you want it off?"],
}, {
  id: "streaks-and-pings", title: "Streaks and pings", pillar: "grow", minutes: 10,
  summary: "Streaks and notifications are designed to pull you back. You can take back control.",
  practice: [
    { kind: "choice", title: "The streak", lead: "An app tells you your streak ends soon. What do you do?", cards: [{ from: "App (made up)", text: "🔥 Your 87-day streak ends in 1 hour!" }], options: [
      hmm("Send something quickly to keep it", "Lots of people do. Ask: is it me choosing, or the app?"),
      hmm("Ask your friend if they want to keep it going", "That’s a good question to ask. If neither of you minds, you can let it go."),
      ok("Let it go, or agree with your friend it doesn’t matter", "Yes. A streak is a number the app made up."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Apps earn more when you use them more. So some use tricks: streaks you’ll lose, red dots, pings at just the right time.",
      "Knowing the trick makes it easier to choose.",
    ] },
    { kind: "choice", title: "Homework time", lead: "Your phone buzzes every few minutes while you’re doing homework.", options: [
      no("Check each one so you don’t miss out", "Each check pulls you away from your work. They’ll keep."),
      ok("Turn on Do Not Disturb or a focus mode", "Yes. The messages will wait."),
    ] },
    { kind: "choice", title: "When it’s a real message", lead: "Focus mode is on. Your mum texts to say she’s running late and you need to walk home with your friend.", options: [
      hmm("Turn off focus mode for good", "Then the buzzing comes back. There’s a better way."),
      ok("Let calls and messages from family through, and keep the rest quiet", "Yes. Most phones let you choose who can get through."),
      hmm("Leave the phone in another room so you never see it", "That can help, but family might need you. Let family through."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words: “If my phone buzzes while I’m trying to do something else, then I ...”", example: ["Example: “If my phone buzzes while I’m doing homework, then I leave it until I’ve finished, and family can still get through.”"] },
    end("set up a focus mode for homework and sleep."),
  ],
  mission: { title: "Set up focus times", steps: [
    "Open notification settings together.",
    "Switch off notifications for one app that buzzes most.",
    "Set a focus or bedtime mode, and agree where the phone charges overnight.",
    "Agree one if-then: “If I’m doing homework, then my phone goes on focus mode and family can still get through.”",
  ], link: { href: "/guides/screen-time-agreement", label: "Open the screen time agreement guide" } },
  talk: ["Which app is hardest to put down?", "What would you do with an extra half hour?"],
}];

/* ---------- Ages 13 to 14 ---------- */

const AGES_13_14: Activity[] = [{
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
      ok("Treat it as an opinion, ask what they gain, and check the claim somewhere that isn’t them", "Yes. An opinion is worth hearing. Check a sleep claim with a source that isn’t selling or sharing it, such as the NHS, and ask an adult or pharmacist before you take any supplement."),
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
    "Agree one if-then: “If someone sends me a photo, video or message that isn’t theirs, then I don’t pass it on and I tell them why.”",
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

/** A wrong turn at 15 to 16: says what is true, then what to look at next. */
type Opt1516 = Extract<Step, { kind: "choice" }>["options"][number];
const miss1516 = (label: string, feedback: string): Opt1516 => ({ label, outcome: "retry", feedback });

const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 12,
  summary: "After this, you can name what a real job never asks for (money first, or a way into your bank account) and say what you’d do instead.",
  practice: [
    { kind: "choice", title: "A job post", lead: "You want some weekend money. You see this in a local jobs group. What do you do?", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      hmm("Scroll past it", "That’s a fair choice. Add one step: report the post to the group admin so others don’t pay."),
      miss1516("Pay the £30, you get it back in a week", "Not quite. A promise to refund it doesn’t mean you’ll get it. Look at the post: does it name a company or an address you can check? If you’ve already paid, tell an adult and your bank straight away."),
      ok("Don’t pay. Check the company on Companies House", "Yes. A real employer has a name you can check, and it pays you."),
      hmm("Read the comments under it for people who say they did the job", "Partly. Comments can be written by the poster’s own accounts. Add a place they don’t control, such as a review site."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Part-time work from home can be real. But some “jobs” are built to take money from you, not pay you.",
      "The rule: a real job pays you. It doesn’t ask you to pay first, for a kit, training or a sign-up fee.",
    ] },
    { kind: "choice", title: "Money arrives first", lead: "A different job, a different trick. After a short chat, a cheque for £250 is paid into your bank account. Then the “manager” messages you.", message: { from: "“Manager” (made up)", text: "That’s your first week paid early! Our supplier needs £200 of it today, please send it on. Keep the £50." }, options: [
      miss1516("Send the £200 on to the supplier and keep the £50 for yourself", "Not quite. The £250 may be someone else’s money, and your bank may take it back from you. Look at who has really lost out here."),
      ok("Send nothing. Tell your bank who asked and why", "Yes. Being paid first, then asked to pass money on, is a known pattern."),
      miss1516("Wait until it shows as cleared in your account, then send it", "Not quite. Cleared means the money has arrived. It doesn’t tell you whose money it is. If it came from a crime, passing it on can get your account closed, and may be against the law. Don’t send it. Tell your bank and an adult you trust."),
      hmm("Block the “manager” and leave the money where it is", "Good start. Add one step: tell your bank about the payment so they can sort it out."),
    ] },
    { kind: "choice", title: "A friend’s offer", lead: "The rule “don’t pay first” doesn’t fit this one, because nobody asks you to pay. Your friend says they earn £50 a week from a “payments job”. They message you.", message: { from: "Your friend (made up)", text: "My boss needs more accounts. Let them pay into yours as well. You get £20 each time, just give me your sort code and number." }, options: [
      hmm("Ask your friend who the money belongs to, and what the account is for, before you decide", "A fair question to ask. Even if your friend’s explanation sounds convincing, say no. Don’t share your account details or use your account to receive and pass on their money."),
      miss1516("Share only your sort code and account number, and keep your card to yourself", "Not quite. Those two numbers are what lets money be paid in. Look at what the account will be used for."),
      miss1516("Try it once with a small amount", "Not quite. One payment is enough for your account to be used. Look for the question that matters: whose money is it?"),
      ok("Say no, and tell your friend why. Offer to look at the job together", "Yes. Letting money pass through your account for someone else can get it closed, and may be against the law. Tell an adult you trust, as your friend may need help. If you’ve already shared your details or had money come in, tell your bank too."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "First, recall: in the job post, what did they want you to do? Then finish this in your own words, and say it out loud to the adult: “If a job wants me to pay first, or to pass money on, then I ...”", example: ["Example: “If a job wants me to pay first, or to pass money on, then I stop, don’t send anything, and tell my bank and a grown-up.”"] },
    end("check your bank app’s settings together.", ["Adult alongside: if they pick a wrong option, ask “what would you look at next?” and let them try again. Keep it light. Stop when the 12 minutes are up and carry on another day."]),
  ],
  mission: { title: "Bank app check", steps: [
    "Open your bank app’s security settings together.",
    "Turn on payment notifications and check the app lock.",
    "Save the number on the back of your bank card in your contacts. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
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
      miss1516("Post new things so the old one sinks down the page", "Not quite. New posts don’t remove old ones, and they add more for people to find. Look at the old account’s own settings instead."),
      miss1516("Leave it, nobody scrolls back that far", "Not quite. A search takes seconds, and this one shows your school. Look at what the post shows, then change who can see it."),
      ok("Make the account private, or delete the post", "Yes. You have changed what is easy to find, and you can search again to check."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Everything public you post adds up to a picture of you. Later, colleges, employers and others might look you up.",
      "You can check what’s out there and change some of it. You can’t change everything, so what you post now matters too.",
    ] },
    { kind: "choice", title: "A tagged photo", lead: "A friend posts a photo from a party and tags you. It’s public. You don’t like how you look in it.", options: [
      ok("Remove the tag, then ask your friend to take it down", "Yes. Most friends take a photo down when you ask."),
      hmm("Remove the tag from your profile and say nothing to your friend", "That takes it off your profile. The photo is still public, so add a message asking your friend to take it down."),
      miss1516("Do nothing, because it’s their post and their call", "Not quite. It’s their post, but you can still remove the tag and ask. Look for the tag settings in the app."),
      hmm("Report the photo to the app as something you don’t want shown", "Reporting is there if asking doesn’t work. Try a message to your friend first, as it’s quicker."),
    ] },
    { kind: "choice", title: "It’s a friend’s page", lead: "Now it’s someone else’s. Searching for fun, you find an old gaming profile of your friend. It shows their real name, their school and the road they live on.", options: [
      miss1516("Post it in the group chat so they and everyone else see it", "Not quite. That shows it to everyone in the chat. Look for a private way to tell them."),
      ok("Message them privately and offer to help change it", "Yes. You can’t change their page, but you can help them do it."),
      hmm("Screenshot the page and send the picture to them", "Telling them is the right idea. A screenshot makes one more copy, so send the link or just say where to look."),
      miss1516("Ignore it, it’s their page", "Not quite. You can’t edit their page, but telling them takes a minute. Look for a private message to send."),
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
      miss1516("Add a number to the end of your old password and keep going", "Not quite. Passwords with a small change are easy to guess from the old one. Look for a completely different one."),
      miss1516("Leave it, you hardly use that site", "Not quite. The leaked password still opens your email. Look at which other accounts use it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If you use the same password everywhere, one leak opens every account.",
      "Two fixes: a different password for each account (a passkey, or a password manager that remembers them), and two-step sign-in, so a password alone isn’t enough.",
    ] },
    { kind: "choice", title: "Choosing a password", lead: "You’re making a new account. What do you pick?", options: [
      miss1516("Your name and birth year", "Not quite. People can guess it from your profile. Look at what a stranger could find out about you."),
      hmm("Three random words you remember, the same on all your accounts", "Long and random is good. Using it everywhere is the problem, so use a different one each time."),
      ok("A passkey, or a long password from a password manager", "Yes. The NCSC recommends passkeys over passwords where they’re offered, and a password manager makes long passwords easy."),
    ] },
    { kind: "choice", title: "A friend asks for a code", lead: "Passwords aren’t the only thing people ask for. A text arrives with a sign-in code you didn’t ask for. Seconds later, your friend messages you.", message: { from: "Your friend (made up)", text: "omg sorry, I typed your number by mistake. Can you send me the code that just came? I’m locked out" }, options: [
      miss1516("Send it, it’s your friend", "Not quite. A code opens an account, and it may not be your friend sending this. Look at who the code is really for."),
      hmm("Call your friend to check it’s really them who is asking", "Calling is never wrong. But even if it’s them, don’t pass the code on. Tell them to ask the app to send a new code to their own phone."),
      miss1516("Send a screenshot of the text so they can read it themselves", "Not quite. A screenshot still hands over the code. Look for a way to help that doesn’t pass it on."),
      ok("Send nothing. Warn your friend another way, and tell an adult", "Yes. A code sent to your phone is for you only, even if you trust who’s asking. Their account may have been taken over, so ring them on a number you already have. Tell an adult too."),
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
      miss1516("Agree, because it’s extra money", "Not quite. Moving off the app takes away its buyer and seller help. Look at what changes if the deal leaves the app."),
      ok("Say: “I only sell through the app, sorry”", "Yes. A short answer is enough."),
      miss1516("Keep the payment in the app, but give them your WhatsApp number to chat", "Not quite. Your number goes to someone you don’t know. Look for a way to chat inside the app."),
      hmm("Stop replying and let the message sit", "That’s a fair choice. Add one step: report the message in the app so others are warned."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Selling old clothes or buying a second-hand console is normal. Many problems start when someone moves the deal off the app.",
      "Many apps give some buyer or seller help when you pay through them. Outside the app, they usually can’t. The rule: payment and chat stay in the app.",
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price. The seller wants payment first, by bank transfer. What do you do?", options: [
      ok("Walk away, or pay through the app checkout", "Yes. A low price plus “pay first by transfer” is a pattern."),
      hmm("Ask for more photos of the console from the seller", "Fine to ask. Photos can be copied from elsewhere, so look at the payment method too."),
      miss1516("Pay a small deposit by bank transfer to hold it for you", "Not quite. A deposit is still money sent outside the app, and it can be hard to get back. Look at what the app’s checkout would offer. If you’ve already sent money this way, tell an adult and your bank straight away."),
    ] },
    { kind: "choice", title: "No app this time", lead: "The in-app rule doesn’t help here. Your friend is selling their old bike face to face, and the buyer is at the door. Your friend sends you a screenshot.", message: { from: "Buyer’s screenshot (made up)", text: "Payment sent: £120 to Sam. Status: complete. Please hand over the bike." }, options: [
      ok("Say: hand it over once the £120 shows in your own bank app", "Yes. Your own account is the proof, not a picture the buyer sent."),
      miss1516("Tell your friend it looks real, so they can hand the bike over", "Not quite. Anyone can make a screenshot like this. Look for what your friend can see in their own account."),
      hmm("Ask the buyer to send the screenshot again, to be sure", "A second one won’t prove it. Add one step: look in your own account."),
      miss1516("Hand it over, and sort it out later if the money doesn’t arrive", "Not quite. After the bike has gone, it’s hard to get it back. Look at whether the payment is in your account first."),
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
  talk: ["What was the last thing you bought or sold online, and how did you pay?", "What would you say to a buyer who wants to move the chat to another app?", "Adult: if your teen says a deal went wrong, say “thank you for telling me, it isn’t your fault.” If they sent money or shared bank details, help them call the bank straight away, on the number on their card. Then report it in the app and to Report Fraud on 0300 123 2040, or call 101 in Scotland. Stop if it turns into a lecture."],
}];

/* ---------- Ages 17 to 18 ---------- */

/** Shared adult note and return hook for the 17-18 track. The hook stores nothing: it is a prompt to say aloud. */
const NOTE_17_18 = "For the adult: if they pick a wrong option, ask what made it look right, then say what is hard about it. Asking or calling someone is never wrong. Keep it light, and stop if it gets tense. Nothing here is stored.";
const done17 = (mission: string, back: string): Step => end(mission, [
  "Say your if-then aloud to the adult before you finish, in your own words.",
  `Next time you open Academy: ${back}`,
  NOTE_17_18,
]);

const AGES_17_18: Activity[] = [{
  id: "payment-apps", title: "Payment apps and requests", pillar: "spot", minutes: 15,
  summary: "Bank transfers are hard to reverse. After this, you can name the check you make before paying someone new, and what you do when a message says to hurry.",
  practice: [
    { kind: "choice", title: "Rent deposit", lead: "You’ve found a room you like. You haven’t seen it yet. What do you do?", message: { from: "Landlord (made up)", text: "Lots of interest in the room. Send the £400 deposit today to secure it, viewing next week." }, options: [
      no("Send the £400 now, so the room is held until the viewing next week", "A room can look real in photos and still not exist. Once the money has gone, it is hard to get back. Look at what you can check before any money moves."),
      hmm("Ask for a photo of their ID, and pay if it looks right", "Asking is reasonable. An ID photo can be copied, so it doesn’t replace seeing the room. Ask to view first, and for a contract."),
      ok("View it first, and pay once there’s a contract or an agent", "Yes. See it, check who they are, then pay."),
      no("Send £50 now as a smaller deposit to hold it", "A smaller amount can still be lost, and it makes the next ask easier to say yes to. Try asking to view first."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Bank transfers and payment apps move money in seconds. That is handy, and it is why scammers like them.",
      "The check: see what you’re paying for, check who you’re paying, then pay. A hurry is a reason to slow down.",
    ] },
    { kind: "choice", title: "Your bank warns you", lead: "You’re about to pay a landlord whose agent gave you the account details. Your bank app shows a warning. What do you do?", cards: [{ from: "Bank app (made up)", text: "The account name doesn’t match the name you entered." }], options: [
      hmm("Ring the number the landlord texted from, and ask if the name is right", "Asking someone is never wrong. This number came from the message, so the person who answers may not be the agent. Ring the agent’s number from their own website or app instead."),
      no("Send £1 first to see if it works", "A small payment can go through and still tell you nothing about who owns the account. Let the warning decide."),
      ok("Pause, and check the name with the agent’s own website or a number you found", "Yes. The warning is there for a reason. Wait for a name that matches."),
      no("Send it anyway, the name is probably just spelled differently on the account", "It might be. If you can’t tell, don’t guess with money. Check the name first."),
    ] },
    { kind: "choice", title: "A bank you know, and a deadline", lead: "You get a text while you’re at work. It uses your bank’s name and a clock is ticking. What do you do?", cards: [{ from: "Northbank (made up)", text: "Northbank fraud team: £850 payment to “A. Turner” is pending. Not you? Move your money to a holding account within 30 minutes: northbank-help.example" }], options: [
      no("Tap the link and move the money, it’s your bank’s name", "A name and a logo can be copied. Be wary of any message that asks you to move money to another account. Open your bank app yourself."),
      ok("Ignore the text and open your bank app yourself", "Yes. A deadline plus a name you trust is the pattern. Go to the bank the way you always do."),
      ok("Check your bank app for the £850 payment, and leave the text alone", "Good first move. Add one thing: if the payment is there or you tapped the link, ring the number on your card straight away."),
      no("Reply STOP to cancel the payment", "A reply tells them the number works. Leave the text, and look in your bank app yourself."),
    ] },
    { kind: "choice", title: "When the rule isn’t enough", lead: "You viewed the room, met the agent and signed. The day before you move in, this email arrives. What do you do?", cards: [{ from: "Email from the agent (made up)", text: "Our bank details have changed. Please send the first month’s rent to the new account below by 5pm." }], options: [
      no("Pay it, you’ve met them and it has the contract’s name on it", "You did the first checks well. An email can still be sent by someone else, so a changed account needs a new check."),
      ok("Ring the agent on the number in your contract and ask them to confirm", "Yes. Meeting someone once doesn’t cover a change that comes later. Check the change on a number you already trust."),
      no("Reply to the email and ask if the new details are right", "The reply goes to whoever sent it. Check on a number from your contract."),
      hmm("Pay the old account from your contract and tell the agent", "That avoids the new details. Still ring the agent so they know someone may be pretending to be them."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then say it aloud to the adult: “If someone new asks me to pay, or a message says to hurry, then I ...”", example: ["Example: “If someone new asks me to pay, or a message says to hurry, then I stop, and check the name and who they are on a number or site I found myself.”"] },
    done17("set up payment alerts and a spending limit.", "say your payment check without looking, then pick one thing to change."),
  ],
  mission: { title: "Payment set-up", steps: [
    "Turn on instant payment notifications in your bank app.",
    "Check the daily transfer limit and lower it if you can.",
    "Save the number on your bank card in your contacts. You can also dial 159 yourself, if your bank takes part. 159 will never call you.",
    "Tell one person you trust, such as a parent, carer or flatmate, by the weekend what you changed.",
    "Agree one if-then: “If a message uses my bank’s name and says to hurry, then I open my bank app myself.”",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["Which message has used a bank’s name to hurry you, and what did you do?", "Who would you ring first if money went to the wrong account?", "Adult: if your young person got one wrong, say “that one is tricky, what would you look at next?” and move on. Stop if it turns into a row."],
}, {
  id: "tickets", title: "Tickets and festivals", pillar: "spot", minutes: 12,
  summary: "Fake resale tickets are common. After this, you can name two things that make a ticket offer risky, and where you’d buy instead.",
  practice: [
    { kind: "choice", title: "Before you read on", lead: "First, from the last activity: what is your check before paying someone new? Say it, then try this. A gig you want has sold out and you see this post. What do you do?", cards: [{ from: "Social post (made up)", text: "2x tickets, can't go anymore 😭 face value, bank transfer only, first to DM" }], options: [
      no("DM fast, before someone else gets there first and the tickets are gone", "First to DM and bank transfer only push you to hurry and leave you no way back. Look for another way to buy."),
      hmm("Ask for a screenshot of the tickets first", "Asking is fine. A screenshot can be copied or sold to several people. Look for the official route as well."),
      hmm("Check whether the seller’s account is new, or has other posts", "That’s a good clue to look at. A real-looking account can still be hacked or bought, so it can’t be the only check."),
      ok("Skip it, and use the event’s official resale instead", "Yes. Official resale is the route the event itself runs, so start there, even if there’s a small fee."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "When a gig sells out, fake resale posts appear fast.",
      "A bank transfer to a stranger is hard to get back. So slow down before sending one, and look for the event’s own resale first.",
    ] },
    { kind: "choice", title: "Search for the gig", lead: "You search for the event. The top result looks like the official page. What do you do?", cards: [{ from: "Search result, marked “Ad” (made up)", text: "Official Tickets: Sold Out? Get Yours Today. Only 4 left." }], options: [
      hmm("Check for the padlock in the address bar", "A padlock shows the connection is private, not who runs the site. Read the address carefully too."),
      no("Buy from it, the word “official” is in the title and it says only 4 left", "Anyone can put a word in a title. Find the real page another way."),
      no("Pay by bank transfer, as it offers a small discount for that", "A discount for the way that is hardest to get back is a reason to pause. Use a card on a page you trust."),
      ok("Type the venue’s address yourself and find resale from there", "Yes. The rule “use official resale” only works if you arrive at the real one."),
    ] },
    { kind: "choice", title: "A friend of a friend", lead: "Tonight’s gig. A friend of a friend, who you’ve never met, has a spare ticket and says they’re on their way out. What do you do?", cards: [{ from: "Message (made up)", text: "Send £60 now and I’ll forward the ticket as soon as I'm on the train" }], options: [
      no("Send half now to show good faith, and the rest when it arrives", "Half can still be lost. Ask for the ticket to arrive first."),
      hmm("Ask your friend to vouch for them before you pay anything", "A good step. Their word helps. Their account could be hacked, so check the ticket arrives in your account."),
      ok("Ask for the ticket through the ticketing app first, then pay", "Yes. Money and ticket should move at the same time, in a way you can check."),
    ] },
    { kind: "say", title: "Explain it, then plan", prompt: "Explain to the adult why “bank transfer only” is a warning sign, then finish: “If a ticket offer says first to DM or bank transfer only, then I ...”", example: ["Example: “If it’s a scam, a bank transfer is much harder to get back than paying by card or through official resale. If a ticket offer says first to DM or bank transfer only, then I walk away and use official resale.”"] },
    done17("find the official resale for one event you’d go to.", "name the two warning signs from the post, then find one more event."),
  ],
  mission: { title: "Know the official route", steps: [
    "Pick one event you’d like to go to.",
    "Find its official ticket and resale site.",
    "Check whether your card gives you a way to ask for your money back.",
    "Show the page to one friend by Friday, so you both know where to go.",
    "Agree one if-then: “If a ticket offer says bank transfer only, then I walk away and use official resale.”",
  ] },
  talk: ["Where would you look first for a ticket to a sold-out gig?", "What would make you walk away from an offer?", "Adult: if your young person says they’ve been caught out, say “thanks for telling me, let’s sort the next step”. If any money has gone, or they shared card or bank details, they should call their bank straight away on the number on their card, or 159 if their bank takes part. Don’t press for details. Stop if it gets heated."],
}, {
  id: "moving-out-accounts", title: "Accounts when you leave home", pillar: "setup", minutes: 15,
  summary: "New accounts, shared houses and shared streaming logins. After this, you can name two accounts to move to your own details, and the first thing to change in a shared house.",
  practice: [
    { kind: "choice", title: "Recovery details", lead: "First, recall: what is your check before paying someone new? Say it, then try this. You’re packing to move out. Your Apple or Google account still recovers to a parent’s phone number. What do you do?", options: [
      hmm("Leave it for now, a parent can read you a code if you’re ever locked out", "That works while the number stays the same and they are around. If they change number, you could be locked out. Plan to move it."),
      ok("Add your own number first, then agree with them when theirs comes off", "Yes. Your own number first, so you’re never without a way in."),
      no("Delete the recovery number and add nothing", "Then it can be much harder to get back in if you forget your password. Add your own before you remove theirs."),
      ok("Add your own number and leave theirs as a back-up", "That’s a fair choice if you both want it. Check what they could see or reset, and talk about it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Leaving home often means a family account becomes yours, or you join a new shared house.",
      "Whoever gets the recovery codes can get into the account. Make sure those details are yours, and shared logins are ones you are happy to share.",
    ] },
    { kind: "choice", title: "Shared house Wi-Fi", lead: "Your new house has the router’s default password on a sticker. What do you do?", options: [
      no("Leave it. It’s on the router in the house, so it’s only people living here who have seen it", "Anyone who has been in the house, including earlier tenants, could have read it. Change it."),
      hmm("Set up a guest network for visitors and keep the main one as it is", "A guest network is a good idea. The sticker password still opens the main network, so change that too."),
      ok("Change the Wi-Fi and router admin passwords together, and share the new one", "Yes. Do it together, so everyone knows the new one."),
    ] },
    { kind: "choice", title: "A housemate moves out", lead: "Sam, who shared your streaming login and the bills app, has moved out. Sam’s family still use the login on their TV. What do you do?", options: [
      hmm("Message Sam and ask them to delete the app and the saved login on their devices", "Asking is kind. Deleting the app on Sam’s phone doesn’t remove the login on other devices. Change the password as well."),
      ok("Change the password, sign out all devices and tell the housemates staying", "Yes. This isn’t about Sam. A login should only be held by the people who share the house now."),
      no("Leave it, Sam is a friend and wouldn’t misuse it", "Sam may well be a friend. The login may still be saved on TVs and phones you can’t see. Change it, and tell Sam."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then say it aloud to the adult: “If I move home, change number or someone leaves the house, then I ...”", example: ["Example: “If I move home, change number or someone leaves the house, then I check recovery details and shared logins, and change what is still theirs.”"] },
    done17("move one account’s recovery details to your own.", "say which two accounts you moved, and name one you haven’t yet."),
  ],
  mission: { title: "Make it yours", steps: [
    "List accounts that recover to someone else’s phone or email.",
    "Agree which to change, together.",
    "Update one today, and one more by the weekend.",
    "Agree one if-then: “If I change number or move, then I update my recovery details that week.”",
  ], link: { href: "/library/platforms/broadband-router", label: "Open the router guide" } },
  talk: ["Which accounts still recover to someone else’s phone or email?", "Who needs a say before you change a shared login?", "Adult: if the plan has a gap, say “good find, let’s fix that one” and leave it there. Stop if it feels like a test."],
}, {
  id: "be-the-helper", title: "Being the family’s helper", pillar: "grow", minutes: 15,
  summary: "You may become the person relatives ask for help. After this, you can help without taking over, and say the one thing you never keep.",
  practice: [
    { kind: "choice", title: "His new online banking", lead: "First, recall: what is your check before paying someone new? Say it, then try this. Your grandad is setting up online banking. He asks you to choose a password for him and write it in his diary. What do you do?", options: [
      no("Choose it for him and keep a copy in your phone, just in case he forgets", "That puts the key to his money in your hands. A password works best when only he holds it."),
      ok("Sit with him while he picks his own password or passkey and types it", "Yes. His sign-in, chosen with him, that you don’t keep."),
      hmm("Write the password in his diary for him, as he asked", "It’s his choice, and many people keep a written list at home. Let him pick it, and keep the diary away from the bank card."),
      no("Set up his account with your email so you can reset it for him", "Then you hold the way into his money. Use his own email and phone."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Older relatives often ask younger people for tech help. You can help them stay in charge of their own things.",
      "Showing beats doing it for them. Never keep their passwords or codes. They can always say no, and so can you.",
    ] },
    { kind: "choice", title: "Setting up his phone", lead: "Grandad then says: “Just do it all for me, love.” What do you do?", options: [
      hmm("Do it for him quickly this once, then show him properly next time he asks", "Quicker today. Without trying it himself, he may need you each time. Let him tap at least one step."),
      ok("Do it together with him tapping, and write the steps down in his words", "Yes. Then he can do it again without you."),
      no("Take his phone home and finish it there", "You’d have his phone and everything on it. Do it with him there, so he sees each step."),
    ] },
    { kind: "choice", title: "When you’re not there", lead: "Gran rings you on her mobile. A caller on her landline says he is from her bank, and wants a code from one of her texts. You are at work. What do you tell her?", options: [
      no("Hang up, then ring the bank back from the landline straight away", "Hanging up is right. With some calls the line can stay open, so the next call could reach the same person. Use another phone. If the landline is her only phone, she should first ring someone whose voice she knows, or wait at least 10 to 15 minutes."),
      no("Read the code to him so he can check it’s her", "She shouldn’t read a code out to someone who rang her. She should hang up, use a different phone if she can, and call the bank on the number on her card."),
      no("Stay on the line and ask him lots of questions to see if he’s really from the bank", "A good scammer has answers. She should hang up, use a different phone if she can, and call the bank on the number on her card."),
      ok("Hang up, use her mobile, and ring the number on her card", "Yes. Her mobile is a separate line. “Call back” on its own isn’t enough if the landline is still open."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then explain the callback rule to the adult as you would to a grandparent: “If a relative asks me to set up or fix something with money or logins, then I ...”", example: ["Example: “If a relative asks me to set up something with money or logins, then I sit with them, they tap, and I never keep their passwords or codes.”", "The callback rule: “If anyone asks for money or a code, hang up. Call back from a different phone, on a number you already have. If the landline is your only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.”"] },
    done17("help one relative check one setting, with them doing it.", "say the one thing you never keep, and name who you helped."),
  ],
  mission: { title: "Help one person", steps: [
    "Choose one relative who might want help.",
    "Ask what they’d like to be able to do.",
    "Show them one thing, and let them do it, this week.",
    "Agree one if-then: “If a relative asks me to take over, then I show them and they tap.”",
  ], link: { href: "/code-word", label: "Make a callback card for them" } },
  talk: ["Who in the family asks you for tech help, and what do they find hardest?", "How do you help without holding their passwords?", "Adult: if your young person feels stuck helping, say “you can always say not today” and agree one small task. Stop if it turns into a row."],
}];

/* ---------- Adults ---------- */

/** A wrong turn for adults: says what it can do, then what to try. No "trick" wording: nobody here is being fooled. */
const miss = (label: string, feedback: string): Option =>
  ({ label, outcome: "retry", feedback });

const ADULTS: Activity[] = [{
  id: "talk-without-a-row", title: "Talk about online life without a row", pillar: "grow", minutes: 12,
  summary: "Curiosity first, rules second. After this, you can open a chat, stay calm when they say “it’s nothing”, and repair it if it goes wrong.",
  practice: [
    { kind: "choice", title: "Something happened", lead: "Your 12-year-old comes out of their room, fed up. They say someone in a game chat said something nasty. What do you say first?", options: [
      miss("“Right, that’s it. No more gaming tonight.”", "It can feel like looking after them. It can also teach them to keep quiet next time. Try again: start with thanks, then ask what happened."),
      hmm("“Who was it? Show me the chat.”", "Wanting to see it is natural. Asking first can feel like an inspection. Try asking what happened, and let them offer to show you."),
      ok("“Thanks for telling me. What happened?”", "Yes. Thanks makes telling feel worth it, and “what happened?” is open. It doesn’t sound like blame."),
      hmm("“Just ignore it. People are like that.”", "Ignoring can be right in the end. But they came to you, so they need to be heard first. Ask what happened before you give advice."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can start a talk calmly, keep it going when they close up, and put it right if you got it wrong.",
      "Three things help most. Talk little and often, not one big talk. Ask open questions, like “what happened?”, rather than “why did you do that?”. And say the line that matters most: “You won’t be in trouble for telling me.”",
      "That line is a promise about trouble, not about action. If a child is at risk, you still act. If they’re in danger now, call 999.",
      "You’ll try the hard moments next. You can get any of them wrong here. Nothing is stored.",
    ] },
    { kind: "choice", title: "“It’s nothing”", lead: "Your opener worked a little. But now they shrug and say, “It’s nothing.” You can see it isn’t. What do you say?", options: [
      ok("“Okay. You’re not in trouble. I’m here when you want to talk.”", "Yes. You didn’t push, and you said the line that makes telling easier."),
      miss("“It’s clearly not nothing. Tell me what’s going on, right now.”", "Pushing can make a closed door close harder. Try again: step back, say they’re not in trouble, and leave the door open."),
      hmm("“Okay, if you say so. Shout if you want anything.”", "Giving space is fine. Add one line so they know the door is open, like “I’m around later if you want.”"),
      miss("“Why won’t you just tell me? I’m only trying to help.”", "“Why” can sound like blame, even when you don’t mean it. Try again: say you’re not in a rush, and that you’re not cross."),
    ] },
    { kind: "choice", title: "Putting it right", lead: "Last week you snapped when your child told you about a message, and they haven’t mentioned anything since. Tonight you’re in the car together. What do you say?", options: [
      miss("“Well, you shouldn’t have been on that so late anyway, should you?”", "That puts the blame back on them, and they may stop telling you. Try again: own your part first, then ask."),
      ok("“I got last week wrong, and I’m sorry I snapped. Can we talk?”", "Yes. Saying sorry out loud shows them they can tell you things. A car journey, with no eye contact, can make talking easier."),
      hmm("“Let’s just forget about last week and move on, shall we?”", "That’s kindly meant. But they may still be waiting to see if you’ll snap again. Name it once, in a line, and say sorry."),
      miss("“I said sorry already, so what’s the problem?”", "That asks them to hurry up and forgive you. Try again: say what you’d do differently, then give them time."),
    ] },
    { kind: "choice", title: "When they haven’t told you", lead: "Your 15-year-old’s phone lights up on the table. You can’t help seeing a nasty message from someone. They haven’t told you. What do you do?", options: [
      hmm("Bring it up straight away, at the table, with the whole family there to hear", "Your worry is real. But a calm moment suits this more than a crowded table. Try a car journey, or while you’re cooking."),
      miss("Pick the phone up and read the rest", "It breaks trust, and they may hide things better next time. Try again: wait for a calm moment and tell them what you saw."),
      hmm("Say nothing and hope it passes", "Giving them room can be kind. But they may be dealing with it alone. Choose a calm moment and say one line."),
      ok("Pick a calm moment. Say what you saw, and that they’re not in trouble", "Yes. Telling them honestly beats saying nothing. Here the thank-you line doesn’t fit, because they didn’t tell you. So you start with what you saw."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say your opener for tonight aloud, as you’d say it to your child. Then finish: “If my child says ‘it’s nothing’, then I ...”", example: ["Example opener: “What’s the funniest thing you saw online this week?”", "Example plan: “If my child says ‘it’s nothing’, then I say they’re not in trouble, and I leave the door open.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what were the three things that help? (Little and often. Open questions. “You won’t be in trouble for telling me.”)",
      "Your mission: have one five-minute chat this week with no rules in it. The steps are below this practice round.",
      "Come back next week and try it again. If something real comes up, stop the practice and talk to them. If you do this with a partner or friend, keep it light: if an answer misses, just ask, “What would that sound like to a twelve-year-old?”",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "One chat, no rules", steps: [
    "Pick a relaxed moment with your child: a car journey, cooking, a walk.",
    "Ask one open question about what they like online.",
    "Just listen. Save any rules for another day.",
    "Tell your child, in your own words, “If anything online feels odd, you won’t be in trouble for telling me.”",
    "Agree one if-then for yourself: “If my child says ‘it’s nothing’, then I say they’re not in trouble and ask again another day.”",
  ], link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" } },
  talk: ["What did I say last time my child told me something hard, and what would I keep?", "What makes it hard for me to stay calm?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "settings-arent-everything", title: "Settings aren’t the whole answer", pillar: "setup", minutes: 10,
  summary: "Controls help, but teens find ways round them. After this, you can pair settings with agreements, and know what to do when a limit is beaten.",
  practice: [
    { kind: "choice", title: "Found a way round", lead: "Your 14-year-old is still playing after the screen time limit said “time’s up”. They’ve found a way round it. What do you do?", options: [
      miss("Add more restrictions and don’t tell them about it", "It can feel like closing a gap. It often starts a race, and it spends trust. Try again: say what you noticed, and ask about it."),
      ok("Ask what happened, then reset the limit together", "Yes. A limit they helped set is one they’re more likely to keep."),
      hmm("Take the phone away for the whole weekend, no questions", "That ends tonight’s problem. It doesn’t tell you why the limit was beaten. Add one calm question: “What was it getting in the way of?”"),
      hmm("Pretend you didn’t notice", "Giving a little room is fine. But then the limit means nothing. Say what you noticed, calmly, and ask."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can explain why each setting is there, and agree changes with your child.",
      "Family controls are useful, especially early on. But they can’t cover everything. They work best when children know why they’re there.",
      "Agreements made together last longer than settings set without telling them.",
    ] },
    { kind: "choice", title: "Somewhere with no settings", lead: "Your 11-year-old is sleeping at a friend’s house. Your home filter and limits won’t be there. What helps most?", options: [
      hmm("Ask the friend’s parents to copy all your settings and limits", "You can ask, and that’s fine. You can’t set up every place they’ll ever be. So also make sure your child knows why."),
      miss("Say no to sleepovers until you’ve checked every setting there", "That can leave them out, and settings still wouldn’t reach everywhere. Try again: think about what they can carry with them."),
      ok("Make sure they know who to tell if something upsets them", "Yes. Settings stay at home. What they know goes with them."),
    ] },
    { kind: "choice", title: "“That’s spying”", lead: "Your 16-year-old says you’ve got no right to see their screen time or their location. “That’s spying.” What do you say?", options: [
      ok("“Fair. Let’s look at what’s on and agree what stays.”", "Yes. You’re treating them as someone with a say, and you keep your worry in the conversation."),
      miss("“While you live under my roof, you do as you’re told.”", "That can end the talk, and they may just hide more. Try again: ask what feels unfair, and agree something together."),
      hmm("“Okay, I’ll turn everything off and we’ll see how it goes.”", "It shows you listened. But you may still want some of it. Go through the settings together and keep what you both agree on."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Choose one setting you use. Say aloud why, as you’d say it to your child. Then finish: “If my child gets round a limit, then I ...”", example: ["Example: “Purchases need my OK so nothing gets bought by accident.”", "Example plan: “If my child gets round a limit, then I ask what it was getting in the way of, and we agree a new one.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: why do agreements last longer than settings set without telling them?",
      "Your mission: explain each setting you’ve turned on to your child. The steps are below this practice round.",
      "Come back in a month and ask which setting still feels fair. If it gets heated, stop and come back another day. Nothing here needs fixing tonight.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Explain the settings", steps: [
    "List the controls you’ve turned on.",
    "Explain each one to your child in your own words, and why.",
    "Agree one you’ll relax when they reach the next age band.",
    "Agree one if-then: “If you find a way round a limit, then you tell me, and we change it together.”",
  ], link: { href: "/guides/screen-time-agreement", label: "Agree screen time together" } },
  talk: ["Which of my settings do I find hardest to explain?", "What would I be ready to relax as they grow?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "posting-about-children", title: "Posting about your children", pillar: "grow", minutes: 10,
  summary: "Photos you share now become part of their footprint later. After this, you can decide what to post, and ask them when they’re old enough.",
  practice: [
    { kind: "choice", title: "A funny photo", lead: "You’ve got a funny photo of your 9-year-old mid-tantrum. What do you do with it?", options: [
      miss("Post it on your public profile. Everyone will laugh", "It might be funny today. It’s also their worst moment, and it stays. Try again: ask them first, or keep it for family."),
      hmm("Post it, but leave their name off", "That helps a little. A photo can still show clues, like a school badge or a street, if they’re in the picture. Ask them as well."),
      ok("Ask them. If yes, share it with family only", "Yes. Asking now builds the habit for later. They may say no, and that’s a fine answer."),
      ok("Keep it in the family album", "Yes. Not everything needs posting. You can still laugh about it together."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can choose what to post about your children, and who can see it.",
      "Some children have photos online before they own a phone, shared by the adults around them.",
      "Some photos they’ll be glad of. Others they may not want classmates to see in five years. Asking them, and sharing with only the people you choose, keeps the choice with them.",
    ] },
    { kind: "choice", title: "Grandma’s post", lead: "Your mum posts a photo of your 7-year-old in school uniform, with their full name, on a public page. You can’t control her account. What do you do?", options: [
      miss("Message her: “Take that down now, it’s not your photo.”", "It may be hurtful, and she meant it kindly. Try again: thank her first, then explain."),
      ok("Thank her, and ask her to share with family only", "Yes. You keep it warm, and you give her something she can do. Offer to show her the setting."),
      hmm("Say nothing, because it’s only family who’ll see it", "A public page isn’t only family. Say a gentle word, and offer to show her the setting."),
    ] },
    { kind: "choice", title: "“Please delete it”", lead: "Your 13-year-old says they hate a photo of them you posted years ago, and wants it gone. What do you do?", options: [
      hmm("Say you’ll think about it, and talk at the weekend", "That can sound like no. Give them a clear answer, and a time, so they know it’s being heard."),
      miss("“It’s a lovely photo, you’re being silly about it”", "They’ve shown you what matters to them. Try again: thank them for saying, and ask which others bother them."),
      ok("Thank them, hide the photo, and ask about others", "Yes. Doing it quickly shows them they can ask. And you’ve found out what else matters."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say your family rule for photos of your children, as you’d tell them. Then finish: “If I want to post a photo of my child, then I ...”", example: ["Example: “We ask first, and only share with family.”", "Example plan: “If I want to post a photo of my child, then I ask them, and I choose who can see it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: who gets to decide, and what do you do first?",
      "Your mission: review your last ten posts that include your children. The steps are below this practice round.",
      "Come back at the start of next term and ask them again. If they get upset about an old photo, just listen, then act on it.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Review your posts", steps: [
    "Look back at your last ten posts with your children in them.",
    "Check who can see them, and make any private you’re not sure about.",
    "Tell your child your rule in your own words, and ask if there’s a photo they’d like gone.",
    "Agree one if-then: “If I want to post a photo of you, then I ask you first.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["Which of my posts would I think about again?", "Who sees what I share about my children?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
}, {
  id: "help-without-taking-over", title: "Help an older relative without taking over", pillar: "setup", minutes: 10,
  summary: "Help them stay independent: show, don’t do, and never hold their passwords. After this, you can help in a way that keeps them in charge.",
  practice: [
    { kind: "choice", title: "Passwords", lead: "Your mum offers to give you all her passwords “just in case”. What do you say?", options: [
      hmm("“No thanks, that’s your business”", "It respects her. But she’s trying to plan for a problem, and a flat no leaves that worry. Offer another way back in."),
      ok("“Thanks. Let’s set up a way back in that you control”", "Yes. For example an Apple Recovery Contact, who can give her a code to reset her password but can’t open her account. Or a recovery email or phone number she chooses."),
      miss("“Yes please, write them all down for me”", "A list in your hands makes you the one who can get into everything. If it’s lost, others could too. Try again: help her set up a way back in that she controls."),
      miss("“Use one simple password for everything, so it’s easy”", "One password for everything means one slip opens everything. Try again: help her choose a long one for her email, and show her how to recover the rest."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Aim: after this, you can help a parent or grandparent online and leave them in charge.",
      "Helping can drift into doing everything for them. They stay more confident when they can do things themselves, and when they know the callback rule: if anyone asks for money or a code, hang up. Call back from a different phone, on a number you found yourself, such as the one on your card. If a landline is the only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.",
      "Show, don’t do. Avoid holding their passwords.",
    ] },
    { kind: "choice", title: "The phone call", lead: "Your grandad rings you, worried. Someone said they’re from his bank and told him to move his money to a “safe account”. You’re not there. What do you say?", options: [
      miss("“You should never answer your phone to numbers you don’t know”", "That blames him, and it makes him less likely to ring you next time. Try again: tell him what to do right now."),
      miss("“Ask for their name and a number you can ring them back on”", "A number a caller gives you can lead straight back to them. Try again: use a number you found yourself, such as the one on the back of his card."),
      ok("“Hang up, use a different phone if you can, and ring the number on your card. I’ll ring too.”", "Yes. A real bank won’t mind. If the landline is his only phone, he should first ring someone whose voice he knows, or wait at least 10 to 15 minutes. He feels backed up, and the callback rule does the work."),
      hmm("“Stay on the line and tell me what they’re saying to you”", "Staying close is kind. The key step is that he hangs up, uses a different phone if he can, and calls the bank on a number he already has. If the landline is his only phone, he should first ring someone whose voice he knows, or wait at least 10 to 15 minutes."),
    ] },
    { kind: "choice", title: "“I can do it myself”", lead: "A week later, he says, “I can do it myself, I don’t want you looking over my shoulder.” What do you say?", options: [
      hmm("“Okay, I’ll leave you to it then, if that’s what you want”", "You’re respecting him. But he may not know where to turn when stuck. Add that you’re at the end of the phone."),
      ok("“Good. Ring me before you pay or share anything.”", "Yes. He stays in charge, and he knows he won’t be told off for ringing."),
      miss("“Last time you got caught out, so I’m doing it for you”", "It takes over, and it brings up something that’s hard. Try again: let him lead, and offer to be there."),
    ] },
    { kind: "say", title: "Say it aloud", prompt: "Say how you’d describe your role to them, as you would to your relative. Then finish: “If they ask me to do it all for them, then I ...”", example: ["Example: “I’m here to show you, and you can always call me before you pay or share anything.”", "Example plan: “If they ask me to do it all for them, then I show them one step and let them do it.”"] },
    { kind: "end", title: "Now do it for real", body: [
      "Recall, without looking back: what does “show, don’t do” mean, and who keeps the passwords?",
      "Your mission: use the relative-going-online programme together. The steps are below this practice round.",
      "Come back next month and ask what they’ve done on their own. If they don’t want help, that’s allowed. Just leave the callback card where they can find it.",
    ], links: [{ label: "See the mission", href: "#mission" }] },
  ],
  mission: { title: "Start the programme", steps: [
    "Open Programmes and start “A relative going online” for them.",
    "Do the first step together.",
    "Leave them the callback card, and tell them the callback rule in your own words.",
    "Agree one if-then: “If you’re ever unsure about a call or message, then you ring me before you pay or share anything.”",
  ], link: { href: "/library/programmes", label: "Open Programmes" } },
  talk: ["Where do I step in too fast?", "What would help me trust them to try?", "Who could I talk to? A friend, or someone else in the family. If money or bank details are at risk, your relative should ring their bank first, using the callback rule on this page."],
}];

export const TRACKS: readonly Track[] = [
  { id: "8-10", name: "Ages 8 to 10", ages: "Ages 8 to 10, with an adult", band: "5-10", route: "together", course: "Together",
    how: "Sit side by side. The adult reads aloud. About 10 minutes each.", activities: AGES_8_10 },
  { id: "11-12", name: "Ages 11 to 12", ages: "Ages 11 to 12, with an adult", band: "11-12", route: "together", course: "Together or Alongside",
    how: "Side by side, or the child leads with an adult nearby. 10 to 15 minutes each.", activities: AGES_11_12 },
  { id: "13-14", name: "Ages 13 to 14", ages: "Ages 13 to 14, adult alongside", band: "13-14", route: "alongside", course: "Alongside",
    how: "The teen leads, the adult joins for the talk. 10 to 15 minutes each.", activities: [...AGES_13_14, ...L1_13_14, ...L3_13_14] },
  { id: "15-16", name: "Ages 15 to 16", ages: "Ages 15 to 16, adult alongside", band: "15-16", route: "hard-cases", course: "Hard cases",
    how: "The teen leads. Talk it through together after. About 15 minutes each.", activities: [...AGES_15_16, ...L1_15_16, ...L3_15_16] },
  { id: "17-18", name: "Ages 17 to 18", ages: "Ages 17 to 18, adult alongside", band: "17-18", route: "hard-cases", course: "Hard cases",
    how: "Getting ready for independence. Talk it through together after. About 15 minutes each.", activities: [...AGES_17_18, ...L1_17_18, ...L3_17_18] },
  { id: "adults", name: "For adults", ages: "Parents, carers and helpers", route: "alongside", course: "any route, alongside your child",
    how: "On your own, or with another adult. About 10 to 15 minutes each.", activities: [...ADULTS, ...L1_ADULTS, ...L2_ADULTS, ...L3_ADULTS] },
];

export const findTrack = (id: string) => TRACKS.find((t) => t.id === id) ?? null;
export const findActivity = (track: string, activity: string) => {
  const t = findTrack(track);
  const a = t?.activities.find((x) => x.id === activity);
  return t && a ? { track: t, activity: a } : null;
};

/** The single route the course player shows for an activity. */
export function activityRoute(track: Track, activity: Activity): Route {
  return { id: track.route, name: track.name, ages: track.ages, how: track.how, steps: activity.practice };
}

/** The names a browser component needs to show progress, without the lesson text. */
export interface TrackSummary { id: TrackId; name: string; band: Track["band"]; activities: { id: string; title: string; mission: string }[] }
export const trackSummary = (t: Track): TrackSummary => ({
  id: t.id, name: t.name, band: t.band, activities: t.activities.map((a) => ({ id: a.id, title: a.title, mission: a.mission.title })),
});
