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
import { hmm, no, ok, type Route, type Step } from "../../components/course/types";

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
      { label: "Take a screenshot of J’s picture to show a grown-up", outcome: "retry", feedback: "Don’t save the picture. Tell a grown-up what happened instead." },
      ok("Tell a grown-up you trust what happened", "Yes. You can tell them without joining in or showing the picture."),
      ok("Message J privately to check they’re OK", "That’s kind. Telling a grown-up as well helps sort it."),
    ] },
    { kind: "choice", title: "When it’s your friend", lead: "It’s your best friend who posted the picture of J. They message you: “It’s just a joke, don’t make it a thing.” What do you do?", options: [
      no("Say nothing so you don’t fall out", "Saying nothing can feel easier, and it’s hard when it’s your friend. J still needs help, and a grown-up can give it."),
      hmm("Ask your friend to delete it", "That’s a good start. You can still tell a grown-up, even if they delete it."),
      ok("Tell a grown-up what you saw", "Yes. It’s harder when it’s a friend, and telling a grown-up is still right."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words: “If someone in a chat is being picked on, then I ...”", example: ["Example: “If someone in a chat is being picked on, then I don’t join in, I don’t save the picture, and I tell a grown-up I trust.”"] },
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

const AGES_15_16: Activity[] = [{
  id: "easy-money", title: "“Easy money” job offers", pillar: "spot", minutes: 15,
  summary: "A real job doesn’t ask you to pay to start. Fees upfront are the warning sign.",
  practice: [
    { kind: "read", title: "When a job costs you money", body: [
      "Part-time work from home can be real. But some “jobs” are built to take money from you, not pay you.",
      "The common sign: you have to pay something first, for a starter kit, training or a sign-up fee.",
    ] },
    { kind: "choice", title: "A job post", cards: [{ from: "Post in a local jobs group (made up)", text: "Earn from home packing orders! Flexible hours. Just £30 for your starter kit, refunded after your first week." }], options: [
      no("Pay the £30, it gets refunded", "Once it’s paid, it’s hard to get back. A real employer pays you, not the other way round."),
      ok("Don’t pay, and look the company up somewhere else", "Yes. Search the company’s name plus “reviews” or “scam”, and ask an adult."),
      hmm("Message them to ask if it’s real", "They’ll say yes. Check somewhere they don’t control."),
    ] },
    { kind: "choice", title: "Already paid", lead: "A friend paid the £30 yesterday and now the post has gone.", options: [
      ok("Tell them to call their bank now and tell an adult", "Yes. The sooner the bank knows, the more it can try."),
      no("Tell them to keep quiet, it’s only £30", "Telling the bank and an adult can help, and may stop others being caught too."),
    ] },
    { kind: "say", title: "Say no out loud", prompt: "Teen, say your rule for job offers.", example: ["Example: “If a job wants me to pay first, it’s not a job.”"] },
    end("check your bank app’s security settings together."),
  ],
  mission: { title: "Bank app check", steps: [
    "Open your bank app’s security settings together.",
    "Turn on payment notifications and check the app lock.",
    "Save the number on the back of your bank card in your contacts, and 159, which connects you to many UK banks if you think it’s a scam.",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["Have you seen job offers like this online?", "What would a real first job ask you for?"],
}, {
  id: "search-yourself", title: "Search yourself", pillar: "grow", minutes: 15,
  summary: "Colleges and employers may look you up. See what they’d find, and tidy it.",
  practice: [
    { kind: "read", title: "Your footprint", body: [
      "Everything public you post adds up to a picture of you. Later, colleges, employers and others might look you up.",
      "You can check what’s out there and change some of it.",
    ] },
    { kind: "choice", title: "An old post", lead: "You find a public post from when you were 12, with your full name and school.", options: [
      ok("Delete it or make it private", "Yes. Tidying your own posts reduces what’s easy to find."),
      hmm("Leave it, nobody looks at old posts", "Some people do. It takes a minute to change."),
    ] },
    { kind: "choice", title: "A tag", lead: "A friend tagged you in a photo you don’t like.", options: [
      ok("Remove the tag and ask them to take it down", "Yes. Most apps let you remove tags."),
      no("Do nothing, it’s their post", "You can still remove the tag and ask."),
    ] },
    { kind: "say", title: "What do you want found?", prompt: "Teen, say one thing you’d be glad for someone to find about you online.", example: ["Example: “My music, my sports results, my volunteering.”"] },
    end("search your name and tidy what you find."),
  ],
  mission: { title: "Footprint check", steps: [
    "Search your full name in a private browser window.",
    "Change or delete anything you don’t want public.",
    "Review tags and who can tag you.",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["What surprised you?", "What would you like your online self to say?"],
}, {
  id: "two-step", title: "Two-step and passwords", pillar: "setup", minutes: 15,
  summary: "Passkeys where an app offers them, otherwise a different password for each account plus two-step sign-in, make an account much harder to take.",
  practice: [
    { kind: "read", title: "One password everywhere?", body: [
      "If you use the same password everywhere, one leak opens every account.",
      "Two fixes: a different password for each account (a password manager remembers them), and two-step sign-in.",
    ] },
    { kind: "choice", title: "A leak", lead: "A site you used once says its passwords leaked. You used the same password for your email.", options: [
      ok("Change your email password now and turn on two-step", "Yes. Email is the key to everything else."),
      no("Ignore it, you never use that site", "The leaked password still opens your email."),
    ] },
    { kind: "choice", title: "Choosing a password", options: [
      ok("A passkey if the app offers one, or a long password saved in a password manager", "Yes. The NCSC says passkeys first; a password manager makes long passwords easy."),
      no("Your name and birth year", "Easy to guess from your profile."),
    ] },
    { kind: "say", title: "Explain it", prompt: "Teen, explain two-step sign-in to the adult in one sentence.", example: ["Example: “Even with my password, they’d need the code from my phone.”"] },
    end("turn on two-step for your email and main social app."),
  ],
  mission: { title: "Lock down two accounts", steps: [
    "Turn on two-step sign-in for your email.",
    "Do the same for your main social app.",
    "Set up a passkey where an app offers one, or try a password manager, such as the one built into the phone.",
  ] },
  talk: ["Which accounts would you most hate to lose?", "Does anyone else know your passwords?"],
}, {
  id: "buying-and-selling", title: "Buying and selling online", pillar: "spot", minutes: 15,
  summary: "Keep the payment and the chat inside the app. Moving off it is the warning sign.",
  practice: [
    { kind: "read", title: "Marketplaces", body: [
      "Selling old clothes or buying a second-hand console is normal. Many problems start when someone moves the deal off the app.",
      "Inside the app, there’s often some buyer protection. Outside, there usually isn’t.",
    ] },
    { kind: "choice", title: "A buyer", message: { from: "Buyer (made up)", text: "I'll pay extra if you take payment by bank transfer instead, and message me on WhatsApp, easier" }, options: [
      no("Agree, extra money", "Moving off the app is the common sign of a scam."),
      ok("Keep the chat and payment in the app", "Yes. Say: “I only sell through the app.”"),
    ] },
    { kind: "choice", title: "A bargain", lead: "A console is half the usual price, but the seller wants payment first by bank transfer.", options: [
      ok("Walk away, or pay only through the app’s checkout", "Yes. Too cheap plus pay-first by transfer is a pattern."),
      hmm("Ask for more photos", "Photos can be copied. The payment method is what matters."),
    ] },
    { kind: "say", title: "Your line", prompt: "Teen, say your line for someone who wants to move off the app.", example: ["Example: “Sorry, I only pay and chat through the app.”"] },
    end("check the buyer and seller protection on the app you use."),
  ],
  mission: { title: "Know your app’s protection", steps: [
    "Open the help pages of the marketplace you use.",
    "Find what protection you get if you pay in the app.",
    "Agree with an adult: anything over a set amount, you check together first.",
  ] },
  talk: ["Have you bought or sold anything online?", "What went well?"],
}];

/* ---------- Ages 17 to 18 ---------- */

const AGES_17_18: Activity[] = [{
  id: "payment-apps", title: "Payment apps and requests", pillar: "spot", minutes: 15,
  summary: "Bank transfers are hard to reverse. Check who you’re paying before you send.",
  practice: [
    { kind: "read", title: "Money moves fast", body: [
      "Bank transfers and payment apps move money in seconds. That’s handy, and it’s why scammers like them.",
      "Before you pay someone new, check who they are on a number or app you already trust.",
    ] },
    { kind: "choice", title: "Rent deposit", message: { from: "Landlord (made up)", text: "Lots of interest in the room. Send the £400 deposit today to secure it, viewing next week." }, options: [
      no("Pay to secure it", "Pay-before-viewing is a common rental scam."),
      ok("View it first, and pay through a letting agent or with a contract", "Yes. See it, check the landlord, then pay."),
    ] },
    { kind: "choice", title: "Your bank warns you", lead: "The bank app says: “The account name doesn’t match.”", options: [
      ok("Stop and check with the person on a known number", "Yes. The warning is there for a reason."),
      no("Send anyway, banks are cautious", "The name check is a warning worth stopping for."),
    ] },
    { kind: "say", title: "Your check", prompt: "Say your check before paying someone new.", example: ["Example: “I see it or meet them, I check the name matches, and I never pay just because I’m rushed.”"] },
    end("set up payment alerts and a spending limit."),
  ],
  mission: { title: "Payment set-up", steps: [
    "Turn on instant payment notifications in your bank app.",
    "Check the daily transfer limit and lower it if you can.",
    "Save 159 in your contacts. It connects you to many UK banks if you think a call or message is a scam.",
  ], link: { href: "/first-hour", label: "Open the first-hour steps" } },
  talk: ["What would you do if you paid a scammer?", "Who would you call first?"],
}, {
  id: "tickets", title: "Tickets and festivals", pillar: "spot", minutes: 10,
  summary: "Fake resale tickets are common. Use official resale, and pay in a way you can get back.",
  practice: [
    { kind: "read", title: "Sold out, then not", body: [
      "When a gig sells out, fake resale posts appear fast.",
      "Official resale sites, and paying by card, can give you ways to get your money back that a bank transfer to a stranger doesn’t.",
    ] },
    { kind: "choice", title: "A post", cards: [{ from: "Social post (made up)", text: "2x tickets, can't go anymore 😭 face value, bank transfer only, first to DM" }], options: [
      no("DM fast before someone else does", "First-to-DM and bank-transfer-only are pressure and no protection."),
      ok("Use the event’s official resale instead", "Yes. Official resale cancels the old ticket and issues a valid one to you, even if there’s a small fee."),
    ] },
    { kind: "say", title: "Explain the risk", prompt: "Explain to the adult why “bank transfer only” is a warning sign.", example: ["Example: “If it’s a scam, a bank transfer is much harder to get back than paying by card or through official resale. Even so, I’d call my bank straight away.”"] },
    end("find the official resale for one event you’d go to."),
  ],
  mission: { title: "Know the official route", steps: [
    "Pick one event you’d like to go to.",
    "Find its official ticket and resale site.",
    "Check whether your card gives purchase protection.",
  ] },
  talk: ["Have friends lost money on tickets?", "What’s your rule for buying from strangers?"],
}, {
  id: "moving-out-accounts", title: "Accounts when you leave home", pillar: "setup", minutes: 15,
  summary: "New accounts, shared houses and shared streaming logins. Set it up so it’s yours.",
  practice: [
    { kind: "read", title: "Your accounts, your keys", body: [
      "Leaving home often means a family account becomes yours, or you join a new shared house.",
      "It’s a good time to make sure your recovery details are yours, and shared logins are ones you’re happy to share.",
    ] },
    { kind: "choice", title: "Recovery details", lead: "Your Apple or Google account still recovers to a parent’s phone number.", options: [
      ok("Agree with them and change it to yours, or add both", "Yes. Talk about it, then update it."),
      hmm("Leave it, it’s fine", "It might be. But if they change number, you could be locked out."),
    ] },
    { kind: "choice", title: "Shared house Wi-Fi", lead: "Your new house has the router’s default password on a sticker.", options: [
      ok("Change the Wi-Fi and router passwords together", "Yes. Previous tenants or visitors who saw the sticker could still have it."),
      no("Leave it, it works", "Everyone who saw the sticker can use it."),
    ] },
    { kind: "say", title: "Your handover", prompt: "Say which accounts you’ll move to your own details.", example: ["Example: “My phone account, my email recovery, and my bank app.”"] },
    end("move one account’s recovery details to your own."),
  ],
  mission: { title: "Make it yours", steps: [
    "List accounts that recover to someone else’s phone or email.",
    "Agree which to change, together.",
    "Update one today.",
  ], link: { href: "/library/platforms/broadband-router", label: "Open the router guide" } },
  talk: ["Which family accounts do you share?", "What should change when you move out?"],
}, {
  id: "be-the-helper", title: "Being the family’s helper", pillar: "grow", minutes: 15,
  summary: "You may become the person relatives ask for help. Help without taking over.",
  practice: [
    { kind: "read", title: "When Grandad asks", body: [
      "Older relatives often ask younger people for tech help. You can help them stay in charge of their own things.",
      "Showing beats doing it for them. And never take their passwords.",
    ] },
    { kind: "choice", title: "His new online banking", lead: "Your grandad is setting up online banking and asks you to choose a password for him and write it in his diary.", options: [
      ok("Help him set up a passkey if the bank offers one, or choose a long password with him that he types himself", "Yes. His sign-in, chosen with him, that you don’t keep."),
      hmm("Choose it for him and keep a copy just in case", "Kind, but it means you hold the key to his money. Better that he knows it and you don’t."),
    ] },
    { kind: "choice", title: "Setting up his phone", lead: "He asks you to just do it all for him.", options: [
      ok("Do it together, with him tapping", "Yes. Then he can do it again without you."),
      hmm("Do it for him quickly", "Quicker today, but he’ll need you every time."),
    ] },
    { kind: "say", title: "Explain the rule", prompt: "Explain the callback rule as you would to a grandparent.", example: ["Example: “If anyone asks for money or a code, hang up and call them back on a number you already have.”"] },
    end("help one relative check one setting, with them doing it."),
  ],
  mission: { title: "Help one person", steps: [
    "Choose one relative who might want help.",
    "Ask what they’d like to be able to do.",
    "Show them one thing, and let them do it.",
  ], link: { href: "/code-word", label: "Make a callback card for them" } },
  talk: ["Who in the family asks you for tech help?", "What do they find hardest?"],
}];

/* ---------- Adults ---------- */

const ADULTS: Activity[] = [{
  id: "talk-without-a-row", title: "Talk about online life without a row", pillar: "grow", minutes: 15,
  summary: "Curiosity first, rules second. Staying calm makes it easier for them to tell you next time.",
  practice: [
    { kind: "read", title: "The first reaction", body: [
      "When a child tells you something online went wrong, your first reaction decides whether they tell you next time.",
      "Calm first, questions second, consequences much later, if at all.",
    ] },
    { kind: "choice", title: "Something happened", lead: "Your 12-year-old says someone in a game chat said something nasty to them.", options: [
      ok("“Thanks for telling me. What happened?”", "Yes. Thanking them makes telling feel worth it."),
      no("“Right, no more gaming.”", "Removing the game can teach them not to tell you next time."),
      hmm("“Just ignore it.”", "Sometimes right, but first find out what happened."),
    ] },
    { kind: "say", title: "Practise your opener", prompt: "Say how you’d open a conversation about their online life tonight.", example: ["Example: “What’s the funniest thing you saw online this week?”"] },
    end("have one five-minute chat this week with no rules in it."),
  ],
  mission: { title: "One chat, no rules", steps: [
    "Pick a relaxed moment: a car journey, cooking, a walk.",
    "Ask one open question about what they like online.",
    "Just listen. Save any rules for another day.",
  ], link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" } },
  talk: ["What do you wish adults understood about your online life?", "What worries you about mine?"],
}, {
  id: "settings-arent-everything", title: "Settings aren’t the whole answer", pillar: "setup", minutes: 10,
  summary: "Controls help, but teens find ways round them. Pair them with agreements and co-use.",
  practice: [
    { kind: "read", title: "Controls and trust", body: [
      "Family controls are useful, especially early on. But they can’t cover everything, and they work best when children know why they’re there.",
      "Agreements made together last longer than settings set in secret.",
    ] },
    { kind: "choice", title: "Found a way round", lead: "Your 14-year-old has found a way round the screen time limit.", options: [
      ok("Talk about why the limit exists and agree a new one together", "Yes. A limit they helped set is one they’re more likely to keep."),
      no("Add more restrictions without saying", "That often starts an arms race."),
    ] },
    { kind: "say", title: "Explain a setting", prompt: "Choose one setting you use and explain why, as you would to your child.", example: ["Example: “Purchases need my OK because in-game buying is designed to be quick.”"] },
    end("explain each setting you’ve turned on to your child."),
  ],
  mission: { title: "Explain the settings", steps: [
    "List the controls you’ve turned on.",
    "Explain each one to your child, and why.",
    "Agree one you’ll relax when they reach the next age band.",
  ], link: { href: "/guides/screen-time-agreement", label: "Agree screen time together" } },
  talk: ["Which setting do you think is unfair?", "What would earn more freedom?"],
}, {
  id: "posting-about-children", title: "Posting about your children", pillar: "grow", minutes: 10,
  summary: "Photos you share now become part of their footprint later. Ask them when they’re old enough.",
  practice: [
    { kind: "read", title: "Their footprint starts with ours", body: [
      "Many children have a footprint online before they own a phone, made by the adults around them.",
      "Some photos they may be glad of. Others they may not want classmates to see in five years.",
    ] },
    { kind: "choice", title: "A funny photo", lead: "A funny photo of your 9-year-old mid-tantrum. Post it?", options: [
      ok("Ask them, and share it privately if they say yes", "Yes. Asking now builds the habit for later."),
      no("Post it publicly, it’s hilarious", "It might be. But it’s their moment too."),
    ] },
    { kind: "say", title: "Your rule", prompt: "Say your family rule for photos of the children.", example: ["Example: “We ask first, and only share with family.”"] },
    end("review your last ten posts that include your children."),
  ],
  mission: { title: "Review your posts", steps: [
    "Look back at your last ten posts with your children in them.",
    "Check who can see them, and make any private you’re not sure about.",
    "Agree a rule with your children for the future.",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "Read: what a photo gives away" } },
  talk: ["Are there photos of you online you don’t like?", "Who should we ask before posting?"],
}, {
  id: "help-without-taking-over", title: "Help an older relative without taking over", pillar: "setup", minutes: 10,
  summary: "Help them stay independent: show, don’t do, and never hold their passwords.",
  practice: [
    { kind: "read", title: "Their device, their choices", body: [
      "Helping a parent or grandparent online can drift into doing everything for them.",
      "They stay more confident, and less exposed to scams, when they can do things themselves and know the callback rule.",
    ] },
    { kind: "choice", title: "Passwords", lead: "Your mum offers to give you all her passwords “just in case”.", options: [
      ok("Set you up as an Apple Recovery Contact, or agree recovery details together", "Yes. An Apple Recovery Contact helps her get back in without seeing her account. On other accounts, a recovery email or phone can reset the password, so agree together whose it is."),
      hmm("Take them on a piece of paper", "Some families do. A way back in that she chose keeps her in charge."),
    ] },
    { kind: "say", title: "Your role", prompt: "Say how you’d describe your role to them.", example: ["Example: “I’m here to show you, and you can always call me before you pay or share anything.”"] },
    end("use the relative-going-online programme together."),
  ],
  mission: { title: "Start the programme", steps: [
    "Open Programmes and start “A relative going online” for them.",
    "Do the first step together.",
    "Leave them the callback card.",
  ], link: { href: "/library/programmes", label: "Open Programmes" } },
  talk: ["What would you like to be able to do online?", "What worries you most?"],
}];

export const TRACKS: readonly Track[] = [
  { id: "8-10", name: "Ages 8 to 10", ages: "Ages 8 to 10, with an adult", band: "5-10", route: "together", course: "Together",
    how: "Sit side by side. The adult reads aloud. About 10 minutes each.", activities: AGES_8_10 },
  { id: "11-12", name: "Ages 11 to 12", ages: "Ages 11 to 12, with an adult", band: "11-12", route: "together", course: "Together or Alongside",
    how: "Side by side, or the child leads with an adult nearby. 10 to 15 minutes each.", activities: AGES_11_12 },
  { id: "13-14", name: "Ages 13 to 14", ages: "Ages 13 to 14, adult alongside", band: "13-14", route: "alongside", course: "Alongside",
    how: "The teen leads, the adult joins for the talk. 10 to 15 minutes each.", activities: AGES_13_14 },
  { id: "15-16", name: "Ages 15 to 16", ages: "Ages 15 to 16, adult alongside", band: "15-16", route: "hard-cases", course: "Hard cases",
    how: "The teen leads. Talk it through together after. About 15 minutes each.", activities: AGES_15_16 },
  { id: "17-18", name: "Ages 17 to 18", ages: "Ages 17 to 18, adult alongside", band: "17-18", route: "hard-cases", course: "Hard cases",
    how: "Getting ready for independence. Talk it through together after. About 15 minutes each.", activities: AGES_17_18 },
  { id: "adults", name: "For adults", ages: "Parents, carers and helpers", route: "alongside", course: "any route, alongside your child",
    how: "On your own, or with another adult. About 10 to 15 minutes each.", activities: ADULTS },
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
