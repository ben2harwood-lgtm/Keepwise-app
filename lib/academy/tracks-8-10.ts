/** Academy, ages 8 to 10, with an adult. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 8 to 10: together ---------- */

export const AGES_8_10: Activity[] = [{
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
