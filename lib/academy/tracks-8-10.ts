/**
 * Academy, ages 8 to 10, with an adult reading aloud. Copy rules: see tracks.ts. Every case is made up.
 *
 * Methods used (named for the review note): choose before the rule, a changed case in each activity, a teach-back,
 * an “If ..., then I ...” plan, and a recall question with a return visit. Each last choice checks the summary’s aim.
 * Saying no, waiting, leaving and not sharing or buying are always right answers here (decided 27 December 2026), so
 * some choices have two right answers. Real accounts, photos, games and shops are never needed for a mission.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 8 to 10: together ---------- */

export const AGES_8_10: Activity[] = [{
  id: "ask-before-you-tap", title: "Ask before you tap", pillar: "spot", minutes: 10,
  summary: "After this, you can stop when a box pops up in a game. You can say what it wants, and ask a grown-up you trust to check it.",
  practice: [
    { kind: "choice", title: "A box pops up in a game", lead: "You’re playing a made-up game where penguins deliver pizza. Your penguin has just dropped a large pizza in the sea. A box flashes up with a timer. What do you do first?", message: { from: "Pop-up in a made-up game", text: "Out of lives! Get more lives now. Offer ends in 0:30" }, options: [
      no("Tap the big button before the timer runs out", "Thirty seconds feels short, so this one is tempting. Look at the timer again. What would happen if you let it run out?"),
      ok("Stop, and ask a grown-up you trust", "Yes. You stopped first. Now there’s time to work out what the box wants."),
      hmm("Press the first little X you can see", "You don’t want what’s in the box, and that’s fine. But it’s easy to press the wrong thing. If you’re not sure, leave the box alone and ask a grown-up you trust. What could you do before you press anything?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The box had a timer. A timer can make you feel rushed, but you can stop before you tap.",
      "The rule: stop, say what the box wants, then ask a grown-up you trust to check it with you.",
      "Some boxes want money. Some want a tap. Some are fine. Checking is how you find out.",
      "If you’ve already tapped or bought something, tell a grown-up you trust now. If they don’t help, tell a different one, like a teacher.",
    ] },
    { kind: "choice", title: "A shop button", lead: "Your penguin skids into a shop. A button says: “Golden scooter, only £4.99. Buy now!” You really want that scooter. What do you do?", options: [
      hmm("Ask a friend if the scooter is any good", "A friend can tell you if it’s fast. But the box wants money. Even if it’s your own money, who do you ask before you tap?"),
      no("Press it, because £4.99 is only a little bit of money", "It’s a great scooter, and £4.99 can look small. It’s still real money. Even if it’s your own money, ask the grown-up who looks after buying before you tap."),
      ok("Ask the grown-up who looks after buying", "Yes. You spotted what the box wants: real money. The grown-up may say yes or no. You can also decide you don’t want it. Asking first is right every time."),
    ] },
    { kind: "choice", title: "The update you agreed", lead: "On Saturday, you and your grown-up agreed to update the penguin game. Now you sit down together and open the tablet’s own app store. It says: “Update ready. Free.” What do you do?", options: [
      ok("Check the game’s name together, then update it", "Yes. You had agreed it, you opened the app store yourselves, and you checked the name. Those are good reasons to say yes. Go, penguins!"),
      ok("Leave it, because any box at all could be a trick", "Yes. You can always wait, and you can ask again another day. If you do want it, you have good clues. You opened the app store yourselves, and you agreed this on Saturday."),
      no("Tap it fast, because updates are always fine", "This one may well be fine, but “always” is a big word. A box in a game could say “update” too. What could you both read first?"),
    ] },
    { kind: "choice", title: "When your grown-up isn’t there", lead: "Your grown-up is in the shower, singing very loudly. A new box says: “A free gift from your cousin! Tap to open.” Your cousin plays this game too. What do you do?", options: [
      no("Open it now, because you know your cousin and it’s a free gift", "You like your cousin, so it feels fine. The box says it’s from your cousin, but that doesn’t prove it. If you’ve already opened a box like this, tell a grown-up you trust now. What could you do before you tap?"),
      hmm("Ask your cousin if they sent it", "That’s a good thing to check. Ask your cousin a way you already know, like on the phone, and not through the box. The box may still want something from you. How could you find out what?"),
      ok("Leave it alone, and ask a grown-up you trust before you tap", "Yes. You stopped, and you’ll ask first. The gift can wait, even for a very long song. The answer may be yes or no. If you’ve already opened a box like this, tell a grown-up you trust now."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What do you do when a box pops up? Say it, point to it or think it. Then finish this: “If a box pops up in my game, then I ...”", example: ["Example: “If a box pops up in my game, then I stop, say what it wants, and ask a grown-up I trust to check it with me.”"] },
    end("check the penguin shop, and find out which purchases need a grown-up’s OK.", ["Without scrolling up, can you say the three things to do when a box pops up?", "Come back in a week and try the penguin game again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Check which purchases need a grown-up’s OK", steps: [
    "Start with the made-up penguin shop. A button says: “Golden scooter, only £4.99. Buy now!” What does it want? What would you do? Say it, point to it or think it. You can stop here if you like.",
    "For the grown-up, only if you’d like to check for real: do this by yourself, on your own device. Look for the setting that asks you to approve what your child buys. Apple calls it Ask to Buy. In Google’s Family Link, look for Purchases & download approvals. Stop if a change could put anyone at risk.",
    "For the grown-up: check what the setting covers, and who gets the requests. It won’t cover every way of paying. Google’s one only covers buying through Google Play’s own payment system. You don’t need to buy anything to check.",
    "Agree one if-then: “If a game box asks me to tap or buy, then I stop and ask.”",
  ], link: { href: "/library/platforms/apple-screen-time", label: "For Apple devices: open the Screen Time guide" } },
  talk: ["What does it feel like when a box hurries you?", "Which boxes in your games have been fine?", "Grown-up: if they pick a tricky one, say “That one is tempting. What does the box want?” If they tell you they once tapped something, say “Thank you for telling me. You did the right thing.” Stop there. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, check what happened by yourself, in the official app or website and not through the box. Could money or bank details be at risk? Whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest. If something was bought by mistake, look for the app store’s own refund page."],
}, {
  id: "what-a-picture-shows", title: "What a picture shows", pillar: "grow", minutes: 10,
  summary: "After this, you can find clues in a photo and in its words. Then you can choose if anyone sees it, with help from a grown-up you trust.",
  practice: [
    { kind: "choice", title: "The hedgehog cake", lead: "Imagine a photo. Kit is made up. Kit is standing by their own front door in school uniform, holding a cake shaped like a hedgehog. You can read the school badge. You can read the big number 14 on the door too. What could a stranger work out?", options: [
      hmm("Which school Kit goes to, because of the badge", "Yes, the badge can tell them that. There’s one more clue in the story. What was on the door?"),
      no("Only that Kit has a very funny cake", "The hedgehog does grab your eye first! Now think about the rest of the story. What was on Kit’s uniform? What was on the door?"),
      ok("Kit’s school, and Kit’s door number", "Yes. You thought about more than the cake and found both clues. One clue is small. Two clues together tell people more."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You were a photo detective. A photo can show more than you meant it to.",
      "Look in two places: the picture, and the words that go with it.",
      "The rule: look for clues, ask everyone in the photo, then choose if you share it at all. If anyone says no, isn’t sure or doesn’t answer, don’t share it. For children, a parent or carer needs to say yes too.",
      "If someone has already shared a photo of you and you don’t like it, tell a grown-up you trust now. A teacher is fine too.",
      "Anyone who gets a photo can pass it on. A photo can also have the place saved inside it. A grown-up you trust can help you check.",
    ] },
    { kind: "choice", title: "Grandad wants to see", lead: "Kit’s grandad loves hedgehogs. He would love to see that cake. Kit thinks it might be nice to send him a photo. Kit’s parent says that’s fine. What could Kit do?", options: [
      ok("Take a new photo by a plain wall with no badge, and send it just to Grandad", "Yes. No badge and no door number. Kit wanted to send it, and Kit’s parent said yes. They can check there’s no place saved in the photo, and ask Grandad not to pass it on."),
      no("Post the first photo where anyone can see it, so Grandad finds it", "Grandad might find it. So might lots of people Kit doesn’t know. Kit doesn’t have to post anything. What could Kit do instead?"),
      ok("Don’t send any photo at all", "Yes. Nobody has to send a photo, and Kit can change their mind. Kit could tell Grandad all about the hedgehog instead."),
    ] },
    { kind: "choice", title: "The muddy dog", lead: "Next, Kit is at the park with a very muddy dog. There is no badge and no number in the photo. Kit’s grown-up is about to post it with the words: “At Duck Pond Park right now! Here till 4!” What could Kit say?", options: [
      no("“It’s fine. There are no clues in it.”", "You checked for a badge and a number. Now think about the words. What do they tell people?"),
      ok("“Can you leave out the place, and post it later?”", "Yes. The clue was in the words this time. Grown-ups can miss clues too. Kit can also say, “Please don’t post it.” That’s fine too."),
      hmm("“Is anyone else in the photo?”", "That’s a kind thing to check, as other people get a say too. Now look at the words. Is there a clue there?"),
    ] },
    { kind: "choice", title: "Your friend’s photo", lead: "Your friend Sam takes a photo of you both after swimming. Sam says it’s the best hair day ever. Sam wants to send it to a chat with 30 children. The wall behind you says “Splash Club, Mondays at 5”. No grown-up is with you. What do you do?", options: [
      no("Say yes, because Sam is your friend and it’s a great photo", "It is a great photo, and Sam is a good friend. You can still say no to a friend. What does the wall tell those 30 people? If a photo like this has already been sent, tell a grown-up you trust now."),
      hmm("Ask Sam to cut out the wall, then send it to the chat", "Good spotting. That hides the words on the wall. The photo still goes to 30 people, and any of them could pass it on. You can say no, even to a friend. What could you say to Sam?"),
      ok("Say, “Please don’t send it,” and ask a grown-up you trust to help", "Yes. You get a say about photos of you. “No” is enough, and so is “I’m not sure”. You can change your mind too. If a photo like this has already been sent, tell a grown-up you trust now."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What were the two clues in the story of Kit’s first photo? Say it, point to it or think it. Then finish this: “If we want to share a photo, then first I ...”", example: ["Example: “If we want to share a photo, then first I look for clues and ask everyone in it. If anyone says no or isn’t sure, we don’t share it.”"] },
    end("make up three photos and find the clues.", ["Without scrolling up, what two places can you check just by looking and reading?", "Come back in a week and be a detective with one new made-up photo. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Photo detectives at home", steps: [
    "Pick a grown-up to be your detective partner, and pick a day this week.",
    "On that day, make up three photos, or draw them. One could be a dog in a garden. Nobody needs to open a real photo. If the grown-up would like to use real ones, they pick three ordinary pictures by themselves first.",
    "Find the clues: badges, signs, numbers, and words that say where you are. If there are none, say so. That counts too.",
    "Agree that everyone asks before they share a photo of you. You can say no, and you can change your mind.",
    "Agree one if-then: “If we want to share a photo, then we check for clues and ask everyone in it first.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "For grown-ups: read what a photo gives away" } },
  talk: ["Which photos of you are you happy for people to see?", "Everyone should ask before they share a photo of you. What could you say if you don’t want them to?", "Grown-up: if they miss a clue, say “Good thinking. What do the words say?” If they don’t like a photo you have shared, say “Thank you for telling me. I’ll stop sharing it, and take down what I can now.” Do it now. Don’t promise that every copy is gone. If it shows something private or could put anyone at risk, get help with that now. They can stop and rest while you do it."],
}, {
  id: "passwords-stay-private", title: "Passwords stay private", pillar: "setup", minutes: 10,
  summary: "After this, you can say no when anyone asks for your password. Then you can tell a grown-up you trust what happened.",
  practice: [
    { kind: "choice", title: "At playtime", lead: "You’re stuck on a level with a giant angry duck. It has beaten you nine times. Your friend Jo wants to help. What do you say?", message: { from: "Jo, a friend (made up)", text: "Tell me your password and I’ll beat the duck for you tonight!" }, options: [
      no("Tell Jo, because best friends share everything", "Jo sounds kind, and sharing crisps is great. A password is different. Once someone knows it, they know it. If you’ve already told someone yours, tell a grown-up you trust now. How could Jo help without it?"),
      ok("“I’ll ask a grown-up I trust first”", "Yes. You didn’t give it away, and asking for help is always right. You can also say no straight away, all by yourself."),
      ok("“No thanks, it’s private. Got any duck tips?”", "Yes. You kept your password private, and you still asked Jo for help. Saying no is fine, even if a friend gets cross."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A password is a bit like a door key. You use it to get in to your games and your things.",
      "The rule: your password is private, even from friends. You don’t have to tell it to anyone who asks. A grown-up you trust can help you sign in or get back in.",
      "If you’ve already told someone your password, tell a grown-up you trust now. A teacher is fine too.",
      "Did a parent or carer set up your account? They may look after the sign-in. That’s fine.",
      "You can say no and still be a good friend.",
    ] },
    { kind: "choice", title: "The new tablet", lead: "You’re in the library with a new tablet. A grown-up you trust put your game on it from the tablet’s own app store. You open the game together, and it shows its usual sign-in page. The page asks for your password. What do you do?", options: [
      ok("Check the page together, then type it in where nobody can see", "Yes. You opened the game yourselves and checked it together. That’s the place to sign in. A message or a chat is not. If you’re ever unsure, you can wait."),
      ok("Don’t sign in, because passwords are private", "Yes. You can always wait. If you do want to sign in, use the game’s own sign-in page, never a message or a chat."),
      no("Read it out loud, so your grown-up can check the spelling", "Other people would hear it, even the man asleep by the maps. How could you put it in quietly?"),
    ] },
    { kind: "choice", title: "A message that looks official", lead: "Your grown-up is outside with the bins. You’re playing an online game with a friend. A player called GAME TEAM asks for your password in the chat. They say you need to do it to keep your account. What do you do? If this has really happened and you typed it in, tell a grown-up you trust now.", options: [
      hmm("Ask the friend you’re playing with if it’s real", "It’s good to ask someone. Your friend may not know, though. A grown-up you trust can help you. What could you do with the chat until then?"),
      ok("Type nothing, and tell a grown-up you trust", "Yes. A name doesn’t prove who someone is. Never put a password in a chat. If you already have, tell a grown-up you trust now. They can help you change it."),
      no("Type it in, so you don’t lose your account", "That sounds urgent, but you can leave it. A name doesn’t prove who someone is. If you’ve already typed your password, tell a grown-up you trust now. What could you do instead of typing it?"),
    ] },
    { kind: "choice", title: "Jo asks again", lead: "Now you’re at Jo’s house. Your grown-up isn’t there. Jo says, “I just told you MY password. Now you have to tell me yours. It’s only fair!” What do you do?", options: [
      no("Tell Jo yours, so that it’s fair and nobody falls out", "Wanting to be fair is kind. But Jo telling you doesn’t mean you have to swap. If you’ve already told a friend yours, tell a grown-up you trust now. What could you say that is kind and still a no?"),
      ok("Say no, and change the subject to ducks", "Yes. Saying no was the big bit, and ducks are always a good subject. Don’t use Jo’s password. Tell a grown-up you trust now too, so Jo can get help to change it."),
      ok("Say, “No, it’s private,” and tell a grown-up you trust now", "Yes. You said no, and you got help. Don’t use Jo’s password or tell it to other children. A grown-up can help Jo change it. Then you can both go back to the duck."),
    ] },
    { kind: "say", title: "Practise saying no", prompt: "Grown-up, pretend to be a friend who wants a password. Use a silly voice. Child, say no in your own words. Never use a real password. Say it, point to it or think it. Then finish this: “If anyone asks for my password, then I ...” Think of a grown-up you trust. You can keep their name to yourself.", example: ["Example: “If anyone asks for my password, then I say ‘No thanks, it’s private,’ and I tell a grown-up I trust.”"] },
    end("work out what to do if you can’t get in to a made-up account.", ["Without scrolling up, can you say what you do if someone asks for your password?", "Come back in a week and try the silly voice again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "What to do if you can’t get in", steps: [
    "You don’t have to say anything here. If you’ve shared a password or think someone has found it out, tell a grown-up you trust now. A teacher is fine too. Don’t wait for this mission. They can help you change it. Telling is the right thing to do.",
    "Pick a grown-up you trust, and pick a day this week.",
    "On that day, make up an account for a game about ducks. You’ve forgotten the password. What could you do? One good answer: ask a grown-up you trust, and look at the game’s own help page together.",
    "You don’t need to open a real account, make a list or say a password. If someone keeps asking for yours, tell a different grown-up you trust, like a teacher.",
    "Agree one if-then: “If anyone asks for my password, then I say no and tell a grown-up I trust.”",
  ] },
  talk: ["What makes it hard to say no to a friend?", "What could you say if a friend keeps asking?", "Grown-up: if they would tell a friend, say “You can be kind and still say no. What could you say to Jo without giving away your password?” If they have shared one, say “Thank you for telling me. You did the right thing.” Stop the lesson. If someone you or the child are afraid of might be watching a device or account, don’t change anything yet. Get advice first, from a device they can’t check. Otherwise, help them change the password now, in the game’s own app or website. Change it anywhere else they use the same one. They don’t need to say it out loud."],
}, {
  id: "when-the-video-wont-stop", title: "When the video won’t stop", pillar: "grow", minutes: 10,
  summary: "After this, you can pick a point to stop before you watch. You can stop when you get there, even if a new video starts.",
  practice: [
    { kind: "choice", title: "One more?", lead: "You and your grown-up agreed two videos. In the second one, a hamster wins a tiny race. It ends. Then a third one starts by itself: “Hamster versus Robot”. What do you do?", options: [
      no("Watch it, because it started by itself", "Hamster versus Robot does sound good. But who chose it, you or the app? What did you agree before you sat down?"),
      ok("Pause it, and stop at two like you agreed", "Yes. You chose, not the app. The hamster and the robot can wait for another day."),
      ok("Pause it, and ask your grown-up if you can have one more", "Yes. Asking is always fine. You paused it first, so you’re choosing, not the app. The answer might be yes or no."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Some apps start the next video by themselves. That’s called autoplay. It can make it hard to stop, and that’s not your fault.",
      "The rule: pick your stopping point before you start. Then stop when you get there.",
      "If a video scares or upsets you, turn it off and tell a grown-up you trust now. A teacher is fine too.",
    ] },
    { kind: "choice", title: "Before tea", lead: "Tea is in 25 minutes. It’s fish fingers. You have time for one show, which lasts 20 minutes. Which stopping point would be easiest to keep?", options: [
      hmm("When somebody tells me to stop", "That can work. But they may be busy with the fish fingers. What could tell you to stop if no one is in the room?"),
      no("When I feel like stopping", "That sounds easy. But the next show may start before you feel like it. What could you see or hear that means “stop now”?"),
      ok("When this one show ends", "Yes. It’s easy to spot, and you picked it before you started. You’ll be on time for tea."),
    ] },
    { kind: "choice", title: "At a friend’s house", lead: "You’re at Ravi’s house. You both said you would watch one video, then build a den. The video ends and a new one starts. Ravi says, “Just one more!” What do you do?", options: [
      ok("Say, “I’m stopping here. Shall we build the den?”", "Yes. Your stopping point came with you to Ravi’s house. And a den needs two builders."),
      no("Keep watching, because this isn’t your house", "It can feel odd to say stop at a friend’s house. But you picked your own stopping point. What fun thing did you both plan to do next?"),
      hmm("Let Ravi decide for both of you", "It’s kind to let Ravi have a turn at choosing. You get a say too. What had you both picked before you started?"),
    ] },
    { kind: "choice", title: "Who is at the door?", lead: "You’re on your own in the room. You picked one show as your stopping point. Right at the end, there’s a knock at the haunted bakery door. Who is it? The screen says: “Next one starts in 5, 4, 3 ...” What do you do?", options: [
      no("Watch just the first minute, to see who is at the door", "This is a really hard one, because you want to know! A minute can turn into the whole show. Where did you say you would stop?"),
      ok("Turn it off, and guess who is at the door", "Yes. You got to your stopping point and you stopped, even at the exciting bit. Our guess is a ghost who wants a bun."),
      hmm("Cover your eyes until it’s over", "You wanted to stop, and that’s good. The show will carry on without you, though. You can turn it off. If a video scares you, tell a grown-up you trust now. Which button would help?"),
    ] },
    { kind: "say", title: "Pick a stopping point", prompt: "Why does it help to pick a stopping point first? Choose one for next time. Say it, point to it or think it. Then finish this: “If a new video starts by itself, then I ...”", example: ["Some stopping points: the end of one show, a kitchen timer, or when tea is ready.", "Example: “If a new video starts by itself, then I pause it and stop where I said I would.”"] },
    end("agree your stopping point, and see if autoplay can be switched off.", ["Without scrolling up, when is the best time to pick a stopping point?", "Come back in a week and say which stopping point was easiest to keep. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Agree your stopping point", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "On that day, practise with the hamster story. Your two videos are over and a third one starts. What would you do? Say it, point to it or think it.",
    "If you’d like to check a real app, the grown-up who looks after the account looks in the settings by themselves. If the switch says “Autoplay”, turn it off. If it says “Disable autoplay”, turn that on. If you can’t find one, use a timer, or something else you can see, hear or feel.",
    "Choose your stopping point for next time. Say it, draw it or write it down.",
    "Try it once. If it didn’t work, pick a new stopping point together.",
    "Agree one if-then: “If a new video starts by itself, then I pause it and stop.”",
  ], link: { href: "/library/platforms/youtube", label: "Open the YouTube guide" } },
  talk: ["What makes it hard to stop watching?", "What would you like to do after screen time?", "Grown-up: if they say they would keep watching, say “I find that hard too. What could help us stop?” Give them time to get to a good stopping point. Stop if it turns into a row about screen time, and try again on a calmer day."],
}, {
  id: "someone-is-unkind-in-a-game", title: "Someone is unkind in a game", pillar: "grow", minutes: 11,
  summary: "After this, you can do two things when game chat turns unkind: stop replying, and tell a grown-up you trust. You can also be kind to someone it happens to.",
  practice: [
    { kind: "choice", title: "The castle that looks like a shoe", lead: "This story has an unkind message in it. You can skip it. You’re building a castle in a made-up block game. It looks a bit like a shoe, but you like it. Then another player types this. What do you do?", message: { from: "Another player (made up)", text: "that castle looks silly. I don’t want to play with you" }, options: [
      no("Type something worse, so they know how it feels", "It’s normal to feel angry. But then they may type something back, and it goes on. How could you stop the chat and get help?"),
      hmm("Leave the chat, and try to sort it out all by yourself", "Leaving the chat was a strong first move. It can still hurt, and you don’t have to handle it alone. Think of a grown-up you trust. You can keep their name to yourself. What could you tell them?"),
      ok("Stop replying, and tell a grown-up you trust", "Yes. That’s two good moves. The words were not your fault, and you don’t have to fix it alone. If the first grown-up doesn’t help, tell a different one, like a teacher."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Two things can help. Stop replying and tell a grown-up you trust.",
      "The rule: if chat turns unkind, stop replying and tell a grown-up you trust. You don’t have to save anything. Just say what happened.",
      "Is this happening to you now? Tell a grown-up you trust now. You don’t have to finish the lesson.",
      "If that grown-up doesn’t help, or you’re afraid of them, tell a different one you trust, like a teacher.",
      "Friends can tease for fun. The clue is how the person feels. If it hurts, or they say stop, it isn’t a joke any more.",
    ] },
    { kind: "choice", title: "Joke or not?", lead: "Your friend Ali sees your castle and types “nice shoe lol”. You and Ali joke like this all the time, and you laugh. Then Ali types “nice shoe lol” about Bea’s castle. Bea types “please stop”. Is it still a joke?", options: [
      ok("Not for Bea. She asked Ali to stop", "Yes. It was the same joke, but it felt fun to you and not to Bea. How the person feels is the clue."),
      no("Yes. It’s the same joke, and you laughed at it", "The words are the same, and yours was a joke. Now look at what Bea typed. How do you think she feels?"),
      hmm("Maybe. Ali might not have meant to be unkind", "That could be true. Ali can be a nice person and still get it wrong. What has Bea said that tells you how it feels to her?"),
    ] },
    { kind: "choice", title: "Oops, that was you", lead: "You’re about to win a kart race. Mo’s kart bumps you into a pond. You type: “you ruin everything”. Mo leaves the game. Now you feel a bit wobbly inside. What do you do?", options: [
      hmm("Say nothing, but let Mo win the next race", "That’s a kind idea. Mo may not know why you did it, though. What else could help put the words right?"),
      ok("Tell a grown-up you trust, and say sorry if you see Mo in the game again", "Yes. You owned up, and that takes courage. A grown-up can help you find the words. You don’t need to go looking for Mo. If Mo doesn’t want to talk, give Mo some space."),
      no("Say it was Mo’s fault for bumping you", "Landing in a pond is annoying! The bump was part of the game. The words can still hurt. What could you say to put it right?"),
    ] },
    { kind: "choice", title: "Finn’s turn", lead: "Next day, you’re playing with Finn from school. Another player tells Finn to leave the game. Then they tell you to leave too. They aren’t kind about it. Your grown-up is at work till six. What do you do?", options: [
      ok("Leave the game, and check that Finn is OK", "Yes. Leaving is a good way to stop it, and you were kind to Finn. Now tell a grown-up you trust too. You don’t have to wait till six."),
      no("Stick up for Finn by calling that player some names too", "You want to help Finn, and that’s kind. But more mean words won’t help Finn feel good. What could you say to Finn, not to the other player?"),
      ok("Don’t reply. Leave the chat, and tell a grown-up you trust now", "Yes. You don’t have to wait till six. You could tell a teacher, or another grown-up you trust. You can be kind to Finn too, away from the other player."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "What are the two things to do when chat turns unkind? Say it, point to it or think it. Then finish this: “If someone is unkind in a game, then I ...” Think of a grown-up you trust. You can keep their name to yourself.", example: ["Example: “If someone is unkind in a game, then I stop replying and I tell a grown-up I trust, like my teacher.”", "To a friend, you could say: “That wasn’t kind. Do you want to play with me?”"] },
    end("think of two grown-ups you trust, and find out what a mute button does.", ["Without scrolling up, can you say the two things to do? What is the clue that a joke has stopped being a joke?", "Come back in a week and think of one kind thing to say to Finn. Your practice answers aren’t saved."]),
  ],
  mission: { title: "What to do if chat turns unkind", steps: [
    "Is someone being unkind to you now? Tell a grown-up you trust now. Don’t wait for this mission.",
    "Pick a grown-up to do this with, and pick a day this week.",
    "Think of two grown-ups you trust. One could be somewhere else, like school. You can keep their names to yourself.",
    "Talk about the made-up block game. In many games, muting turns off a player’s chat or voice for you. Blocking usually stops that account sending you messages. When could you use them? You don’t need to open a real game. If the grown-up would like to look, they can read the game’s own help page by themselves first.",
    "Think of one kind thing to say to a friend who is sad about a game. You can say it, or just think it.",
    "Agree one if-then: “If someone is unkind in a game, then I stop replying and tell a grown-up I trust.”",
  ], link: { href: "/guides/cyberbullying", label: "For grown-ups: read the cyberbullying guide" } },
  talk: ["When is teasing fun? When does it stop being fun?", "What would you want a friend to say to you?", "Grown-up: if they say they would be mean back, say “I can see why. What could you do that ends it?” If they tell you they were unkind, say “Thank you for telling me. Let’s work out how to put it right.” Don’t ask who started it. If they get upset, or something real comes up, stop and listen now. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now if your child has been hurt, if there are other threats, or if frightening or harassing messages keep coming. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Call the police too if your child is targeted because of their race, religion, disability, sexuality or being transgender, if someone is pushing them for money, pictures or a meeting, or if you suspect abuse. You can help them block or report the player. They don’t have to show you the messages."],
}, {
  id: "what-game-coins-cost", title: "What game coins really cost", pillar: "setup", minutes: 11,
  summary: "After this, you can turn game coins into pounds and count what’s left over. Then you can choose with a grown-up if it’s worth it.",
  practice: [
    { kind: "choice", title: "A hat for your frog", lead: "In a made-up game, you have a pet frog and no coins. The frog wants a hat. The hat costs 300 coins. This shop sells coins in bags of 100, and each bag costs £1. How much real money would you pay?", options: [
      no("Nothing, because coins aren’t real money", "They do look like play money. But how do you get them? Each 100 coins costs £1. Count up in hundreds until you get to 300."),
      ok("£3", "Yes. 100, 200, 300. That’s three lots of £1, so the hat costs £3. It’s a very small hat."),
      hmm("£1, because £1 buys coins", "You’re right that £1 buys coins. It buys the first 100. How many hundreds are there in 300?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You turned coins into pounds. It can be hard to see the real price when it’s in coins, so it helps to say it in pounds.",
      "The rule: say it in pounds, count what’s left over, then ask the grown-up who looks after buying. Ask even if it’s your own money. Not buying is always fine.",
      "If you’ve already bought something without asking, tell a grown-up you trust now. If they don’t help, tell a different one, like a teacher.",
    ] },
    { kind: "choice", title: "The skateboard", lead: "Now the frog wants a skateboard from a different shop. It costs 600 coins. You have no coins. This shop only sells coins in bags of 500, and each bag costs £5. What would you pay, and what would be left over?", options: [
      hmm("£6, with no coins left over", "Good sum! 600 coins would be £6 if you could buy just 600. But this shop only sells whole bags of 500. How many bags would you need?"),
      no("£5, with none left over", "One bag is £5, so that’s a good place to start. It has 500 coins in it. Is that enough for the skateboard?"),
      ok("£10, with 400 left over", "Yes. Two bags is 1,000 coins, for £10. Take away 600 and you have 400 left. Your frog does not care about sums. Good job you do."),
    ] },
    { kind: "choice", title: "Nearly enough", lead: "You bought the skateboard, so you have 400 coins left. The frog spots a cape for 500 coins. The shop says: “So close! Get another bag!” A bag is still 500 coins for £5. How much more money would you need to pay for the cape?", options: [
      ok("£5, for one more whole bag", "Yes. Then you’d have 900 coins. Take away 500 and you have 400 left over again! You can also leave the 400 coins there. You don’t have to use them up."),
      hmm("£1, because you only need 100 more", "You’re right that you need 100 more coins. Look at the bags again. Can you buy just 100?"),
      no("Nothing, because you’ve got lots of coins", "You do have a big pile! Now check it against the price. You have 400 and the cape costs 500. What would you have to buy?"),
    ] },
    { kind: "choice", title: "The sea world", lead: "This is a new game with new coins. For weeks, you and a friend have wanted to play in its sea world. It costs 200 shells. Shells come in bags of 100, and each bag costs £2. You have no shells. You have birthday money. You and your grown-up agreed you could spend up to £5 on this, or nothing at all. What do you say to your grown-up?", options: [
      ok("“Let’s not get it.”", "Yes. Not buying is always a fine answer, and you don’t need a reason. If you’d like to do the sum, two bags would cost £4."),
      no("“Let’s get three bags, so we have some for later.”", "Having extra feels nice. Three bags is £6, and you agreed up to £5. How many bags does the sea world need?"),
      ok("“It’s £4 for two bags. I’d like it. What do you think?”", "Yes. Two bags cost £4, and you’d use all 200 shells. That’s £1 under your limit. You did the sum, and you asked before you tapped. The grown-up can say yes or no. You can still change your mind."),
    ] },
    { kind: "say", title: "Be the shopkeeper", prompt: "Here’s a new shop. You have no coins. Bags of 100 coins cost £1 each. A sofa for a frog costs 200 coins. How much would you pay? Say it, point to it or think it. Then finish this: “If I want something in a game, then I ...”", example: ["You need two bags of 100 coins. They cost £2 altogether.", "Example: “If I want something in a game, then I say it in pounds, count what’s left over, and ask before I tap.”"] },
    end("find the real price of one thing in a made-up shop.", ["Without scrolling up, can you say the three things to do before you buy? Why were there coins left over from the skateboard?", "Come back in a week and turn one more made-up price into pounds. Your practice answers aren’t saved."]),
  ],
  mission: { title: "How many pounds is that?", steps: [
    "Pick a grown-up you trust, and pick a day this week.",
    "On that day, make up a game shop. Draw it if you like. Say how many coins are in a bag, and what a bag costs. You don’t need to open a real game, and nobody buys anything.",
    "Choose one thing from your shop. Work out how many bags you would need, what they cost, and what is left over.",
    "Would it be worth it to you? “No” is a fine answer. If you’d both like to, agree how much you can spend in games each month. It can be nothing.",
    "Agree one if-then: “If I want something in a game, then I say it in pounds and ask before I tap.”",
  ], link: { href: "/guides/roblox-chat-and-spending", label: "Open the Roblox chat and spending guide" } },
  talk: ["What might make something in a game worth buying, or worth leaving?", "What else could you do with £10?", "Grown-up: if a sum goes wrong, say “Good try. How many bags would we need?” Use real coins or bits of pasta to count. If they have spent money before, say “Thank you for telling me. You did the right thing.” Stop there. If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, check what was bought by yourself, in the official app or website. Could money or bank details be at risk? Whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest. If something was bought by mistake, look for the app store’s own refund page. Stop if it feels like a maths test."],
}];
