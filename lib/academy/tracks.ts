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
import { hmm, no, ok, type Option, type Route, type Step } from "../../components/course/types";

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
  id: "ad-or-opinion", title: "Ad or opinion?", pillar: "spot", minutes: 15,
  summary: "Creators are often paid to post. Spotting an ad helps you decide how much to trust it.",
  practice: [
    { kind: "read", title: "Paid posts", body: [
      "Creators can be paid to talk about products. UK rules say they should label it, with words like “ad” or “paid partnership”.",
      "Not every creator does. So it helps to look for the clues yourself.",
    ] },
    { kind: "choice", title: "A glowing review", cards: [{ from: "Creator post (made up)", text: "obsessed with this skin serum, cleared my skin in 3 DAYS 😍 use my code GLOW20 #gifted" }], options: [
      ok("It’s probably paid or gifted: the code and #gifted are clues", "Yes. A discount code usually means they earn from it."),
      no("They’d only say it if it was true", "They might believe it. But being paid changes what gets said."),
      hmm("It has lots of likes, so it works", "Likes show it’s popular, not that it works."),
    ] },
    { kind: "choice", title: "Before buying", lead: "You want to try it. What’s a sensible check?", options: [
      ok("Look for reviews from people who weren’t paid", "Yes, and check what the product actually claims on its own label."),
      no("Buy it now before the code runs out", "Hurry is a sales tool. The code will be back."),
    ] },
    { kind: "say", title: "Name the clues", prompt: "Teen, name two clues that a post might be paid.", example: ["Examples: “ad”, “gifted”, a discount code, a link to buy, “paid partnership”."] },
    end("find three posts in your feed and sort them: ad, maybe, or not."),
  ],
  mission: { title: "Sort your feed", steps: [
    "Scroll your feed together for five minutes.",
    "Sort what you see: clearly an ad, maybe paid, or not.",
    "Talk about which creators you trust and why.",
  ] },
  talk: ["Which creators do you trust most?", "Have you ever bought something because of a post?"],
}, {
  id: "lost-phone-plan", title: "If your phone is lost", pillar: "setup", minutes: 15,
  summary: "Know how you’d get your accounts back before you need to.",
  practice: [
    { kind: "read", title: "Your phone has the keys", body: [
      "Your phone often holds the codes that let you back into your accounts.",
      "If it’s lost, you need another way in. Setting that up now takes ten minutes.",
    ] },
    { kind: "choice", title: "Phone gone", lead: "You left your phone on the bus. You’re home. What first?", options: [
      ok("Use a grown-up’s device to find or lock it with Find My or Find Hub", "Yes. Lock it first, then try to find it."),
      hmm("Wait and hope someone hands it in", "They might. Turning on remote lock straight away helps keep others out once the phone connects."),
    ] },
    { kind: "choice", title: "Getting back in", lead: "Your accounts want a code sent to the lost phone.", options: [
      ok("Use the backup codes or recovery email you set up", "Yes. That’s why setting them up first matters."),
      no("Ask a stranger online to help you get in", "Anyone offering to recover accounts for you is likely to take them."),
    ] },
    { kind: "say", title: "Your plan", prompt: "Teen, say your three-step plan if your phone goes missing.", example: ["Example: “Lock it, tell a grown-up, then use my backup codes to get into my accounts.”"] },
    end("set up recovery for your two main accounts."),
  ],
  mission: { title: "Set up recovery", steps: [
    "For your two main accounts, check the recovery email and phone are ones you can get into.",
    "Save backup codes somewhere at home, not on the phone.",
    "Check Find My or Find Hub is on.",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["Which account would be worst to lose?", "Who would you call first?"],
}, {
  id: "screenshot-problem", title: "The screenshot problem", pillar: "grow", minutes: 10,
  summary: "Anything sent can be screenshotted and shared. Think about others’ messages and photos too.",
  practice: [
    { kind: "read", title: "Nothing really disappears", body: [
      "Even disappearing messages can be screenshotted. Once something is shared, you can’t control where it goes.",
      "That goes for other people’s messages too.",
    ] },
    { kind: "choice", title: "A private message", lead: "A friend sends you a private message about a falling-out. Someone asks you to share it.", options: [
      ok("Keep it private: it wasn’t sent for others", "Yes. Sharing it could hurt your friend."),
      no("Share it, it’s funny", "It might feel funny now. For your friend it might not be."),
    ] },
    { kind: "choice", title: "A photo of someone else", lead: "You took a silly photo of a friend. Post it?", options: [
      ok("Ask them first", "Yes. It’s their face. Asking first is fair."),
      hmm("Post it on a close-friends story only", "Smaller is better, but screenshots can still spread it. Ask first."),
    ] },
    { kind: "say", title: "Ask first", prompt: "Teen, say how you’d ask a friend before posting a photo of them.", example: ["Example: “Is it OK if I post this one? I can pick another.”"] },
    end("check who can see your stories and posts."),
  ],
  mission: { title: "Who sees your posts", steps: [
    "Open privacy settings on your main app together.",
    "Check who can see stories, posts and your friends list.",
    "Remove any followers you don’t actually know.",
  ], link: { href: "/guides/instagram-teen-accounts", label: "Open the Instagram guide" } },
  talk: ["Has a screenshot ever caused trouble at school?", "What would you do if a photo of you was shared without asking?"],
}, {
  id: "why-this-feed", title: "Why am I seeing this?", pillar: "grow", minutes: 10,
  summary: "Feeds learn from what you watch. You can steer them.",
  practice: [
    { kind: "read", title: "The feed learns", body: [
      "Apps notice what you watch, pause on and share, then show you more of it.",
      "That can be great for hobbies. It can also fill a feed with one thing until it takes over your evenings.",
    ] },
    { kind: "choice", title: "Your feed changes", lead: "After watching a few clips of one game, your feed is nothing but that game, and evenings vanish into it.", options: [
      ok("Use “not interested”, and watch more of what you actually like", "Yes. You can steer the feed."),
      hmm("Keep scrolling, it’ll change", "It might, but it learns from what you do. Steering helps it change faster."),
      ok("Talk to someone about how the evenings are going", "Yes. That matters as much as the settings."),
    ] },
    { kind: "say", title: "Steer it", prompt: "Teen, name one thing you’d like more of in your feed.", example: ["Example: “More football skills, less drama.”"] },
    end("tidy your feed for ten minutes together."),
  ],
  mission: { title: "Tidy the feed", steps: [
    "Find the “not interested” or “show less” option on your main app.",
    "Use it on three things you don’t want more of.",
    "Follow two accounts for something you love.",
  ], link: { href: "/guides/tiktok-family-pairing", label: "Open the TikTok guide" } },
  talk: ["What does your feed think you like?", "Is it right?"],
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
      "The check: see it or meet them, check the name matches, then pay. A hurry is a reason to slow down.",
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
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then say it aloud to the adult: “If someone new asks me to pay, or a message says to hurry, then I ...”", example: ["Example: “If someone new asks me to pay, or a message says to hurry, then I stop, and check the name and who they are on a number I already trust.”"] },
    done17("set up payment alerts and a spending limit.", "say your payment check without looking, then pick one thing to change."),
  ],
  mission: { title: "Payment set-up", steps: [
    "Turn on instant payment notifications in your bank app.",
    "Check the daily transfer limit and lower it if you can.",
    "Save the number on your bank card in your contacts, and 159, which connects you to many UK banks if you get an unexpected call about money.",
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
  talk: ["Where would you look first for a ticket to a sold-out gig?", "What would make you walk away from an offer?", "Adult: if your young person says they’ve been caught out, say “thanks for telling me, what would help now?” and don’t ask for details. Stop if it gets heated."],
}, {
  id: "moving-out-accounts", title: "Accounts when you leave home", pillar: "setup", minutes: 15,
  summary: "New accounts, shared houses and shared streaming logins. After this, you can name two accounts to move to your own details, and the first thing to change in a shared house.",
  practice: [
    { kind: "choice", title: "Recovery details", lead: "First, recall: what is your check before paying someone new? Say it, then try this. You’re packing to move out. Your Apple or Google account still recovers to a parent’s phone number. What do you do?", options: [
      hmm("Leave it for now, a parent can read you a code if you’re ever locked out", "That works while the number stays the same and they are around. If they change number, you could be locked out. Plan to move it."),
      ok("Add your own number first, then agree with them when theirs comes off", "Yes. Your own number first, so you’re never without a way in."),
      no("Delete the recovery number and add nothing", "Then there is no way back in if you forget your password. Add your own before you remove theirs."),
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
    { kind: "choice", title: "When you’re not there", lead: "Gran rings you from her landline. A caller says he is from her bank and wants a code from her phone. You are at work. What do you tell her?", options: [
      no("Hang up, then ring the bank back from the same phone straight away", "Hanging up is right. With some calls the line can stay open, so the next call could reach the same person. Use another phone, or wait and check for a dial tone first."),
      no("Read the code to him so he can check it’s her", "She shouldn’t read a code out to someone who rang her. Hang up, and call the bank yourself."),
      no("Stay on the line and ask him lots of questions to see if he’s really from the bank", "A good scammer has answers. Hang up, and call the bank yourself."),
      ok("Hang up, then use another phone or wait, and ring the number on her card", "Yes. The rule alone, “call back”, isn’t enough if the line is still open."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Finish this in your own words, then explain the callback rule to the adult as you would to a grandparent: “If a relative asks me to set up or fix something with money or logins, then I ...”", example: ["Example: “If a relative asks me to set up something with money or logins, then I sit with them, they tap, and I never keep their passwords or codes.”", "The callback rule: “If anyone asks for money or a code, hang up and call them back on a number you already have.”"] },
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
      "That line is a promise about trouble, not about action. If a child is in danger, you still act.",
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
      miss("“While you live under my roof, you do as you’re told.”", "That can end the talk, and the setting stays beaten. Try again: ask what feels unfair, and agree something together."),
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
      "Helping can drift into doing everything for them. They stay more confident when they can do things themselves, and when they know the callback rule: if anyone asks for money or a code, hang up and call back on a number you found yourself, such as the one on your card.",
      "Show, don’t do. Avoid holding their passwords.",
    ] },
    { kind: "choice", title: "The phone call", lead: "Your grandad rings you, worried. Someone said they’re from his bank and told him to move his money to a “safe account”. You’re not there. What do you say?", options: [
      miss("“You should never answer your phone to numbers you don’t know”", "That blames him, and it makes him less likely to ring you next time. Try again: tell him what to do right now."),
      miss("“Ask for their name and a number you can ring them back on”", "A number a caller gives you can lead straight back to them. Try again: use a number you found yourself, such as the one on the back of his card."),
      ok("“Hang up, and ring the number on your card. I’ll ring too.”", "Yes. A real bank won’t mind. He feels backed up, and the callback rule does the work."),
      hmm("“Stay on the line and tell me what they’re saying to you”", "Staying close is kind. The key step is that he hangs up and calls the bank on a number he already has."),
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
  talk: ["Where do I step in too fast?", "What would help me trust them to try?", "Who could I talk to? A friend, your child’s school safeguarding lead, or the NSPCC helpline on 0808 800 5000 (Monday to Friday, 10am to 4pm)."],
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
