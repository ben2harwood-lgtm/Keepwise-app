import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route } from "../types";

/** Session 8: The code on your phone. Script: docs/content/course/session-08-the-code-on-your-phone.md */
export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      {
        kind: "read",
        title: "Cover the logo",
        body: [
          "Some messages pretend to be from a company or someone we know. They can look very real now.",
          "So we cover up the logo and colours, and read what it wants us to do.",
        ],
      },
      {
        kind: "choice",
        title: "A message on a grown-up's phone",
        lead: "It has a parcel company logo. Cover the logo with your hand and read the ask out loud.",
        message: { from: "Parcel company?", text: "Your parcel is waiting. Pay £1.49 within 12 hours with this link." },
        options: [
          no("Tap the link", "It wants money, fast, through its own link."),
          hmm("Wait", "Waiting is good. Where could a grown-up check instead?"),
          ok("Check in the real delivery app", "Yes. It wants money, fast, through its own link. Grown-ups check in the real delivery app instead."),
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "Football club", text: "Football cancelled tonight, the hall is flooded. Updates on the club website as normal." },
        options: [ok("That's fine", "Yes. Urgent, but it asks for nothing."), hmm("It's a trick", "It's urgent, but what does it ask you to do? Nothing.")],
      },
      {
        kind: "end",
        title: "If a message wants money or a code",
        body: [
          "I don't tap. I tell a grown-up, and we check in the real app.",
          "Tonight, off-screen: a grown-up shows you where the real delivery and bank apps are on their phone.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "read",
        title: "Read the ask, not the polish",
        body: ["Four messages. For each, cover the logo and colours and read only the verbs and the deadline. What does it want you to do?"],
      },
      {
        kind: "choice",
        title: "Message A",
        message: { from: "Courier?", text: "Your parcel is held. Pay a £1.49 redelivery fee within 12 hours using the link below." },
        options: [ok("It wants me to pay", "Yes: pay, within 12 hours, through its own link."), hmm("It wants nothing", "Look for the verb: pay.")],
      },
      {
        kind: "choice",
        title: "Message B",
        message: { from: "New number", text: "Hi Sam, it's Mum. New number, my phone broke. Don't call, I'm in a meeting. A code is about to arrive on your phone. Send it straight over." },
        options: [ok("It wants a code", "Yes: hand over a code, and don't call."), hmm("It wants nothing", "Look again: \"send it straight over\".")],
      },
      {
        kind: "choice",
        title: "Message C",
        message: { from: "Security alert?", text: "Unusual sign-in detected. Verify your password within 24 hours." },
        options: [ok("It wants my password", "Yes: give a password, within 24 hours."), hmm("It wants nothing", "\"Verify your password\" is the ask.")],
      },
      {
        kind: "choice",
        title: "Message D",
        message: { from: "Club", text: "trainig cancelled tonight, hall flooded. nothing to do, updates on the club site as normal." },
        options: [
          ok("It wants nothing", "Yes. D has a typo and it's the honest one. Spelling isn't the test any more."),
          hmm("It's a scam: look at the typo", "Spelling isn't the test any more. What does it ask? Nothing."),
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "Game", text: "Your account will be banned in 1 hour. Log in here to appeal." },
        options: [
          no("Log in through the link", "The link came from inside the message: same channel, in disguise."),
          ok("Check in the game itself", "Yes. The ask is log in, the deadline is 1 hour, and the link came from inside the message."),
        ],
      },
      {
        kind: "end",
        title: "A code by text is a key",
        body: [
          "Never send a code because a message asked. If someone at home needs one, they can ask you face to face. Check through the app, site or number you already have.",
          "Tonight, off-screen: an adult shows you where the real delivery and bank apps are on their phone.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then shows the adult. About 20 to 25 minutes.",
    steps: [
      {
        kind: "choice",
        title: "Message 1",
        message: { from: "Unknown", text: "Earn £300 a week. Receive payments into your account and send them on; keep a cut." },
        options: [
          no("Reply to find out more", "The ask is the use of your bank account."),
          ok("Don't reply; if you already said yes, tell an adult or your bank now", "Yes. This is money muling: moving money for someone else through your account."),
        ],
      },
      {
        kind: "choice",
        title: "Message 2",
        message: { from: "Game", text: "Your account will be banned in 1 hour. Log in here to appeal." },
        options: [no("Log in through the link", "That's their link."), ok("Leave it; check inside the game or app itself", "Yes.")],
      },
      {
        kind: "choice",
        title: "Message 3",
        message: { from: "Courier?", text: "Your parcel is held. Pay a £1.49 redelivery fee within 12 hours." },
        options: [no("Pay", "Pay is the ask, through their route."), ok("Leave it; check the courier's own app with the shop's tracking number", "Yes.")],
      },
      {
        kind: "choice",
        title: "Message 4",
        message: { from: "Your bank's own app", text: "A notification about a card payment you did make." },
        options: [
          ok("Genuine", "Yes. It asks nothing, and it's already in the real app."),
          hmm("Leave it: it could be a scam", "It's inside your bank's own app, about a payment you made. This one is real."),
        ],
      },
      {
        kind: "contacts",
        title: "If money has already moved",
        lead: "Who do you call first?",
        contacts: [
          { label: "The number in the message", outcome: "retry", feedback: "That's their number. Use one you already have." },
          { label: "Your bank, on the number on your card", outcome: "next", feedback: "Yes. Or 159, where your bank takes part." },
          { label: "Wait and see", outcome: "stay", feedback: "Quick action helps. Who can act on your account?" },
        ],
      },
      {
        kind: "end",
        title: "Never act on a link or number the message gave you",
        body: [
          "Show the adult where the real delivery and bank apps are on their phone.",
          "Check through the app, website or number you already have.",
        ],
      },
    ],
  },
];
