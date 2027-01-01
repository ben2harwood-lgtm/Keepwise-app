/**
 * Academy, ages 11 to 12, with an adult. Copy rules: see tracks.ts.
 *
 * Methods used (named for the review note): decide first then name the rule, retrieval practice (the recall prompt in
 * each last step), changed cases, “If ..., then I ...” plans and teach-back. The dare activity never names or describes
 * a real risky challenge. Saying no, not sharing, leaving and asking for help are always right answers. No child is asked
 * who they would tell, and every mission works with a made-up example. The copyright lines in “Whose work is it?” come
 * from https://www.gov.uk/copyright and https://www.gov.uk/guidance/exceptions-to-copyright: exceptions exist, so never
 * say that every use needs a yes.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 11 to 12 ---------- */

export const AGES_11_12: Activity[] = [{
  id: "first-group-chat", title: "Your first big group chat", pillar: "grow", minutes: 9,
  summary: "After this, you can make a busy group chat quiet. You can also say what to do when someone in it is being picked on.",
  practice: [
    { kind: "choice", title: "Late at night", lead: "It’s 10.30pm. The class chat has 140 new messages and your phone keeps buzzing. What do you do?", cards: [{ from: "Class chat (made up)", text: "who's still up?? 😂😂" }], options: [
      no("Post “go to sleep!!” so that everyone stops", "It’s a fair thing to want. But one more post could bring more replies. What could you change on your own phone?"),
      hmm("Read all 140 so that you don’t miss anything", "It can feel that way. You don’t have to catch up tonight. How could you stop the buzzing for now?"),
      ok("Mute the chat and read it tomorrow", "Yes. Muting can stop the buzzing, so you can get some sleep. You can catch up tomorrow, or not at all."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You made your phone quiet without a fuss. You can mute a chat, stop replying or put the phone down. You can leave a chat too. If you can’t, ask a grown-up you trust for help.",
      "Big chats can be fun. Some get loud at night, and some turn unkind.",
      "The rule: a loud chat, mute it. An unkind chat, don’t join in, and tell a grown-up you trust. If they don’t help, or they’re the worry, tell a different one, like a teacher. It isn’t yours to fix alone.",
    ] },
    { kind: "choice", title: "Someone is being picked on", lead: "Someone posts a picture of J in the chat. Don’t keep, save or forward J’s picture. If it’s already on your phone, don’t open it again. Tell a grown-up you trust now. What do you do?", cards: [{ from: "Someone in the chat (made up)", text: "lol look at this pic of J, add your best caption 🤣" }], options: [
      ok("Tell a grown-up you trust what happened", "Yes. Use your own words. You don’t have to show the picture to anyone. You can also report it in the app. If they don’t help, tell a different grown-up, like a teacher."),
      no("Wait until you can explain it properly", "It can be hard to find the words. You don’t need the right ones, and you don’t need the picture as proof. Tell a grown-up you trust now."),
      hmm("Message J on their own to check they’re OK", "That’s kind, and J may be glad you did. You don’t have to, and J may need more help than you can give. Tell a grown-up you trust too."),
      no("Add a funny caption, like everyone else", "It may feel like a small joke. To J, each new caption makes it bigger. Already added one, or passed the picture on? Stop there, and tell a grown-up you trust now."),
    ] },
    { kind: "choice", title: "When it’s your friend", lead: "It was your best friend who posted the picture of J. They message you: “It’s just a joke, don’t make it a thing.” What do you do?", options: [
      no("Say nothing, so that you two don’t fall out", "It’s hard when it’s your friend. J still needs help. Tell a grown-up you trust now, so it isn’t all on you."),
      ok("Tell a grown-up you trust what you saw", "Yes. It’s harder when it’s a friend. You can still like your friend and get help for J. If that grown-up doesn’t help, tell a different one."),
      hmm("Ask your friend to take the picture down", "You can ask, but you don’t have to. It isn’t your job to sort it out, and others may have seen it by now. Tell a grown-up you trust, so J can get help."),
    ] },
    { kind: "choice", title: "A new chat, a new name", lead: "Now it’s a game team chat with 12 people. It pings all the time. They keep calling a new player, Ash, rude names. The grown-up you’d usually ask is at work. What do you do?", options: [
      ok("Mute the chat and close it for a break", "Yes. You can take a break from it, and you don’t have to message anyone there. Tell a grown-up you trust now too, so Ash can get help. If one is busy, try another, like a teacher."),
      no("Tell them all off in the chat until they stop", "You want to stick up for Ash, and that’s kind. But a row can grow, and then they may turn on you. You don’t have to argue. Tell a grown-up you trust now."),
      no("Say nothing to anyone, as it’s only a game", "It may look like part of the game. But the names can still hurt. Tell a grown-up you trust now, so Ash can get help. You can leave the chat too."),
      ok("Mute or leave the chat, and tell a grown-up you trust now", "Yes. You asked for help for Ash. If you muted the chat, you can stop reading it. If that grown-up is busy or doesn’t help, tell another one now, like a teacher. You don’t have to message Ash or argue with anyone. If the game lets you, you can report the bullying too."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. What are two things you can do when a chat gets loud or unkind? Then finish: “If someone in a chat is being picked on, then I ...”", example: ["Example: “If someone in a chat is being picked on, then I don’t join in, I don’t save or share pictures or videos of them, and I tell a grown-up I trust.”"] },
    end("plan what to do in a made-up group chat.", ["Recall, aloud or in your head: what can you do with a loud chat, and what can you do with an unkind one?", "Come back in a week and try your if-then again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "A plan for a group chat", steps: [
    "Pick a day this week to do this with a grown-up you trust.",
    "Make up a group chat with a funny name. You don’t need to open a real one.",
    "Plan what you’d do if it got loud at night. You could mute it, stop replying or put the phone down.",
    "Think of two grown-ups you trust. One can be at school. You can keep their names to yourself.",
    "Agree one if-then: “If a chat gets unkind, then I don’t join in, and I tell a grown-up I trust. If they don’t help, I tell another one.”",
    "Up to you: the person whose account it is can look, in private, at who can add them to groups. They don’t have to open any messages. Stop if a change could put anyone at risk.",
  ], link: { href: "/library/platforms/whatsapp", label: "For grown-ups: open the WhatsApp guide" } },
  talk: ["What’s the best thing about your group chats, and what’s the worst?", "What would make it easier to tell someone if a friend was being unkind?", "Grown-up: if they pick a wrong option, say “That one is tempting. What would help here?” Don’t ask to read their chats or see a picture. If they tell you about a real one, stop the practice, say “I’m glad you told me” and listen."],
}, {
  id: "free-skins", title: "The “free skins” offer", pillar: "spot", minutes: 9,
  summary: "After this, you can leave a free game offer that wants your sign-in. You open the game yourself and look there instead.",
  practice: [
    { kind: "choice", title: "A trading site", lead: "You find a site that says it can swap your old skins, or game outfits, for rare ones. A button says “Sign in with your game account to start trading”. Already signed in on a site like this? Stop, and tell a grown-up you trust now. What do you do?", options: [
      no("Sign in, because it looks just like the real game’s site", "It does look right. But a look can be copied. If you’ve already signed in, tell a grown-up you trust now. The game’s own help page can show you both what to do."),
      hmm("Ask a friend if the site worked for them", "It’s good to stop and ask. Your friend may not know who runs the site. Where else could you look?"),
      ok("Close it, and look for swaps in the game itself", "Yes. The site never gets your sign-in. If you can’t find swaps in the game, leave it, or ask a grown-up you trust. Already signed in on a site like this? Tell them now."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You left the offer and opened the game yourself. So the site didn’t get your sign-in.",
      "Some sites make up a prize to get your sign-in. With it, they could take your account. Already signed in, typed in details or installed something? Stop, and tell a grown-up you trust now. If they don’t help, tell a different one, like a teacher.",
      "If you installed something from the offer, use a different device for all of these steps. Could money or bank details be at risk? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest. Then open the game’s own help page together, on a device you trust. Check the email account too. Change your password, and change it anywhere else you used it. Choose a different new password for each account. Then sign out other devices. If you can’t get in, use the game’s account recovery. If you installed something, ask a grown-up you trust to get that device checked before you sign in on it again.",
      "The rule: don’t sign in from an offer. Open the game yourself and look there. Keep your password and sign-in codes private, also from friends.",
    ] },
    { kind: "choice", title: "The code maker", lead: "A video shows an app that makes free gift card codes. It says: “Just type your account name and do a quick survey.” Already typed something in? Tell a grown-up you trust now. What do you do?", options: [
      ok("Skip it, and look in your game for its own rewards", "Yes. It wants things from you first, and it’s not from the game. Your game may have its own free rewards. If you’ve already typed something in, tell a grown-up you trust now."),
      no("Do the survey, as it only takes a few minutes", "A few minutes seems a small price. But you don’t know who gets your answers. Already done it? Tell a grown-up you trust now."),
      hmm("Read the comments to see if it worked for others", "It’s smart to look for proof. But comments can be made up. Where would the game show its own rewards?"),
      no("Type your account name, but not your password", "You held back the big one, which is good. Your name still tells them which account is yours. Already typed it in? Don’t give them anything else, and tell a grown-up you trust now."),
    ] },
    { kind: "choice", title: "The blue hat", lead: "You open your game yourself. There’s a new sign on the main screen. You’d love a new hat. What do you do?", cards: [{ from: "Rewards page in the game (made up)", text: "This weekend: play 3 matches and get a free blue hat!" }], options: [
      ok("Leave it alone, because you don’t want to join in", "Yes. You can leave any offer, even a real one. You don’t need a reason."),
      ok("Check what it asks for, then play for the hat", "Yes. In this made-up game, the hat is a real reward. You opened the game yourself, and it asks for 3 matches. It doesn’t want your password, a code or money."),
      ok("Ask a grown-up to look at it before you play", "Yes. Asking is a right answer too. You can look together at where you found it and what it asks for."),
      no("Find a site that gives you the hat without the matches", "It sounds quicker, so it’s tempting. But a site like that may want your sign-in. Already signed in on one? Tell a grown-up you trust now."),
    ] },
    { kind: "choice", title: "When a friend sends it", lead: "You’re on your own at home. A friend you know from school sends you this. You want it to be true. Already signed in? Stop, and ring a grown-up you trust now. What do you do?", cards: [{ from: "Your friend (made up)", text: "free skins event!! sign in on this page, it worked for me, i got 3 😍" }], options: [
      ok("Leave the link, and look for the event in the game", "Yes. Even if you find the same event there, leave the link alone. Someone else may be using your friend’s account. Tell a grown-up you trust. If you’ve already signed in, tell them now."),
      no("Open the link and sign in, since your friend got 3 skins", "It’s easy to trust a friend. But someone else could be using their account. Already signed in? Stop, and ring a grown-up you trust now."),
      hmm("Message your friend to ask if it’s really them", "It’s good to check. But if someone has their account, that person could reply. You could ask when you next see your friend at school. Don’t arrange to meet just to check. What could you do about the link now?"),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. Why was the blue hat fine, and why leave the friend’s link? Then finish: “If I see a free offer for my game, then I ...”", example: ["Example: “If I see a free offer for my game, then I open the game myself and look there. I don’t sign in from the link.”"] },
    end("plan a second lock for a made-up game account.", ["Recall, aloud or in your head: where do you look for a game’s own rewards, and what do you do with the link?", "Come back in a week and try the friend’s message again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Plan a second lock", steps: [
    "Pick a day this week to do this with a grown-up you trust.",
    "Make up a player called Bo, with a game account, an email address and a phone. You don’t need to open a real account.",
    "Plan how Bo would get back in if the phone got lost. Bo sorts that out before adding a second lock.",
    "Add Bo’s second lock. That means a code or an app as well as the password. Bo keeps the password and codes private, also from friends.",
    "Agree one if-then: “If an offer asks me to sign in, then I close it and look in the game.”",
    "Up to you: the person who looks after a real account can check, in private, that they could get back in. Then they can turn on two-step sign-in, if the game has it. Stop if a change could put anyone at risk.",
  ], link: { href: "/guides/roblox-chat-and-spending", label: "Open the Roblox guide" } },
  talk: ["What free things have you got in a game that were real?", "What would make it easier to tell someone if you lost your account?", "Grown-up: if they pick a wrong option, say “That one looks real. Where else could we look?” If they’ve signed in to a site like this before, say “Thanks for telling me. Let’s sort it out now.” Could money or bank details be at risk? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, whoever the account belongs to should call the bank now, on the number on their card. “Need help now?” at the top of this page has the rest. Then use the game’s own help page. Change the password there and anywhere else they used it, and sign out other devices. Stop if it starts to feel like a telling-off."],
}, {
  id: "who-sees-where", title: "Who sees where you are", pillar: "setup", minutes: 9,
  summary: "After this, you can say no to sharing where you are. If you ever want to share, you can ask three things first: who sees it, for how long, and how to turn it off.",
  practice: [
    { kind: "choice", title: "An app asks", lead: "You’ve just got a new drawing app. You want to start. A box pops up: “Share your location with friends?” What do you do?", options: [
      no("Tap yes, because friends are only people you know", "It sounds like people you know. But an app’s friends list can include people you’ve never met. Already tapped yes? Tell a grown-up you trust now. They can help you turn it off."),
      ok("Tap not now, and start drawing", "Yes. You can draw without sharing where you are. You can leave it off for good."),
      ok("Ask a grown-up you trust before you tap", "Yes. Asking is a right answer too. Leave it off while you check together. You can still say no."),
      no("Tap yes for now, and check who sees it after", "It feels quicker, as you want to draw. But people could see where you are before you check. Already tapped yes? Tell a grown-up you trust now. They can help you turn it off."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You didn’t share where you are just because a box asked. “No” is a full answer, also to family and friends.",
      "The rule: leave it off, unless you want to share and you’ve agreed it with a grown-up you trust. Even then, ask three things. Who sees it? For how long? How do I turn it off?",
      "There are two things to check. Can the app use where you are? A map can use it to show you the way, without showing it to your friends. Can other people see where you are? That’s sharing. They can be two different settings.",
      "If you can’t find all three answers, leave it off. Never share where you are with someone you only know online.",
      "Has someone pushed you to share, or does someone checking on you worry you? Tell a grown-up you trust now. It can be a different one, like a teacher. If you’re afraid of the person, don’t tell them. Tell a different grown-up you trust before you change any settings.",
    ] },
    { kind: "choice", title: "Nan and the bus", lead: "Your nan is meeting you off the bus. It’s a new route for you. She asks to see where you are on her phone until you get there. What do you do?", options: [
      ok("Say no thanks, and agree when you’ll text or call her", "Yes. You can say no, even to family. A text or a call can be enough. If the bus is late or the plan changes, call Nan or another grown-up you trust."),
      no("Share with everyone on your list, so that Nan is sure to see it", "You want Nan to find you, and that makes sense. But lots of other people may be on that list. You don’t have to share at all. You could text or call Nan instead."),
      ok("Share it with just Nan for this trip, if you want to and a grown-up you trust has agreed", "Yes. It’s one person and one trip, and you turn it off when you meet. You can still change your mind."),
    ] },
    { kind: "choice", title: "A friend asks", lead: "A friend from school texts: “Turn your location on so we can meet up! Just leave it on.” You like them a lot. What do you do?", options: [
      no("Turn it on and leave it on, because you know them well", "You do know them, so this one is hard. But you can make a plan without it, and someone else could be using their phone. Already turned it on? Tell a grown-up you trust now. They can help you turn it off."),
      ok("Say you’ll check the plan with a grown-up you trust first", "Yes. That’s a full answer. Leave your location off while you ask."),
      hmm("Share it just for the meet-up", "A short time shows less than leaving it on. But you don’t have to share at all. Leave it off for now. Who could look at the plan with you first?"),
      ok("Say “I keep my location off”", "Yes. You can make a plan without sharing where you are. Check it with a grown-up you trust. If your friend keeps asking after you say no, stop replying and tell a grown-up."),
    ] },
    { kind: "choice", title: "The map game", lead: "You’re at the park with your cousin. There’s no grown-up to ask. You both want to try a new map game. What do you do?", cards: [{ from: "Map game (made up)", text: "All players can see where you are while the game is open. To stop, close the game." }], options: [
      no("Play, because it tells you how to turn it off", "Good spot. It does tell you how to stop. But “all players” can mean people you don’t know. Already opened it? Close it now, and tell a grown-up you trust."),
      ok("Leave the game closed, and do something else", "Yes. There’s no rush. Even a short game could show strangers where you are. You can check the game with a grown-up you trust another day, or never play it."),
      no("Play, but just for ten minutes", "Ten minutes feels short. But strangers could still see where you are. Already played? Close it now, and tell a grown-up you trust."),
      hmm("Look for a way to pick who sees you", "It’s good to ask who can see you. But this game says all players can, and there’s no grown-up to check it with. What could you do in the park without it?"),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. What are the three things to ask? You can use the made-up map game to show how. Then finish: “If an app or a friend asks where I am, then I ...”", example: ["Example: “If an app or a friend asks where I am, then I leave it off. I can always say no. If I want to share, I check with a grown-up I trust first. I ask who sees it, for how long, and how I turn it off.”"] },
    end("check who can see you on a made-up phone.", ["Recall, aloud or in your head: what can you always say, and what are the three things to ask?", "Come back in a week and try the map game question again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Location check", steps: [
    "Pick a day this week to do this with a grown-up you trust.",
    "Make up a phone with three apps: a map, a drawing app and a game. You don’t need to open a real phone.",
    "Look at each made-up app. Does it need to know where you are? If it doesn’t, turn it off on your made-up phone.",
    "A map can use your location to guide you as you move. You can also type in a starting point yourself, and leave location off. Sharing where you are is different. Using a map doesn’t mean other people have to see where you are. So check sharing too, and make up the answers: who sees it, for how long, and how to turn it off. You don’t have to talk about anyone’s real phone.",
    "Agree one if-then: “If an app or a person asks where I am, then I leave it off and check with a grown-up I trust. I can still say no.”",
    "Up to you: the person whose phone it is can look at its real settings in private. If a change could upset someone or put anyone at risk, leave it alone. Tell a grown-up you trust first.",
  ], link: { href: "/guides/snapchat-family-center", label: "For grown-ups: open the Snapchat guide (for ages 13 and over)" } },
  talk: ["When might it help to share where you are?", "What would make it easier to say no, or to tell someone if sharing worried you?", "Grown-up: not sharing is a right answer. If they pick a wrong option, say “What could you do without sharing?” If you follow their location, tell them so and say why. Don’t ask to look at their phone, or ask who else can see it. If they seem worried, stop the practice and listen."],
}, {
  id: "streaks-and-pings", title: "Streaks and pings", pillar: "grow", minutes: 9,
  summary: "After this, you can tell a ping that needs you from one that just wants you back, and choose what gets through.",
  practice: [
    { kind: "choice", title: "The streak", lead: "It’s bedtime. You and your friend have sent each other a photo each day for 87 days. You forgot today. What do you do?", cards: [{ from: "App (made up)", text: "🔥 Your 87-day streak ends in 1 hour!" }], options: [
      ok("Go to bed, and chat to your friend tomorrow", "Yes. The number may go, but you can still talk tomorrow. You can say you needed sleep. If someone keeps pushing you about a streak, tell a grown-up you trust."),
      hmm("Send something just to keep the number going", "That can be tempting. Did you want to say hello, or did the clock make you do it? You’re allowed to let the number go."),
      no("Stay up for a long chat, so that the streak is worth it", "It’s nice to want a real chat. But it’s late, and the app picked the time. When would be a better time for you both?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You chose what to do. The app’s clock didn’t choose for you.",
      "Some apps use streaks, reminders and pings to bring you back. That doesn’t make them bad. It helps to notice.",
      "The rule: ask who needs me. Is it a person who needs an answer, or an app that wants me back?",
    ] },
    { kind: "choice", title: "Homework time", lead: "You have one page of maths to do. Your phone buzzes every few minutes. It’s the class chat and two games. What do you do?", options: [
      no("Reply to them all now, so that they stop", "It feels like a way to clear them. But replying could start another chat. What could you change on your phone?"),
      hmm("Turn the sound off, and leave it face up next to you", "Quiet is a good start. The screen might still light up. What would help you not to look?"),
      ok("Turn on a focus mode until the maths is done", "Yes. The pings can wait, and fewer of them may help you concentrate. Then you can look at them all in one go. Next, check that people who may need you can still get through."),
      no("Look at each one, but only for a second", "One second is hard to stick to. A quick look can interrupt your maths. How could you look at them all later?"),
    ] },
    { kind: "choice", title: "When it’s a real message", lead: "Focus mode was on. You’ve only just seen a text from home: “Running late. Please walk back with Sam.” What do you do?", options: [
      no("Turn focus mode off, and never use it again", "It let you down today, so that makes sense. But then all the pings come back. First, check your way home with a grown-up you trust. Then, could you let just some pings in?"),
      ok("Check your way home first. Later, choose who can get through", "Yes. Call home, or another grown-up you trust, before you set off. If nobody answers, stay with a grown-up you trust, like a teacher, and ask for help. Later, pick the people you trust who may need to reach you. Test that a call and a message get through."),
      hmm("Look at your phone every ten minutes from now on", "You’d see the next text, but you’d have to keep stopping. First, check your way home with a grown-up you trust. Then, how could the phone let some people through?"),
    ] },
    { kind: "choice", title: "Two pings at once", lead: "It’s Saturday, 1.40pm. You’re making cakes with your cousin. Two pings land. Zed is a friend from school. What do you do?", cards: [
      { from: "Game (made up)", text: "⏰ Only 2 hours left! Your team needs you!" },
      { from: "Zed, your friend (made up)", text: "football at 3? need to know by 2 so i can book" },
    ], options: [
      no("Open the game, because its clock is running out", "A clock makes things feel big. Who set that clock? Now look at who is waiting for an answer."),
      ok("Leave them both until the cakes are done", "Yes. You can stay with your cousin, and you don’t owe anyone a quick answer. Zed wants to book by 2, so you may miss this game. If you’d like to play, you could tell Zed before then."),
      no("Look at both, then see what else is new", "It’s easy for one look to turn into ten. Pick the one ping that needs you. Which is it?"),
      ok("Tell Zed yes or no, then turn off the game’s pings", "Yes. Zed needs an answer by 2, and “no” is fine. The game just wants you back, and it can wait."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. How can you tell a ping that needs you from one that doesn’t? Then finish: “If my phone buzzes while I’m busy, then I ...”", example: ["Example: “If my phone buzzes while I’m busy, then I ask if a person needs me. If not, I leave it until I’m done.”"] },
    end("plan focus times for a made-up phone.", ["Recall, aloud or in your head: what’s the one thing to ask when your phone buzzes?", "Come back in a week and try the two pings again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Plan focus times", steps: [
    "Pick a day this week to do this with a grown-up you trust.",
    "Make up a phone that gets ten pings a day. Some are from people, and some are from apps. You don’t need to open a real phone.",
    "Choose which pings can wait for homework or bedtime. Then make up who still needs to get through.",
    "Agree where your phones will stay overnight. Anyone who needs theirs close by can keep it, and they don’t have to say why.",
    "Agree one if-then: “If I start my homework, then I turn on focus mode, and people I trust can still get through.”",
    "Up to you: the person whose phone it is can set this up for real, in private. Test that a call and a message still get through. If they don’t, turn it off again. Stop if a change could put anyone at risk.",
  ], link: { href: "/guides/screen-time-agreement", label: "Open the screen time agreement guide" } },
  talk: ["Which app is hardest to put down, for each of us?", "Which pings do you like to get?", "Grown-up: if they pick a wrong option, say “I do that one too. Who needs an answer here?” Share one ping you find hard to leave. Stop if it turns into a talk about how much time they spend."],
}, {
  id: "the-dare-everyone-is-doing", title: "The dare everyone is doing", pillar: "grow", minutes: 10,
  summary: "After this, you can say no to a dare, step away and get help. You can also ask two questions before you join in with a challenge.",
  practice: [
    { kind: "choice", title: "Already filming", lead: "It’s break time. Your friend Kai wants you to try a dare. It looks like one that could hurt someone. Six people are watching. What do you do?", cards: [{ from: "Kai, holding up a phone (made up)", text: "Everyone’s doing it! I’m filming. You’re next. Go!" }], options: [
      no("Do it fast, before anyone thinks you’re scared", "It’s hard with six people looking. But someone could get hurt. You can say no and step away. Then tell a teacher or another grown-up you trust now."),
      ok("Say “No. Stop filming me” and step away", "Yes. You can always say no, even if everyone else joins in. Tell a teacher or another grown-up you trust now, because someone could get hurt."),
      ok("Walk away without a word, and find a teacher", "Yes. You don’t have to explain or argue. You got away, and you got help."),
      no("Say “Maybe later” and stay to watch", "It can feel easier than saying no. But someone could get hurt while you watch. Step away, and tell a teacher or another grown-up you trust now."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 if someone is badly hurt too.",
      "You said no or walked away. That comes first. Then tell a grown-up you trust now. If they don’t help, tell a different one, like a teacher. Have you already done a dare, and you’re hurt or worried? Tell them now too.",
      "For any challenge, ask two questions. One: could someone get hurt or upset? If it’s yes or maybe, don’t do it.",
      "Two: would I want to do it if nobody was filming? If it’s no, leave it. If it’s yes, you can still say no.",
      "Some challenges can be fun. Filming needs its own yes from each person in it. “No”, “not sure” or no answer means don’t film and don’t share.",
    ] },
    { kind: "choice", title: "The odd sock dance", lead: "Your class has a new challenge. You put on odd socks and do a silly dance for ten seconds. Nobody is filming. You think it looks funny. What do you do?", options: [
      ok("Join in, because you want to", "Yes. You asked both questions and got two good answers. You can stop whenever you like."),
      ok("Say no thanks, because you don’t feel like it", "Yes. You can say no to a fun one too. You don’t need a reason."),
      ok("Ask a grown-up if it’s OK before you say yes", "Yes. Asking is a right answer too. The two questions can help you both decide."),
      no("Film everyone’s feet and post it", "It could look funny. But each person decides if they’re filmed and if it’s shared. Already posted one? Take it down now, and tell a grown-up you trust."),
    ] },
    { kind: "choice", title: "The joke on your brother", lead: "Kai wants to film a joke that could upset your little brother. Nobody has asked him. Kai says: “No one gets hurt. It’s only a joke!” What do you do?", options: [
      no("Do it, as it’s only a joke", "Kai makes it sound small. But a joke can hurt someone’s feelings. Already filmed one? Don’t share it, and tell a grown-up you trust now."),
      hmm("Ask your brother if he minds being in a video", "It’s kind to ask him. But he may say yes just to please you, and the joke could still upset him. What could you do that he’d enjoy too?"),
      ok("Leave it, and do something you both enjoy, with no filming", "Yes. The joke could upset him, so you left it out. If Kai won’t drop it, tell a grown-up you trust now."),
    ] },
    { kind: "choice", title: "Kai is about to do it", lead: "You’re walking home. No grown-up is near. Kai is about to try a new dare, one that could hurt someone. Kai says: “Do it with me. Don’t be boring!” If Kai is in danger now or badly hurt, call 999 first. What do you do?", options: [
      no("Film it, so that Kai isn’t doing it all alone", "You want to be there for Kai. But don’t film, and move back. If anyone is in danger now or badly hurt, or someone is threatening violence, call 999 first. If not, call or find a grown-up you trust now."),
      ok("Say “No thanks”, walk away and tell a grown-up now", "Yes. You said no, and that’s a big thing. You don’t have to stop Kai yourself. If anyone is in danger now or badly hurt, or someone is threatening violence, call 999 first. If not, call or find a grown-up you trust now."),
      no("Do it too, so that you can look out for each other", "You’re a loyal friend. But then two of you could get hurt. Move back. If anyone is in danger now or badly hurt, or someone is threatening violence, call 999 first. If not, call or find a grown-up you trust now."),
      ok("Move back, say “Don’t do it, Kai”, and get help now", "Yes. You kept back and you got help. Only speak up if you can do it without getting close. If anyone is in danger now or badly hurt, or someone is threatening violence, call 999 first. If not, call or find a grown-up you trust now."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. What do you do first if a dare could hurt someone? Now find your own way to say no. Make it short. Then finish: “If a dare could hurt someone, then I ...”", example: ["Example: “If a dare could hurt someone, then I say no, step away and tell a grown-up I trust. If anyone is in danger now or badly hurt, I call 999 first.”", "Example of a no: “Not for me. I’m off.”"] },
    end("make up a challenge where nobody could get hurt or upset.", ["Recall, aloud or in your head: what do you do first if a dare could hurt someone? What are the two questions for any other challenge?", "Come back in a week and try the sock dance questions again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Make up a good one", steps: [
    "Pick a day this week to do this with a grown-up you trust. Other people can join in if they want to.",
    "Make up a silly challenge that takes ten seconds. Pick one where nobody could get hurt or upset. Ask the two questions about it.",
    "You can stop there. Or try it, if everyone wants to. Put the cameras away. Anyone can say no or stop.",
    "Swap your best way to say no to a dare. Pick one that sounds like you.",
    "Agree one if-then: “If a dare could hurt someone, then I say no, step away, don’t film, and get a grown-up. If anyone is in danger now or badly hurt, I call 999 first.”",
  ] },
  talk: ["What’s the most fun challenge you’ve seen?", "What makes it hard to say no when people are watching?", "Grown-up: if they pick a wrong option, say “That’s hard with people watching. What could you do to get away?” Don’t name or look up a risky dare to make the point. If they say they’ve done one, stop the practice. First check if anyone is badly hurt or in danger now, and call 999 if so. Then say “I’m glad you told me” and listen."],
}, {
  id: "whose-work-is-it", title: "Whose work is it?", pillar: "grow", minutes: 11,
  summary: "After this, you can ask who made a picture or song. You can check if you may use it, and say whose it is.",
  practice: [
    { kind: "choice", title: "The owl photo", lead: "You’re making a school slide about owls. You find a great owl photo on a blog. There’s no name under it. What do you do first?", options: [
      no("Put it on the slide, because there’s no name on it", "It does look like it’s no one’s. But someone took that photo. Where on the blog could you find out who?"),
      hmm("Write down the blog’s address, so that you can find it again", "That’s useful, and you’ll need it. It tells you where the photo is. What do you still need to know?"),
      ok("Look on the blog for who took it and if you may use it", "Yes. Try the “about” page or the end of the post. If you can’t find out, pick a photo that tells you."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You asked two things. Who made it? May I use it? Then comes a third: say whose it is.",
      "Credit means you say who made it. Permission means you’ve been told yes. They are not the same, and you may need both.",
      "In the UK, a person who makes a picture or a song most often gets copyright in it. They don’t have to sign up.",
      "Copyright means others often need a yes to use it. Not always. The law lets people use some work without asking, such as for some teaching. If you’re not sure, ask your teacher.",
    ] },
    { kind: "choice", title: "The song at the end", lead: "Your group is making a video about the school fair. It will go online. Zara wants to use a song by a big band. She says: “It’s fine. I’ll put their name at the end.” What do you say?", options: [
      ok("“Let’s find a song we’re allowed to use, and credit that”", "Yes. Zara was right to want to add a name. But a name doesn’t mean the band said yes. Check that you may use the song you pick in an online video, and do what it asks for the credit."),
      hmm("“Put the name of the song in too, not just the band”", "That’s a start. It tells people what they’re hearing. Now ask the other question. Who said you could use it?"),
      no("“Just use ten seconds. A short bit of a song is always OK”", "That’s an easy mistake to make. But short doesn’t always mean yes. Where could you find a song that says you may use it?"),
    ] },
    { kind: "choice", title: "Your dragon", lead: "Your friend Leo has made a poster for the school hall. The dragon on it is yours. He copied your drawing line by line. He says: “I just loved it!” What do you do?", options: [
      no("Copy one of Leo’s drawings, so that you’re even", "It’s not nice to be copied, so that’s a real feeling. But then you both feel bad. What do you want Leo to do?"),
      ok("Say “That’s my dragon. Please add my name or change it”", "Yes. You were clear and kind. You can ask for your name on it, or say you’d rather he didn’t use it."),
      ok("Ask your teacher to have a word with Leo about it", "Yes. Asking for help is a right answer too. Your teacher can talk to Leo, or help you tell him how you feel."),
    ] },
    { kind: "choice", title: "Moon Drums", lead: "Now you need a drum beat for a science video. It will go on the class page. Your grown-up is out. You find this on Jo P’s own music page. What do you do?", cards: [{ from: "Jo P’s page (made up)", text: "Moon Drums. I made this! Free to use in school videos. Please say it’s by Jo P." }], options: [
      ok("Leave it, and make your own drum beat", "Yes. You don’t have to use anyone’s music, even when they say you can. If you make your own, you can put your own name on it."),
      ok("Wait, and ask your teacher before you use it", "Yes. Asking is a right answer too. You don’t need to message Jo. Don’t message someone you don’t know on your own. You can read the page with your teacher."),
      no("Use it with no name, because the page says it’s free", "You’re right that you can use it. Jo asks for one thing back. Read the last line. What is it?"),
      ok("Use it, and put “Moon Drums by Jo P” in the video", "Yes. You know who made it, you know you may use it, and you said whose it is. That’s all three."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it, point to it or think it. How are credit and permission not the same? Think of the band’s song that Zara wanted to use. Then finish: “If I want to use something I didn’t make, then I ...”", example: ["Example: “If I want to use something I didn’t make, then I ask who made it, check if I may use it, and say whose it is.”"] },
    end("write a proper credit for one picture or song.", ["Recall, aloud or in your head: what are the three things to do before you use someone’s work?", "Come back in a week and try the owl photo again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Give one good credit", steps: [
    "Pick someone to do this with, such as a grown-up or a friend in your class. Pick a day this week.",
    "On that day, use the made-up Moon Drums page. Or pick one picture or song from your own schoolwork. Look for who made it.",
    "Look for words that say if you may use it. If you can’t find any, pick a different one or ask your teacher.",
    "Write the credit: what it’s called, who made it and where you found it. Add anything else the page asks for, such as a link.",
    "Agree one if-then: “If I can’t find out who made it or if I may use it, then I ask my teacher or pick a different one.”",
  ] },
  talk: ["How would you feel if someone used your drawing and didn’t say it was yours?", "What have you made that you’d be happy for others to use?", "Grown-up: if they pick a wrong option, say “I can see why you thought that. Who made it, and what did they say?” Don’t turn it into a law lesson. If you’re not sure about a rule, say “I don’t know. Let’s ask school.” Stop if they start to worry about old work."],
}];
