/**
 * Academy, ages 8 to 10, with an adult reading aloud. Copy rules: see tracks.ts. Every case is made up.
 *
 * Methods used (named for the review note): choose before the rule, a changed case in each activity, a teach-back,
 * an “If ..., then I ...” plan, and a recall question with a return visit. Each last choice checks the summary’s aim.
 * Two activities also have a case where saying yes is right (an agreed update, agreed coins), and passwords has a
 * genuine sign-in page, so “always say no” does not finish them.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 8 to 10: together ---------- */

export const AGES_8_10: Activity[] = [{
  id: "ask-before-you-tap", title: "Ask before you tap", pillar: "spot", minutes: 10,
  summary: "After this, you can stop when a box pops up in a game. You can say what it wants, and ask a grown-up to check it.",
  practice: [
    { kind: "choice", title: "A box pops up in a game", lead: "You’re playing a made-up game where penguins deliver pizza. Your penguin has just dropped a large pizza in the sea. A box flashes up with a timer. What do you do first?", message: { from: "Pop-up in a made-up game", text: "Out of lives! Get more lives now. Offer ends in 0:30" }, options: [
      no("Tap the big button before the timer runs out", "Thirty seconds feels short, so this one is tempting. Look at the timer again. What would happen if you let it run out?"),
      ok("Stop, and show a grown-up", "Yes. You stopped first. Now you both have time to read what the box wants."),
      hmm("Close the box and carry on with the game", "Closing it is a good move. Some boxes are tricky to close, though. Who could help if you weren’t sure which button to press?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You stopped before you tapped. A timer can make you feel rushed, but you can take your time.",
      "The rule: stop, say what the box wants, then ask a grown-up to check it with you.",
      "Some boxes want money. Some want a tap. Some are fine. Checking is how you find out.",
    ] },
    { kind: "choice", title: "A shop button", lead: "Your penguin skids into a shop. A button says: “Golden scooter, only £4.99. Buy now!” You really want that scooter. What do you do?", options: [
      hmm("Ask a friend if the scooter is any good", "A friend can tell you if it’s fast. But the box wants money. Who can say yes to that?"),
      no("Press it, because £4.99 is only a little bit of money", "It’s a great scooter, and £4.99 can look small. It’s still real money. Whose money is it? That’s the person to ask."),
      ok("Ask the grown-up who looks after the money", "Yes. You spotted what the box wants: real money. The grown-up may say yes or no, and asking is right both times."),
    ] },
    { kind: "choice", title: "The update you agreed", lead: "On Saturday, you and your grown-up agreed to update the penguin game. Now you sit down together and open the tablet’s own app store. It says: “Update ready. Free.” What do you do?", options: [
      ok("Check the game’s name together, then update it", "Yes. You had agreed it, you opened the app store yourselves, and the name matched. This one is fine to say yes to. Go, penguins!"),
      hmm("Leave it, because any box at all could be a trick", "Stopping to think is never wrong. This time you have good clues. Who opened the app store? What did you agree on Saturday?"),
      no("Tap it fast, because updates are always fine", "This one may well be fine, but “always” is a big word. A box in a game could say “update” too. What could you both read first?"),
    ] },
    { kind: "choice", title: "When your grown-up isn’t there", lead: "Your grown-up is in the shower, singing very loudly. A new box says: “A free gift from your cousin! Tap to open.” Your cousin plays this game too. What do you do?", options: [
      no("Open it now, because you know your cousin and it’s a free gift", "You like your cousin, so it feels fine. But the box only says your cousin’s name. What don’t you know yet?"),
      hmm("Ask your cousin if they sent it", "Good check. Your cousin can tell you if they sent a gift. The box may still want something from you. Who could read it with you after the shower?"),
      ok("Leave it. Later, say what it wants and ask to check it together", "Yes. You stopped, you said what it wants, and you asked. The gift can wait, even for a very long song. If you both check and it’s fine, enjoy it!"),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Child, be the teacher. Tell your grown-up what to do when a box pops up. Then finish this: “If a box pops up in my game, then I ...” Grown-up, say it back.", example: ["Example: “If a box pops up in my game, then I stop, say what it wants, and ask a grown-up to check it with me.”"] },
    end("check together that buying in your games needs a grown-up’s OK.", ["Without scrolling up, can you say the three things to do when a box pops up?", "Come back in a week and try the penguin game again. Nothing is stored."]),
  ],
  mission: { title: "Check that buying needs a grown-up", steps: [
    "Pick the grown-up who looks after your device, and pick a day this week.",
    "On that day, open the device’s family settings together. Look for the switch that makes a grown-up say yes to buying. Apple calls it Ask to Buy. Google’s Family Link calls it purchase approvals.",
    "Open one game you both know. Find a box or a shop button. Don’t tap it. Say what it wants.",
    "Agree one if-then: “If a game box asks me to tap or buy, then I stop and ask.”",
  ], link: { href: "/library/platforms/apple-screen-time", label: "Open the Screen Time guide" } },
  talk: ["What does it feel like when a box hurries you?", "Which boxes in your games have been fine?", "Grown-up: if they pick a tricky one, say “That one is tempting. What does the box want?” If they tell you they once tapped something, say “Thank you for telling me. Let’s look at it together.” Stop if it starts to feel like a telling-off."],
}, {
  id: "what-a-picture-shows", title: "What a picture shows", pillar: "grow", minutes: 10,
  summary: "After this, you can find clues in a photo and in its words. Then you can ask a grown-up to help choose who sees it.",
  practice: [
    { kind: "choice", title: "The hedgehog cake", lead: "Kit is made up. In a photo, Kit stands on the front step in school uniform, holding a cake shaped like a hedgehog. The school badge is clear. So is the big number 14 on the door. What could a stranger work out?", options: [
      hmm("Which school Kit goes to, because of the badge", "Yes, the badge can tell them that. There’s one more clue. Look behind Kit’s head."),
      no("Only that Kit has a very funny cake", "The hedgehog does grab your eye first! Now look past it. What is on Kit’s uniform? What is on the door?"),
      ok("Kit’s school, and the number on Kit’s house", "Yes. You looked past the cake and found both clues. One clue is small. Two clues together tell people more."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You were a photo detective. A photo can show more than you meant it to.",
      "Look in two places: the picture, and the words that go with it.",
      "The rule: find the clues, change what you need to, then choose who sees it.",
    ] },
    { kind: "choice", title: "Grandad wants to see", lead: "Kit’s grandad loves hedgehogs. He would love to see that cake. Kit and a grown-up want to share it. What is a good way?", options: [
      ok("Hide the badge, take a new one by a plain wall, and send it just to Grandad", "Yes. No badge, no door number, and one happy grandad. Sharing can be lovely when you choose who sees it."),
      no("Post the first photo where anyone can see it, so Grandad finds it", "Grandad might find it. So might lots of people Kit doesn’t know. How could it go to just one person?"),
      hmm("Don’t send any photo at all", "That’s never wrong. Nobody has to share a photo. But Kit wants Grandad to see the hedgehog. What could Kit change so it can go?"),
    ] },
    { kind: "choice", title: "The muddy dog", lead: "Next, Kit is at the park with a very muddy dog. There is no badge and no number in the photo. Kit’s grown-up is about to post it with the words: “At Duck Pond Park right now! Here till 4!” What could Kit say?", options: [
      no("“It’s fine. There are no clues in it.”", "You’re right about the picture. Now read the words out loud. What do they tell people?"),
      ok("“Can you leave out the place, and post it later?”", "Yes. The clue was in the words this time. Grown-ups can miss clues too, so it’s good that Kit asked."),
      hmm("“Is anyone else in the photo?”", "That’s a kind thing to check, as other people get a say too. Now look at the words. Is there a clue there?"),
    ] },
    { kind: "choice", title: "Your friend’s photo", lead: "Your friend Sam takes a photo of you both after swimming. Sam says it’s the best hair day ever. Sam wants to send it to a chat with 30 children. The wall behind you says “Splash Club, Mondays at 5”. No grown-up is with you. What do you do?", options: [
      no("Say yes, because Sam is your friend and it’s a great photo", "It is a great photo, and Sam is a good friend. Now be a detective. What does the wall tell those 30 people?"),
      hmm("Ask Sam to cut out the wall, then send it to the chat", "Great spotting. That takes the clue away. The photo still goes to 30 people. Who could help you both choose who sees it?"),
      ok("Show Sam the words, and wait for a grown-up to help", "Yes. You found the clue, and you’ll have help to choose who sees it. The best hair day ever will still be there later."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Child, show your grown-up how a photo detective looks at Kit’s first photo. Say where the clues were. Then finish this: “If we want to share a photo, then first I ...”", example: ["Example: “If we want to share a photo, then first I look for clues in the picture and the words, and then we choose who sees it.”"] },
    end("look at three photos together and find the clues.", ["Without scrolling up, can you name the two places a clue can be?", "Come back in a week and be a detective with one new photo. Nothing is stored."]),
  ],
  mission: { title: "Photo detectives at home", steps: [
    "Pick a grown-up to be your detective partner, and pick a day this week.",
    "On that day, let the grown-up choose three photos on their phone.",
    "Find the clues: badges, signs, numbers, and words that say where you are. If there are none, say so. That counts too.",
    "Agree who can see photos of you, and who will ask you first.",
    "Agree one if-then: “If we want to share a photo, then we check for clues first.”",
  ], link: { href: "/guides/what-a-photo-gives-away", label: "For grown-ups: read what a photo gives away" } },
  talk: ["Which photos of you are you happy for people to see?", "Who do you want to ask you before they share one?", "Grown-up: if they miss a clue, say “Good looking. What’s in the corner?” If they don’t like a photo you have shared, say “Thank you for telling me. I’ll take it down.” Stop if they start to worry about old photos, and pick one to fix together another day."],
}, {
  id: "passwords-stay-private", title: "Passwords stay private", pillar: "setup", minutes: 10,
  summary: "After this, you can say no when a friend asks for your password. You can also tell the grown-up who helps you with it.",
  practice: [
    { kind: "choice", title: "At playtime", lead: "You’re stuck on a level with a giant angry duck. It has beaten you nine times. Your friend Jo wants to help. What do you say?", message: { from: "Jo, a friend (made up)", text: "Tell me your password and I’ll beat the duck for you tonight!" }, options: [
      no("Tell Jo, because best friends share everything", "Jo sounds kind, and sharing crisps is great. A password is different. Once someone knows it, they know it. How could Jo help without it?"),
      hmm("“I’ll ask my grown-up first”", "Asking is never wrong. You can also say no right now, all by yourself. What words could you use?"),
      ok("“No thanks, it’s private. Got any duck tips?”", "Yes. You kept your password private, and you kept your friend. Jo can still help you beat the duck."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "A password is a bit like a door key. It lets people in to your games and your things.",
      "The rule: your password is for you and the grown-up who helps with your accounts.",
      "You can say no and still be a good friend.",
    ] },
    { kind: "choice", title: "The new tablet", lead: "You’re in the library with a new tablet. You and your grown-up open your game from its own icon. The sign-in page asks for your password. Your grown-up is next to you. What do you do?", options: [
      ok("Check the page together, then type it in", "Yes. You opened the real game yourselves, and your grown-up looked too. A sign-in page is what your password is for."),
      hmm("Don’t sign in, because passwords are private", "Keeping it private is a good habit, and waiting is never wrong. But how did you get to this page? Who is there to check it with you?"),
      no("Read it out loud, so your grown-up can check the spelling", "It would save time! But the whole library would hear, even the man asleep by the maps. How could you put it in quietly?"),
    ] },
    { kind: "choice", title: "A message that looks official", lead: "Your grown-up is outside with the bins. You’re playing an online game with a friend. A message pops up in the game chat. What do you do?", message: { from: "Player called GAME TEAM (made up)", text: "Game team here. Type your password in this chat now to keep your account." }, options: [
      hmm("Ask the friend you’re playing with if it’s real", "It’s good to ask someone. Your friend may not know, though. Who helps with your account?"),
      ok("Type nothing, and tell your grown-up", "Yes. Anyone can choose the name “Game Team”. You typed nothing, and your grown-up can help you check your account."),
      no("Type it in, so you don’t lose your account", "Losing your account would feel horrid, so this one pulls hard. Look at where it wants you to type. Who else might read that chat?"),
    ] },
    { kind: "choice", title: "Jo asks again", lead: "Now you’re at Jo’s house. Your grown-up isn’t there. Jo says, “I just told you MY password. Now you have to tell me yours. It’s only fair!” What do you do?", options: [
      no("Tell Jo yours, so that it’s fair and nobody falls out", "Wanting to be fair is kind. But Jo telling you doesn’t mean you have to swap. What could you say that is kind and still a no?"),
      hmm("Say no, and change the subject to ducks", "Saying no was the big bit, and ducks are always a good subject. One thing is left. Who could you tell later?"),
      ok("Say, “No, it’s private,” and tell your grown-up later", "Yes. You said no, and you know who to tell. Jo can ask a grown-up for help with a new password too. Then you can both go back to the duck."),
    ] },
    { kind: "say", title: "Practise saying no", prompt: "Grown-up, pretend to be a friend and ask for the password in a silly voice. Child, say no in your own words. Then finish this: “If anyone asks for my password, then I ...” Say the name of the grown-up you would tell.", example: ["Example: “If anyone asks for my password, then I say ‘No thanks, it’s private,’ and I tell my grown-up.”"] },
    end("check who looks after each of your accounts.", ["Without scrolling up, can you say who a password is for?", "Come back in a week and try the silly voice again. Nothing is stored."]),
  ],
  mission: { title: "Who looks after each account?", steps: [
    "Pick the grown-up who helps with your accounts, and pick a day this week.",
    "On that day, list the games and apps you sign in to. Don’t write the passwords on the list.",
    "Check that the grown-up knows how to get back in to each one.",
    "If a friend knows one of your passwords, change it together. Nobody is in trouble.",
    "Agree one if-then: “If anyone asks for my password, then I say no and tell my grown-up.”",
  ] },
  talk: ["What makes it hard to say no to a friend?", "What could you say if a friend keeps asking?", "Grown-up: if they would tell a friend, say “You want to be kind. How could you help without the password?” If they have shared one, say “Thank you for telling me. Let’s change it together.” Stop if they look worried, and do the change yourself later."],
}, {
  id: "when-the-video-wont-stop", title: "When the video won’t stop", pillar: "grow", minutes: 10,
  summary: "After this, you can pick a point to stop before you watch. You can stop when you get there, even if a new video starts.",
  practice: [
    { kind: "choice", title: "One more?", lead: "You and your grown-up agreed two videos. In the second one, a hamster wins a tiny race. It ends. Then a third one starts by itself: “Hamster versus Robot”. What do you do?", options: [
      no("Watch it, because it started by itself", "Hamster versus Robot does sound good. But who chose it, you or the app? What did you agree before you sat down?"),
      ok("Pause it, and stop at two like you agreed", "Yes. You chose, not the app. The hamster and the robot can wait for another day."),
      hmm("Ask your grown-up if you can have one more", "Asking is fair, and sometimes the answer is yes. The video is playing while you ask, though. What could you press first?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "Some apps start the next video by themselves. That’s called autoplay. It can make it hard to stop, and that’s not your fault.",
      "The rule: pick your stopping point before you start. Then stop when you get there.",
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
      hmm("Cover your eyes until it’s over", "That’s funny, and you did want to stop. The show will carry on without you, though. Which button would help?"),
    ] },
    { kind: "say", title: "Pick a stopping point", prompt: "Child, tell your grown-up why it helps to pick a stopping point first. Choose one for next time. Then finish this: “If a new video starts by itself, then I ...”", example: ["Some stopping points: the end of one show, a kitchen timer, or when tea is ready.", "Example: “If a new video starts by itself, then I pause it and stop where I said I would.”"] },
    end("find the autoplay switch and agree your stopping point.", ["Without scrolling up, when is the best time to pick a stopping point?", "Come back in a week and say which stopping point was easiest to keep. Nothing is stored."]),
  ],
  mission: { title: "Turn off autoplay together", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "On that day, open the app you watch most. Look for the autoplay switch and turn it off. If you can’t find one, use a kitchen timer.",
    "Write your stopping point on a sticky note. Put it by the screen.",
    "Try it once. If it didn’t work, pick a new stopping point together.",
    "Agree one if-then: “If a new video starts by itself, then I pause it and stop.”",
  ], link: { href: "/library/platforms/youtube", label: "Open the YouTube guide" } },
  talk: ["What makes it hard to stop watching?", "What would you like to do after screen time?", "Grown-up: if they say they would keep watching, say “I find that hard too. What could help us stop?” Give them time to get to a good stopping point. Stop if it turns into a row about screen time, and try again on a calmer day."],
}, {
  id: "someone-is-unkind-in-a-game", title: "Someone is unkind in a game", pillar: "grow", minutes: 11,
  summary: "After this, you can do two things when game chat turns unkind: stop replying, and tell a grown-up. You can also be kind to someone it happens to.",
  practice: [
    { kind: "choice", title: "The castle that looks like a shoe", lead: "You’re building a castle in a made-up block game. It looks a bit like a shoe, but you like it. Then another player types this. What do you do?", message: { from: "Another player (made up)", text: "your castle is rubbish and so are you. go away" }, options: [
      no("Type something worse, so they know how it feels", "It’s normal to want to. But then they may type something back, and it goes on. What could you do that gives them nothing to answer?"),
      hmm("Stop replying, and keep it to yourself", "Stopping was a strong first move. But the words can still sit in your tummy like a cold potato. Who could you tell?"),
      ok("Stop replying, and tell a grown-up", "Yes. That’s two good moves. The words were not your fault, and you don’t have to fix it alone."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You did two things. You stopped replying, and you told a grown-up.",
      "The rule: if chat turns unkind, stop replying and tell a grown-up you trust. You don’t have to save anything. Just say what happened.",
      "Friends can tease for fun. The clue is how the person feels. If it hurts, or they say stop, it isn’t a joke any more.",
    ] },
    { kind: "choice", title: "Joke or not?", lead: "Your friend Ali sees your castle and types “nice shoe lol”. You and Ali joke like this all the time, and you laugh. Then Ali types “nice shoe lol” about Bea’s castle. Bea types “please stop”. Is it still a joke?", options: [
      ok("Not for Bea. She asked Ali to stop", "Yes. It was the same joke, but it felt fun to you and not to Bea. How the person feels is the clue."),
      no("Yes. It’s the same joke, and you laughed at it", "The words are the same, and yours was a joke. Now look at what Bea typed. How do you think she feels?"),
      hmm("Maybe. Ali might not have meant to be unkind", "That could be true. Ali can be a nice person and still get it wrong. What has Bea said that tells you how it feels to her?"),
    ] },
    { kind: "choice", title: "Oops, that was you", lead: "You’re about to win a kart race. Mo’s kart bumps you into a pond. You type: “you ruin everything”. Mo leaves the game. Now you feel a bit wobbly inside. What do you do?", options: [
      hmm("Say nothing, but let Mo win the next race", "That’s a kind idea. Mo may not know why you did it, though. What short word could you say as well?"),
      ok("Say sorry to Mo, and tell a grown-up what happened", "Yes. Lots of people type something and wish they hadn’t. Saying sorry is a good way to start. A grown-up can help you find the words."),
      no("Say it was Mo’s fault for bumping you", "Landing in a pond is annoying! The bump was part of the game. The words can still hurt. What could you say to put it right?"),
    ] },
    { kind: "choice", title: "Finn’s turn", lead: "Next day, you’re playing with Finn from school. A player types to Finn, “nobody wants you here”. Then they type to you, “or you”. Your grown-up is at work till six. What do you do?", options: [
      hmm("Leave the game, and try to forget about it", "Leaving is a good way to stop replying. Finn may still feel sad, and so may you. What could you say to Finn? Who could you both tell?"),
      no("Stick up for Finn by calling that player some names too", "You want to help Finn, and that’s kind. But more mean words won’t help Finn feel good. What could you say to Finn, not to the other player?"),
      ok("Don’t reply. Ask Finn to play, and tell a grown-up", "Yes. You stopped, you were kind to Finn, and you’ll tell someone. You can tell your grown-up at six, or tell another grown-up you trust now."),
    ] },
    { kind: "say", title: "Say it as an if-then", prompt: "Child, teach your grown-up the two things to do when chat turns unkind. Then finish this: “If someone is unkind in a game, then I ...” Say who you would tell.", example: ["Example: “If someone is unkind in a game, then I stop replying and I tell my grown-up or my teacher.”", "To a friend, you could say: “That wasn’t kind. Do you want to play with me?”"] },
    end("choose two grown-ups you could tell, and find the mute button.", ["Without scrolling up, can you say the two things to do? What is the clue that a joke has stopped being a joke?", "Come back in a week and think of one kind thing to say to Finn. Nothing is stored."]),
  ],
  mission: { title: "Who would you tell?", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "Choose two grown-ups you could tell. One can be at home and one can be somewhere else, like school.",
    "Open a game you play. Look together for how to mute or block a player. If it has no chat, that’s fine. Move on.",
    "Think of one kind thing to say to a friend who is sad about a game. Say it out loud.",
    "Agree one if-then: “If someone is unkind in a game, then I stop replying and tell a grown-up.”",
  ], link: { href: "/guides/cyberbullying", label: "For grown-ups: read the cyberbullying guide" } },
  talk: ["When is teasing fun? When does it stop being fun?", "What would you want a friend to say to you?", "Grown-up: if they say they would be mean back, say “I can see why. What could you do that ends it?” If they tell you they were unkind, say “Thank you for telling me. Let’s work out how to put it right.” Don’t ask who started it. Stop if they get upset, or if something real comes up, and just listen."],
}, {
  id: "what-game-coins-cost", title: "What game coins really cost", pillar: "setup", minutes: 11,
  summary: "After this, you can turn game coins into pounds and count what’s left over. Then you can choose with a grown-up if it’s worth it.",
  practice: [
    { kind: "choice", title: "A hat for your frog", lead: "In a made-up game, you have a pet frog. The frog wants a hat. The hat costs 300 coins. In this game, 100 coins cost £1. How much real money is the hat?", options: [
      no("Nothing, because coins aren’t real money", "They do look like play money. But how do you get them? Each 100 coins costs £1. Count up in hundreds until you get to 300."),
      ok("£3", "Yes. 100, 200, 300. That’s three lots of £1, so the hat costs £3. It’s a very small hat."),
      hmm("£1, because £1 buys coins", "You’re right that £1 buys coins. It buys the first 100. How many hundreds are there in 300?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You turned coins into pounds. Coins can make a price feel like points, so it helps to say it in real money.",
      "The rule: say it in pounds, count what’s left over, then choose with a grown-up.",
    ] },
    { kind: "choice", title: "The skateboard", lead: "Now the frog wants a skateboard. It costs 600 coins. You have no coins. The shop only sells coins in bags. Each bag has 500 coins and costs £5. What would you pay, and what would be left over?", options: [
      hmm("£6, with no coins left over", "Good sum! 600 coins would be £6 if you could buy just 600. But this shop only sells whole bags of 500. How many bags would you need?"),
      no("£5, with none left over", "One bag is £5, so that’s a good place to start. It has 500 coins in it. Is that enough for the skateboard?"),
      ok("£10, with 400 left over", "Yes. Two bags is 1,000 coins, for £10. Take away 600 and you have 400 left. Your frog does not care about sums. Good job you do."),
    ] },
    { kind: "choice", title: "Nearly enough", lead: "You bought the skateboard, so you have 400 coins left. The frog spots a cape for 500 coins. The shop says: “So close! Get another bag!” A bag is still 500 coins for £5. How much more money would you need to pay for the cape?", options: [
      ok("£5, for one more whole bag", "Yes. Then you’d have 900 coins. Take away 500 and you have 400 left over again! You can also leave the 400 coins there. You don’t have to use them up."),
      hmm("£1, because you only need 100 more", "You’re right that you need 100 more coins. Look at the bags again. Can you buy just 100?"),
      no("Nothing, because you’ve got lots of coins", "You do have a big pile! Now check it against the price. You have 400 and the cape costs 500. What would you have to buy?"),
    ] },
    { kind: "choice", title: "The sea world", lead: "This is a new game with new coins. For weeks, you and a friend have wanted to play in its sea world. It costs 200 shells. Shells come in bags of 100, and each bag costs £2. You have no shells. You have birthday money, and you and your grown-up agreed to spend up to £5 on this. What do you say to your grown-up?", options: [
      hmm("“Let’s not. Game coins are never worth it.”", "Saying no is never wrong, and you can change your mind. But do this sum first. How many bags do you need? Is it under £5? Do you still want it?"),
      no("“Let’s get three bags, so we have some for later.”", "Having extra feels nice. Three bags is £6, and you agreed up to £5. How many bags does the sea world need?"),
      ok("“It’s £4, with none left over. I still want it. Can we get it?”", "Yes. Two bags is 200 shells, and that’s £4. It’s under £5, nothing is left over, and you’ve wanted it for weeks. You did the sum and you chose together. Have fun!"),
    ] },
    { kind: "say", title: "Be the shopkeeper", prompt: "Child, teach your grown-up this one. A sofa for a frog costs 200 coins, and 100 coins cost £1. How much is it in pounds? Then finish this: “If I want something in a game, then I ...”", example: ["The sofa costs £2, because it’s two lots of £1.", "Example: “If I want something in a game, then I say it in pounds, count what’s left over, and choose with a grown-up.”"] },
    end("find the real price of one thing in a game you play.", ["Without scrolling up, can you say the three things to do before you buy? Why were there coins left over from the skateboard?", "Come back in a week and turn one more price into pounds. Nothing is stored."]),
  ],
  mission: { title: "How many pounds is that?", steps: [
    "Pick the grown-up who looks after the money, and pick a day this week.",
    "On that day, open the shop in a game you play. You’re only looking. Don’t buy anything yet.",
    "Find one thing you like. Then find the bags of coins. Work out how many you would need, what they cost, and what is left over.",
    "Say if it’s worth it to you. Then agree how much, if anything, you can spend in games each month.",
    "Agree one if-then: “If I want something in a game, then I say it in pounds and ask.”",
  ], link: { href: "/guides/roblox-chat-and-spending", label: "Open the Roblox chat and spending guide" } },
  talk: ["What have you bought in a game that was worth it?", "What else could you do with £10?", "Grown-up: if a sum goes wrong, say “Good try. How many bags would we need?” Use real coins or bits of pasta to count. If they have spent money before, say “Thank you for telling me. Let’s look at it together.” Stop if it feels like a maths test."],
}];
