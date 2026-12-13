import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 8: The code on your phone. Script: docs/content/course/session-08-the-code-on-your-phone.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    title: "The pottery booking",
    lead: "Your grown-up is about to text back. What do you say?",
    message: { from: "Clay Shed bookings", text: "To keep your place at the wheel, reply with the sign-in code we just sent." },
    options: [
      no("“Text them the code.”", "A sign-in code could let someone into the account."),
      hmm("“Text back to ask which class.”", "That keeps the conversation going with whoever sent the text."),
      ok("“Wait, don’t reply.”", "The code stays private. Your grown-up can deal with the booking."),
    ],
  },
  {
    kind: "contacts",
    title: "Which number will you choose?",
    lead: "Where should your grown-up ask about the pottery class?",
    contacts: [
      ok("Clay Shed desk (already saved)", "The desk says, “Your place is booked. We didn’t ask for a code.” Your grown-up leaves the text alone and keeps the code private."),
      no("Clay Shed bookings (number on the text)", "That reaches the sender. Is there another way to reach the desk?"),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    title: "A week later",
    lead: "Your grown-up has a finger over the link. What do you say?",
    message: { from: "Crown hire notice", text: "Your crown is overdue. Pay the extra hire fee here today." },
    options: [
      ok("“Hang on, leave it alone.”", "Your grown-up puts the phone down. What could they do about the crown?"),
      no("“Open it to see the bill.”", "That takes you to a page chosen by the sender."),
      hmm("“Reply and ask how much.”", "That would mean trusting the sender to tell you what you owe."),
    ],
  },
  {
    kind: "contacts",
    title: "How will you ask about the crown?",
    lead: "Choose who your grown-up rings about the hire fee.",
    contacts: [
      no("Hire fees (number in the notice)", "That number came with the request for money. Where else could you ask?"),
      ok("Wardrobe hire shop (already saved)", "The shop checks the returns book. “We got the crown back on Monday. There’s nothing to pay.” Your grown-up leaves the link alone."),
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
        title: "Read what it wants",
        body: [
          "Some messages pretend to be from a company or someone we know. They can have the right logo and colours, and look very real.",
          "So we don't go by how it looks. We read what it wants us to do.",
        ],
      },
      {
        kind: "choice",
        title: "A message on a grown-up's phone",
        lead: "It shows a parcel company's logo and colours. Ignore those, and read out loud what it wants you to do.",
        message: { from: "Parcel company? (with logo)", text: "Your parcel is waiting. Pay £1.49 within 12 hours with this link." },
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
      ...WEEK_LATER,
      {
        kind: "end",
        title: "If a message wants money or a code",
        body: [
          "I don't tap, and codes stay private. I tell a grown-up, and we check in the real app.",
          "Tonight, off-screen: a grown-up shows you where the real delivery and bank apps are on their phone.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      ...OPENING,
      {
        kind: "read",
        title: "Read the ask, not the polish",
        body: [
          "Four messages, some with perfect logos. Ignore the look. Read the ask and the deadline, then decide what you'd do.",
        ],
      },
      {
        kind: "choice",
        title: "Message A",
        message: { from: "Courier?", text: "Your parcel is held. Pay a £1.49 redelivery fee within 12 hours using the link below." },
        options: [
          no("Pay through the link", "The ask is pay, within 12 hours, through its own link."),
          ok("Leave it; check in the courier's own app", "Yes. The ask is money, fast, through a route the message gave you."),
        ],
      },
      {
        kind: "choice",
        title: "Message B",
        message: { from: "New number", text: "Hi Sam, it's Mum. New number, my phone broke. Don't call, I'm in a meeting. A code is about to arrive on your phone. Send it straight over." },
        options: [
          no("Send the code", "A code is a key to an account."),
          hmm("Reply to the new number to ask", "That's the same channel. Use one you already have."),
          ok("Don't send it; call Mum on her saved number", "Yes. The ask is a code, with \"don't call\". A code stays private, whoever asks."),
        ],
      },
      {
        kind: "choice",
        title: "Message C",
        message: { from: "Security alert?", text: "Unusual sign-in detected. Verify your password within 24 hours." },
        options: [
          no("Verify through the message", "The ask is your password, within 24 hours."),
          ok("Leave it; open the real app or site yourself", "Yes. If something's wrong, the real app will show it."),
        ],
      },
      {
        kind: "choice",
        title: "Message D",
        message: { from: "Club", text: "trainig cancelled tonight, hall flooded. nothing to do, updates on the club site as normal." },
        options: [
          ok("Fine: nothing to do", "Yes. D has a typo and it's the honest one. Spelling isn't the test any more, and it asks for nothing."),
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
      ...WEEK_LATER,
      {
        kind: "end",
        title: "A code by text is a key",
        body: [
          "Sign-in codes stay private, whoever asks, even someone you know. Check through the app, site or number you already have.",
          "Tonight, off-screen: an adult shows you where the real delivery and bank apps are on their phone.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then shows the adult. About 20 to 25 minutes.",
    steps: [
      ...OPENING,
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
      ...WEEK_LATER,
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
