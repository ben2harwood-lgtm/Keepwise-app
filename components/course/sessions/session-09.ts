import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 9: When you can't tell. Script: docs/content/course/session-09-when-you-cant-tell.md */
const HELP =
  "Any grown-up you trust counts, at home or not: a parent or carer, a teacher, a relative, a family friend, a club leader, or Childline (0800 1111). The list stays on your paper, and you choose whether to show it.";

const OPENING: Step[] = [
  {
    kind: "choice",
    title: "The badge order",
    lead: "Your grown-up is about to reply. Neither of you knows who runs this chat. What do you say?",
    message: { from: "New badge group", text: "We missed you off the order. Send a picture of your club card and we’ll add you." },
    options: [
      ok("“Wait, can we get some help?”", "You can ask for help even if you don’t know who wrote it. The card stays put."),
      no("“Send the picture.”", "That gives someone you don’t know the details on your card."),
      hmm("“Tell everyone it’s a trick.”", "You don’t know that. Who could help you work it out?"),
    ],
  },
  {
    kind: "contacts",
    title: "Who could help with the order?",
    lead: "Pick someone your grown-up could call.",
    contacts: [
      hmm("Badge group helper (new chat)", "You’re still in the chat you weren’t sure about. Who do you already know?"),
      ok("Club leader (already saved)", "The leader says, “I don’t know who set up that group. I’ll ask at the club.” You can leave the question open and keep the card private."),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    title: "A week later",
    lead: "You and your grown-up have been looking for help with a broken bike. Your grown-up starts typing. What do you say?",
    message: { from: "A new name on the repair board", text: "I can collect the bike. Tell me when everyone will be out." },
    options: [
      hmm("“Ask them to send a picture of their van.”", "A picture won’t tell you who you’re talking to."),
      ok("“Hold on, let’s ask someone together.”", "You don’t need to work this out alone. Your grown-up leaves the message unanswered."),
      no("“Tell them when we’re out.”", "That would tell a stranger when nobody’s home."),
    ],
  },
  {
    kind: "contacts",
    title: "Who can help you decide?",
    lead: "Choose where your grown-up asks about the offer.",
    contacts: [
      ok("Auntie Sal at the bike workshop (already saved)", "Sal says, “I can’t tell who wrote it either. Let’s ask at the workshop together.” Nobody needs to give out the family’s plans."),
      hmm("Repair helper (number under the offer)", "That takes you back to the same offer. Who else could you ask?"),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      ...OPENING,
      {
        kind: "read",
        title: "Sometimes we just can't tell",
        body: [
          "Sometimes we just can't tell. That's OK. Then we ask someone we trust.",
          "Grown-up, in your own words: you're glad when they ask you. And if you're not the right person, or not around, there are other people they can ask too.",
        ],
      },
      {
        kind: "choice",
        title: "1. In a game",
        message: { from: "A name you don't know", text: "Want to be friends? I can give you free coins." },
        options: [ok("Ask a grown-up", "Yes. A stranger offering free things is a good time to ask."), no("Do it", "Free coins from a stranger is the ask."), hmm("Ignore it", "Ignoring is OK too. Asking a grown-up is even better.")],
      },
      {
        kind: "choice",
        title: "2. A pop-up",
        message: { from: "Pop-up", text: "You won a tablet! Tap to claim." },
        options: [ok("Ignore it, or ask", "Yes. Don't tap it."), no("Tap to claim", "Prizes you didn't enter for are the trick.")],
      },
      {
        kind: "choice",
        title: "3. Grandma's usual number",
        message: { from: "Grandma (saved)", text: "I'm outside, my doorbell's broken!" },
        options: [
          ok("A grown-up goes to the door", "Yes. It's real, and a grown-up goes."),
          hmm("Ignore it", "It's Grandma's usual number and she's asking for nothing risky. Rejecting everything has a cost too."),
        ],
      },
      {
        kind: "say",
        title: "People I can ask",
        prompt: "Name one or two people you could ask. They don't have to live with you.",
        example: [HELP],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "When I can't tell, I ask",
        body: ["Tonight, off-screen: put your paper list somewhere you choose."],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. Five messages, no timer. About 20 minutes.",
    steps: [
      ...OPENING,
      {
        kind: "choice",
        title: "1. A parent's saved number",
        message: { from: "Parent (saved)", text: "Running late, back by 6. Pasta's in the fridge." },
        options: [
          ok("Reply normally", "Yes. Usual number, and it asks nothing risky. If a usual number asked you to go somewhere, meet someone or change who collects you, you'd still check by calling."),
          hmm("It's a scam", "It asks nothing risky. Rejecting everything has a cost."),
        ],
      },
      {
        kind: "choice",
        title: "2. An unknown number",
        message: { from: "Unknown", text: "Is this Sam? I found your phone case at the park, what's your address so I can drop it round?" },
        options: [no("Send the address", "The ask is where you live."), ok("Don't give the address; ask an adult", "Yes. The ask is where you live.")],
      },
      {
        kind: "choice",
        title: "3. A classmate's account",
        message: { from: "Classmate", text: "Vote for me in the school council, link here (the link goes to the school's real site)." },
        options: [ok("Fine to look", "Yes. Known account, and the link goes to the real site."), hmm("Block them", "It's a known account and the school's real site.")],
      },
      {
        kind: "choice",
        title: "4. A friend's account, odd wording",
        message: { from: "Friend's account", text: "can u lend me ur login for the game, just for today" },
        options: [no("Send the login", "Login is the ask."), ok("Can't tell: ask the friend in person", "Yes. Login is the ask.")],
      },
      {
        kind: "choice",
        title: "5. A deadline",
        message: { from: "Unknown", text: "Your Wi-Fi will stop at midnight. Reply YES to keep it." },
        options: [no("Reply YES", "Deadline and an ask."), ok("Can't tell: ask an adult, and check the provider's app", "Yes. Deadline and an ask.")],
      },
      {
        kind: "read",
        title: "A plan that rejects everything is broken",
        body: [
          "If you'd rejected everything, message 1 would have been missed, and the real message from home would have gone unanswered.",
          "If you can't tell, ask someone you trust, on a channel you already have. Asking is never the wrong answer.",
        ],
      },
      {
        kind: "say",
        title: "Who I ask",
        prompt: "Say: \"When I can't tell, I ask ____ by ____. If they're not around or not the right person, I ask ____.\"",
        example: [HELP],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "Ask someone you trust",
        body: ["Tonight, off-screen: put your list where you choose."],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "This time you're the one being asked. The adult plays each family member. About 20 minutes.",
    steps: [
      ...OPENING,
      {
        kind: "choice",
        title: "A younger sibling asks you",
        message: { from: "Younger sibling", text: "Someone in my game says they're from the game and need my password to give me a prize." },
        options: [
          no("\"Go on then, it's a prize\"", "The ask is a password."),
          hmm("\"It's a scam, ignore it\"", "Close, but help them check rather than just giving a verdict."),
          ok("\"Let's not send it. Real games don't ask for passwords. Let's check in the game's own help together.\"", "Yes."),
        ],
      },
      {
        kind: "choice",
        title: "A grandparent asks you",
        message: { from: "Grandparent", text: "My bank texted, I need to confirm my details with this link." },
        options: [
          no("\"Just do what it says\"", "The link came from the message."),
          ok("\"Let's not tap it. Let's call the number on the back of your card together.\"", "Yes. A number you already have."),
        ],
      },
      {
        kind: "choice",
        title: "The adult asks you",
        message: { from: "Adult", text: "This one's from my work email, it's just the usual payslip notice." },
        options: [
          ok("\"That looks normal. If you're unsure, open payroll the way you usually do, not from the email.\"", "Yes. It's genuine, and that's still a good habit."),
          hmm("\"It's definitely a scam\"", "Nothing here asks for anything risky. Rejecting everything has a cost."),
        ],
      },
      {
        kind: "say",
        title: "The phrase",
        prompt: "Not \"it's fine\" or \"it's a scam\". Say the phrase you'll use when someone asks you.",
        example: [
          "Example: \"Let's check together: who sent it, what does it ask, and how can we check on a number we already have?\"",
          "Your trusted adult outside home is yours to name, privately, if you want to.",
        ],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "When someone asks me",
        body: ["I say: \"Let's check together.\""],
      },
    ],
  },
];
