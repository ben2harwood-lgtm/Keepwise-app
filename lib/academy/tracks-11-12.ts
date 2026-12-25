/**
 * Academy, ages 11 to 12, with an adult. Copy rules: see tracks.ts.
 *
 * Methods used (named for the review note): decide first then name the rule, retrieval practice (the recall prompt in
 * each last step), changed cases, “If ..., then I ...” plans and teach-back. The dare activity never names or describes
 * a real risky challenge. The copyright lines in “Whose work is it?” come from https://www.gov.uk/copyright and
 * https://www.gov.uk/guidance/exceptions-to-copyright: exceptions exist, so never say that every use needs a yes.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 11 to 12 ---------- */

export const AGES_11_12: Activity[] = [{
  id: "first-group-chat", title: "Your first big group chat", pillar: "grow", minutes: 9,
  summary: "After this, you can make a busy group chat quiet. You can also say what to do when someone in it is being picked on.",
  practice: [
    { kind: "choice", title: "Late at night", lead: "It’s 10.30pm. The class chat has 140 new messages and your phone keeps buzzing. What do you do?", cards: [{ from: "Class chat (made up)", text: "who's still up?? 😂😂" }], options: [
      no("Post “go to sleep!!” so that everyone stops", "It’s a fair thing to want. But one more post often brings more replies. What could you change on your own phone?"),
      hmm("Read all 140 so that you don’t miss anything", "It can feel that way. Most of it will still be there tomorrow. How could you stop the buzzing for now?"),
      ok("Mute the chat and read it tomorrow", "Yes. You get some sleep, and you’re still in the chat. Nobody gets told off."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You made the chat quiet without a fuss. You can mute a chat, leave it, or not reply.",
      "Big chats can be fun. Some get loud at night, and some turn unkind.",
      "The rule: a loud chat, mute it. An unkind chat, don’t join in, and tell a grown-up. It isn’t yours to fix alone.",
    ] },
    { kind: "choice", title: "Someone is being picked on", lead: "Someone posts a picture of J in the chat. Don’t keep, save or forward J’s picture. What do you do?", cards: [{ from: "Someone in the chat (made up)", text: "lol look at this pic of J, add your best caption 🤣" }], options: [
      ok("Tell a grown-up you trust what happened", "Yes. You can say what you saw in your own words. You don’t need to show the picture."),
      no("Take a screenshot of J’s picture to show a grown-up", "Don’t save or share the picture. Tell a grown-up what happened instead."),
      hmm("Message J on their own to check they’re OK", "That’s kind, and J may be glad you did. J may need more help than you can give. Who else could you tell?"),
      no("Add a funny caption, like everyone else", "It may feel like a small joke. To J, each new caption makes it bigger. Think about who could help J instead."),
    ] },
    { kind: "choice", title: "When it’s your friend", lead: "It was your best friend who posted the picture of J. They message you: “It’s just a joke, don’t make it a thing.” What do you do?", options: [
      no("Say nothing, so that you two don’t fall out", "It’s hard when it’s your friend. J still needs help. Who could you tell, so it isn’t all on you?"),
      ok("Tell a grown-up what you saw", "Yes. It’s harder when it’s a friend. You can still like your friend and get help for J."),
      hmm("Ask your friend to take the picture down", "That’s a good start, and it may work. Others may have seen it by now. Who could help J next?"),
    ] },
    { kind: "choice", title: "A new chat, a new name", lead: "Now it’s a game team chat with 12 people. It pings all the time. They keep calling a new player, Ash, rude names. Your grown-up is at work until 6. What do you do?", options: [
      hmm("Mute the chat, so that you don’t have to see it", "A break is fine, and you’ve earned one. Ash is still in there. Who could you tell when they’re free?"),
      no("Tell them all off in the chat until they stop", "You want to stick up for Ash, and that’s good. A row can grow, and then they may turn on you. Think about who could help."),
      no("Leave the chat, and forget it, as it’s only a game", "You can leave any chat. The names still hurt, even in a game. What could you do for Ash first?"),
      ok("Mute it, ask if Ash is OK, and tell a grown-up at 6", "Yes. You made it quiet, you were kind, and you got help. If it can’t wait until 6, tell a teacher or a grown-up near you."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up two things you can do when a chat gets loud or unkind. Then finish: “If someone in a chat is being picked on, then I ...”", example: ["Example: “If someone in a chat is being picked on, then I don’t join in, I don’t save or share pictures or videos of them, and I tell a grown-up I trust.”"] },
    end("check the group settings on your chat app together.", ["Recall: without scrolling up, say what you can do with a loud chat, and what you can do with an unkind one.", "Come back in a week and say your if-then again. Nothing is stored."]),
  ],
  mission: { title: "Group chat settings, together", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "On that day, open your chat app’s privacy settings. Look at who can add you to groups.",
    "Mute one chat, then turn the sound back on, so that you know how.",
    "Name two grown-ups you could tell if a chat got unkind. One can be at school.",
    "Agree one if-then: “If a chat gets unkind, then I don’t join in, and I tell one of my two grown-ups.”",
  ], link: { href: "/library/platforms/whatsapp", label: "Open the WhatsApp guide" } },
  talk: ["What’s the best thing about your group chats, and what’s the worst?", "What would make it easier to tell someone if a friend was being unkind?", "Grown-up: if they pick a wrong option, say “That one is tempting. Who else could help J?” Don’t ask to read their chats. If they tell you about a real one, say “I’m glad you told me” and stop the practice there."],
}, {
  id: "free-skins", title: "The “free skins” offer", pillar: "spot", minutes: 9,
  summary: "After this, you can check if a free game offer is real. You open the game yourself and look for it there.",
  practice: [
    { kind: "choice", title: "A trading site", lead: "You find a site that says it can swap your old skins for rare ones. A button says “Sign in with your game account to start trading”. What do you do?", options: [
      no("Sign in, because it looks just like the real game’s site", "It does look right. But a look can be copied. Think about where you could go to see if the swap is real."),
      hmm("Ask a friend if the site worked for them", "It’s good to stop and ask. Your friend may not know who runs the site. Where else could you look?"),
      ok("Close it, and trade only inside the game itself", "Yes. If your game has swaps, you can find them in the game. The site never gets your sign-in."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You left the offer and went to the game. That’s the check.",
      "Some sites make up a prize to get your sign-in. With it, they could take your account. If you’ve already signed in on one, tell a grown-up straight away. Together, open the real game to change your password, and anywhere else you used it. Then sign out other devices.",
      "The rule: don’t sign in from an offer. Open the game yourself and look for the offer there.",
    ] },
    { kind: "choice", title: "The code maker", lead: "A video shows an app that makes free gift card codes. It says: “Just type your account name and do a quick survey.” What do you do?", options: [
      ok("Skip it, and look in your game for real rewards", "Yes. It wants things from you first, and it’s not from the game. Your game may have its own free rewards."),
      no("Do the survey, as it only takes a few minutes", "A few minutes seems a small price. But look at what it asks you to type. Who gets those answers?"),
      hmm("Read the comments to see if it worked for others", "It’s smart to look for proof. But comments can be made up. Where would a real reward show up?"),
      no("Type your account name, but not your password", "You held back the big one, which is good. Your name still tells them which account is yours. Look for the offer in the game instead."),
    ] },
    { kind: "choice", title: "The blue hat", lead: "You open your game yourself. There’s a new sign on the main screen. You’d love a new hat. What do you do?", cards: [{ from: "Rewards page in the game (made up)", text: "This weekend: play 3 matches and get a free blue hat!" }], options: [
      no("Leave it alone, because free things online are always a trick", "It’s good to be careful. But some free things are real. Look at where you found this one, and what it asks you to do."),
      ok("Check what it asks for, then play for the hat", "Yes. You opened the game yourself, and all it asks for is 3 matches. This one is real, so have fun."),
      hmm("Ask a grown-up to look at it before you play", "Asking is never wrong. Show them where you found it and what it asks for. What do those two things tell you?"),
    ] },
    { kind: "choice", title: "When a friend sends it", lead: "You’re on your own at home. A friend you trust sends you this. You want it to be true. What do you do?", cards: [{ from: "Your friend (made up)", text: "free skins event!! sign in on this page, it worked for me, i got 3 😍" }], options: [
      ok("Leave the link, and look for the event in the game", "Yes. If it’s real, you’ll find it there. If it isn’t, tell your friend face to face. Someone else may be using their account."),
      no("Open the link and sign in, since your friend got 3 skins", "It’s easy to trust a friend. But someone else could be using their account. Where could you look for the event?"),
      hmm("Message your friend to ask if it’s really them", "Good idea to check. But if someone has their account, that person could reply. Ask face to face. What else could you check now?"),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up why the blue hat was fine and the friend’s link was not. Then finish: “If I see a free offer for my game, then I ...”", example: ["Example: “If I see a free offer for my game, then I open the game myself and look for it there. I don’t sign in from the link.”"] },
    end("add a second lock to your main game account.", ["Recall: without scrolling up, say where you look to see if a game offer is real.", "Come back in a week and check one offer you’ve seen since. Nothing is stored."]),
  ],
  mission: { title: "Lock the game account", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "On that day, open the game account’s security settings together.",
    "Turn on two-step sign-in. That means a code or an app as well as the password.",
    "Check the email on the account is one that a grown-up can get into.",
    "Agree one if-then: “If an offer asks me to sign in, then I close it and look in the game.”",
  ], link: { href: "/guides/roblox-chat-and-spending", label: "Open the Roblox guide" } },
  talk: ["What free things have you got in a game that were real?", "Who would you tell first if you lost your account?", "Grown-up: if they pick a wrong option, say “That one looks real. Where could we check?” If they’ve signed in to a site like this before, say “Thanks for telling me. Let’s change the password together.” Change it anywhere else they used it too, and sign out other devices. Stop if it starts to feel like a telling-off."],
}, {
  id: "who-sees-where", title: "Who sees where you are", pillar: "setup", minutes: 9,
  summary: "After this, you can ask three things before you share where you are: who sees it, for how long, and how to turn it off.",
  practice: [
    { kind: "choice", title: "An app asks", lead: "You’ve just got a new drawing app. You want to start. A box pops up: “Share your location with friends?” What do you do?", options: [
      no("Tap yes, because friends are only people you know", "That sounds right. But in some apps, a “friend” is anyone you’ve added. How could you find out who’s on the list?"),
      ok("Tap not now, then find out who would see it", "Yes. You can still draw. You can turn it on later if you want to."),
      hmm("Ask a grown-up which button you should tap", "Asking is never wrong. You could help them choose. What would you both want to know first?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You waited until you knew more. Sharing where you are can be useful, and it’s your choice too.",
      "The rule is to ask three things. Who sees it? For how long? How do I turn it off?",
      "If you can’t find all three answers, leave it off for now.",
    ] },
    { kind: "choice", title: "Nan and the bus", lead: "Your nan is meeting you off the bus. It’s a new route for you. She asks to see where you are on her phone until you get there. What do you do?", options: [
      ok("Share it with Nan, then turn it off when you meet", "Yes. One person, one trip, and you know how to stop. That’s a good time to share."),
      no("Share with everyone on your list, so that Nan is sure to see it", "You want Nan to find you, and that makes sense. But who else is on that list? Look for a way to pick one person."),
      hmm("Say no thanks, and text her when you get off the bus", "You’re allowed to say no, and a text may be enough. If the bus is late or you get lost, what would help Nan more?"),
    ] },
    { kind: "choice", title: "A friend asks", lead: "A friend from school texts: “Turn your location on so we can meet up! Just leave it on.” You like them a lot. What do you do?", options: [
      no("Turn it on and leave it on, because you know them well", "You do know them. First check it’s really them, by calling or asking in person. Then ask the next question. For how long do they need it?"),
      hmm("Say you’ll have to ask your grown-up about it first", "Asking is never wrong. It helps to have a plan to show them. How long would you want to share for?"),
      ok("Say you can share for the meet-up, if your grown-up agrees", "Yes. You said yes to the fun part, and you set an end. A good friend will be fine with that."),
    ] },
    { kind: "choice", title: "The map game", lead: "You’re at the park with your cousin. There’s no grown-up to ask. You both want to try a new map game. What do you do?", cards: [{ from: "Map game (made up)", text: "All players can see where you are while the game is open. To stop, close the game." }], options: [
      no("Play, because it tells you how to turn it off", "Good spot. That’s one of the three. Now read the first line again. Who can see you?"),
      hmm("Leave the game for today, and show a grown-up later", "That’s a fine choice, and there’s no rush. If you want to look now, which of the three answers would you change?"),
      no("Play, but just for ten minutes", "A short time does help. But who can see you in those ten minutes? Read the first line again."),
      ok("Play only if you can pick who sees you", "Yes. You had two answers you liked and one you didn’t. “All players” means people you don’t know. If you can’t change that, find a different game."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up the three things to ask, and use the map game to show how. Then finish: “If an app or a friend asks where I am, then I ...”", example: ["Example: “If an app or a friend asks where I am, then I ask who sees it, for how long, and how I turn it off.”"] },
    end("check which apps can see where you are.", ["Recall: without scrolling up, say the three things to ask.", "Come back in a week and check one more app. Nothing is stored."]),
  ],
  mission: { title: "Location check", steps: [
    "Pick a grown-up to do this with, and pick a day this week.",
    "On that day, open your phone’s location or privacy settings. Look at which apps can see where you are.",
    "Turn it off for one app that doesn’t need it.",
    "If you share with family, say who sees it, for how long, and how to turn it off. The grown-up says the same about their phone.",
    "Agree one if-then: “If an app asks for my location, then I tap not now until I know who can see it.”",
  ], link: { href: "/guides/snapchat-family-center", label: "Open the Snapchat guide (for ages 13 and over)" } },
  talk: ["When does it help to share where you are?", "When would you want it off, and how would you tell us?", "Grown-up: if they pick a wrong option, say “You found one answer. What are the other two?” If you follow their location, tell them so and say why. Stop if it turns into a row about being checked on."],
}, {
  id: "streaks-and-pings", title: "Streaks and pings", pillar: "grow", minutes: 9,
  summary: "After this, you can tell a ping that needs you from one that just wants you back, and choose what gets through.",
  practice: [
    { kind: "choice", title: "The streak", lead: "It’s bedtime. You and your friend have sent each other a photo each day for 87 days. You forgot today. What do you do?", cards: [{ from: "App (made up)", text: "🔥 Your 87-day streak ends in 1 hour!" }], options: [
      ok("Go to bed, and chat to your friend tomorrow", "Yes. The number may go, but your friend won’t. You can tell them why."),
      hmm("Send a quick photo of the wall to keep it going", "Lots of people do that. Did you want to say hello, or did the clock make you do it? What would you lose if it stopped?"),
      no("Stay up for a long chat, so that the streak is worth it", "It’s nice to want a real chat. But it’s late, and the app picked the time. When would be a better time for you both?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You chose what to do. The app’s clock didn’t choose for you.",
      "Some apps use clocks, red dots and pings to bring you back. That doesn’t make them bad. It helps to notice.",
      "The rule: ask who needs me. Is it a person who needs an answer, or an app that wants me back?",
    ] },
    { kind: "choice", title: "Homework time", lead: "You have one page of maths to do. Your phone buzzes every few minutes. It’s the class chat and two games. What do you do?", options: [
      no("Reply to them all now, so that they stop", "It feels like a way to clear them. But replies often bring more replies. What could you change on your phone?"),
      hmm("Turn the sound off, and leave it face up next to you", "Quiet is a good start. The screen still lights up. What would help you not to look?"),
      ok("Turn on a focus mode until the maths is done", "Yes. The pings wait for you, and you get done sooner. Then you can look at them all in one go."),
      no("Look at each one, but only for a second", "One second is hard to stick to. Each look pulls you off the maths. How could you look at them all later?"),
    ] },
    { kind: "choice", title: "When it’s a real message", lead: "Focus mode was on. You missed a text from home: “Running late. Please walk back with Sam.” What do you change?", options: [
      no("Turn focus mode off, and never use it again", "It let you down today, so that makes sense. But then all the pings come back. Could you let just some of them in?"),
      ok("Let family through, and keep the rest quiet", "Yes. Look for “allow people” or something like it in the focus settings. A grown-up can help you find it."),
      hmm("Look at your phone every ten minutes, just in case", "You’d see the next text. You’d also have to keep stopping. How could the phone tell you only when it’s family?"),
    ] },
    { kind: "choice", title: "Two pings at once", lead: "It’s Saturday, 1.40pm. You’re making cakes with your cousin. Two pings land. What do you do?", cards: [
      { from: "Game (made up)", text: "⏰ Only 2 hours left! Your team needs you!" },
      { from: "Zed, your friend (made up)", text: "football at 3? need to know by 2 so i can book" },
    ], options: [
      no("Open the game, because its clock is running out", "A clock makes things feel big. Who set that clock? Now look at who is waiting for an answer."),
      hmm("Leave them both until the cakes are done", "It’s good to stay with your cousin. But one of these can’t wait that long. Which one is from a person who needs to know?"),
      no("Look at both, then see what else is new", "It’s easy for one look to turn into ten. Pick the one ping that needs you. Which is it?"),
      ok("Tell Zed yes or no, then turn off the game’s pings", "Yes. Zed needs an answer by 2. The game just wants you back, and it can wait."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up how you can tell a ping that needs you from one that doesn’t. Then finish: “If my phone buzzes while I’m busy, then I ...”", example: ["Example: “If my phone buzzes while I’m busy, then I ask if a person needs me. If not, I leave it until I’m done.”"] },
    end("set up a focus mode for homework or sleep.", ["Recall: without scrolling up, say the one thing to ask when your phone buzzes.", "Come back in a week and say how focus mode went. Nothing is stored."]),
  ],
  mission: { title: "Set up focus times", steps: [
    "Pick a grown-up to do this with, and pick a day this week. You can both do it on your own phones.",
    "On that day, open the notification settings. Turn off pings for one app that buzzes a lot.",
    "Set a focus mode for homework or bedtime. Choose which people can still get through.",
    "Agree where your phones will charge at night.",
    "Agree one if-then: “If I start my homework, then I turn on focus mode, and family can still get through.”",
  ], link: { href: "/guides/screen-time-agreement", label: "Open the screen time agreement guide" } },
  talk: ["Which app is hardest to put down, for each of us?", "Which pings do you like to get?", "Grown-up: if they pick a wrong option, say “I do that one too. Who needs an answer here?” Share one ping you find hard to leave. Stop if it turns into a talk about how much time they spend."],
}, {
  id: "the-dare-everyone-is-doing", title: "The dare everyone is doing", pillar: "grow", minutes: 10,
  summary: "After this, you can ask two questions before you join in with a dare. You can also say no and still be friends.",
  practice: [
    { kind: "choice", title: "Already filming", lead: "It’s break time. Your friend Kai wants you to try a dare. It looks like one that could hurt someone. Six people are watching. What do you do?", cards: [{ from: "Kai, holding up a phone (made up)", text: "Everyone’s doing it! I’m filming. You’re next. Go!" }], options: [
      no("Do it fast, before anyone thinks you’re scared", "It’s hard with six people looking. But fast leaves no time to think. What could you say to slow it down?"),
      ok("Say “Hang on, stop filming a sec” and step back", "Yes. You didn’t have to say yes or no yet. You got some time to think."),
      hmm("Say “Maybe later” and go and find someone else to talk to", "That gets you out, and it’s a good move. Kai may ask again. What could you say so that Kai knows where you stand?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "You stopped the rush. Now you have time for two questions.",
      "One: could someone get hurt or upset? If it’s yes or maybe, don’t do it.",
      "Two: would I do it if nobody was filming? If it’s no, you can say no.",
      "Lots of challenges are just fun. The two questions help you find those too.",
    ] },
    { kind: "choice", title: "The odd sock dance", lead: "Your class has a new challenge. You put on odd socks and do a silly dance for ten seconds. Kai will film feet only. You think it looks funny. What do you do?", options: [
      ok("Join in, as it won’t hurt anyone and you’d do it anyway", "Yes. You asked both questions and got two good answers. Go and find your worst socks."),
      no("Say no, because challenges from the internet always end badly", "It’s good to stop and think. But this one is socks and a dance. Try the two questions on it. What do you get?"),
      hmm("Ask a grown-up if it’s OK before you say yes", "Asking is never wrong. It’s a good idea before a video goes online too. What would you tell them about the two questions?"),
    ] },
    { kind: "choice", title: "The toy trick", lead: "Kai has a new one. You hide your little brother’s best toy and film his face when he can’t find it. Kai says: “No one gets hurt. You give it back!” What do you do?", options: [
      no("Do it, as he gets the toy back in the end", "It’s true that he gets it back. Now read the first question again, right to the end. How will he feel on film?"),
      hmm("Ask your brother if he minds being in a video", "It’s kind to ask him. He may say yes just to please you. How would he feel when the toy is gone?"),
      ok("Skip it, and do the sock dance with him", "Yes. No one gets hurt in the trick, but he could get upset. You found one that you can both laugh at."),
    ] },
    { kind: "choice", title: "Kai is about to do it", lead: "You’re walking home. No grown-up is near. Kai is about to try a new dare, one that could hurt someone. Kai says: “Do it with me. Don’t be boring!” You ask yourself the two questions. What do you do?", options: [
      no("Film it, so that Kai isn’t doing it all alone", "You want to be there for Kai. But a camera can push people to go on. What could you say to help Kai stop?"),
      hmm("Say “No thanks” and carry on walking home", "You said no, and that’s a big thing. Kai may still do it. What could you say to give Kai a way out too?"),
      no("Do it too, so that you can look out for each other", "You’re a loyal friend. But then two of you could get hurt. Use the first question. What could you do in its place?"),
      ok("Say “I’m out. Don’t do it, Kai. Come and get chips”", "Yes. You said no, and you gave Kai an easy way to stop. If Kai won’t stop, move back, don’t film, and get a grown-up. If anyone is badly hurt or in danger now, call 999 first, then get a grown-up."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up the two questions. Then say no to a dare in your own voice. Make it short. A joke is fine. Then finish: “If someone dares me and I’m not sure, then I ...”", example: ["Example: “If someone dares me and I’m not sure, then I say ‘hang on’ and ask my two questions.”", "Example of a no: “Not for me. I’ll do the sock one, though.”"] },
    end("do one fun challenge that gets two good answers.", ["Recall: without scrolling up, say the two questions.", "Come back in a week and try the two questions on a new challenge. Nothing is stored."]),
  ],
  mission: { title: "Make up a good one", steps: [
    "Pick someone to do this with, such as a friend, a cousin or a grown-up. Pick a day this week.",
    "Make up a silly challenge that you can do in ten seconds. Ask the two questions about it.",
    "Do it together. You don’t have to film it.",
    "Swap your best way to say no to a dare. Pick one that sounds like you.",
    "Agree one if-then: “If a friend is about to do a dare that could hurt someone, then I say stop, I don’t film, and I get a grown-up.”",
  ] },
  talk: ["What’s the most fun challenge you’ve seen?", "What makes it hard to say no when people are watching?", "Grown-up: if they pick a wrong option, say “That’s hard with people watching. Which question would help?” Don’t name or look up a risky dare to make the point. If they say they’ve done one, say “I’m glad you told me. Are you OK?” Then stop the practice and listen."],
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
      ok("“Let’s find a song we’re allowed to use, and credit that”", "Yes. Zara was right to want to add a name. A name is credit. It doesn’t mean the band said yes."),
      hmm("“Put the name of the song in too, not just the band”", "That’s good credit. It tells people just what they’re hearing. Now ask the other question. Who said you could use it?"),
      no("“Just use ten seconds. A short bit of a song is always OK”", "Lots of people think so. But short doesn’t always mean yes. Where could you find a song that says you may use it?"),
    ] },
    { kind: "choice", title: "Your dragon", lead: "Your friend Leo has made a poster for the school hall. The dragon on it is yours. He copied your drawing line by line. He says: “I just loved it!” What do you do?", options: [
      no("Copy one of Leo’s drawings, so that you’re even", "It’s not nice to be copied, so that’s a real feeling. But then you both feel bad. What do you want Leo to do?"),
      ok("Say “That’s my dragon. Please add my name or change it”", "Yes. You were clear and kind. You can ask for your name on it, or say you’d rather he didn’t use it."),
      hmm("Ask your teacher to have a word with Leo about it", "Asking a grown-up is never wrong. Leo may not know that you mind. What could you say to him first?"),
    ] },
    { kind: "choice", title: "Moon Drums", lead: "Now you need a drum beat for a science video. It will go on the class page. Your grown-up is out. You find this on Jo P’s own music page. What do you do?", cards: [{ from: "Jo P’s page (made up)", text: "Moon Drums. I made this! Free to use in school videos. Please say it’s by Jo P." }], options: [
      no("Leave it, because it’s wrong to use other people’s music", "It’s good that you care. But some people want to share. Read Jo’s page again. What does it say you can do?"),
      hmm("Write to Jo P, and wait for a yes before you use it", "That’s polite. But don’t message someone you don’t know without a grown-up. Look at the page once more. Has Jo said yes by now?"),
      no("Use it with no name, because the page says it’s free", "You’re right that you can use it. Jo asks for one thing back. Read the last line. What is it?"),
      ok("Use it, and put “Moon Drums by Jo P” in the video", "Yes. You know who made it, you know you may use it, and you said whose it is. That’s all three."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Tell your grown-up how credit and permission are not the same. Use Zara’s song to show it. Then finish: “If I want to use something I didn’t make, then I ...”", example: ["Example: “If I want to use something I didn’t make, then I ask who made it, check if I may use it, and say whose it is.”"] },
    end("add a proper credit to one piece of your work.", ["Recall: without scrolling up, say the three things to do before you use someone’s work.", "Come back in a week and check one picture in your next school project. Nothing is stored."]),
  ],
  mission: { title: "Give one good credit", steps: [
    "Pick someone to do this with, such as a grown-up or a friend in your class. Pick a day this week.",
    "On that day, find one picture or song you’ve used, or want to use. Look for who made it.",
    "Look for words that say if you may use it. If you can’t find any, pick a different one or ask your teacher.",
    "Write the credit: what it’s called, who made it and where you found it.",
    "Agree one if-then: “If I can’t find out who made it or if I may use it, then I ask my teacher or pick a different one.”",
  ] },
  talk: ["How would you feel if someone used your drawing and didn’t say it was yours?", "What have you made that you’d be happy for others to use?", "Grown-up: if they pick a wrong option, say “Lots of people think that. Who made it, and what did they say?” Don’t turn it into a law lesson. If you’re not sure about a rule, say “I don’t know. Let’s ask school.” Stop if they start to worry about old work."],
}];
