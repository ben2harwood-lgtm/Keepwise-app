/** Academy, ages 11 to 12, with an adult. Copy rules: see tracks.ts. */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

/* ---------- Ages 11 to 12 ---------- */

export const AGES_11_12: Activity[] = [{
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
      no("Take a screenshot of J’s picture to show a grown-up", "Don’t save the picture. Tell a grown-up what happened instead."),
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
