import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 8: The code on your phone. Script: docs/content/course/session-08-the-code-on-your-phone.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.code,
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
    ...help.contact,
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
    ...help.payment,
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
    ...help.contact,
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
        ...help.app,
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
        ...help.ordinary,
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
      {
        kind: "choice",
        ...help.code,
        title: "The team stream",
        lead: "You’re due to commentate on a school match. A sign-in code arrives while you’re eating lunch. What do you do?",
        message: { from: "Broadcast crew message", text: "We’re testing the microphones. Send over the code on your phone so we can add you to the stream." },
        options: [
          no("Send the code to the crew", "Someone could use it to sign in as you."),
          hmm("Ask for a picture of the microphones first", "A picture of the kit won’t tell you who wants access."),
          ok("Keep the code to myself and check the setup", "You can sort out your place on the stream without sharing a code."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who runs the broadcast?",
        lead: "Which number do you use to ask about the test?",
        contacts: [
          ok("School media club (already saved)", "The club lead says, “We test the mics in the hall. You’re already on the list. We didn’t ask for a code.” Tell the lead about the message."),
          no("Setup number in the message", "The sender chose that number too."),
        ],
      },
      {
        kind: "read",
        title: "Read the ask, not the polish",
        body: [
          "Four messages, some with perfect logos. Ignore the look. Read the ask and the deadline, then decide what you'd do.",
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Message A",
        message: { from: "Courier?", text: "Your parcel is held. Pay a £1.49 redelivery fee within 12 hours using the link below." },
        options: [
          no("Pay through the link", "The ask is pay, within 12 hours, through its own link."),
          ok("Leave it; check in the courier's own app", "Yes. The ask is money, fast, through a route the message gave you."),
        ],
      },
      {
        kind: "choice",
        ...help.code,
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
        ...help.app,
        title: "Message C",
        message: { from: "Security alert?", text: "Unusual sign-in detected. Verify your password within 24 hours." },
        options: [
          no("Verify through the message", "The ask is your password, within 24 hours."),
          ok("Leave it; open the real app or site yourself", "Yes. If something's wrong, the real app will show it."),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Message D",
        message: { from: "Club", text: "trainig cancelled tonight, hall flooded. nothing to do, updates on the club site as normal." },
        options: [
          ok("Fine: nothing to do", "Yes. D has a typo and it's the honest one. Spelling isn't the test any more, and it asks for nothing."),
          hmm("It's a scam: look at the typo", "Spelling isn't the test any more. What does it ask? Nothing."),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Fresh case",
        message: { from: "Game", text: "Your account will be banned in 1 hour. Log in here to appeal." },
        options: [
          no("Log in through the link", "The link came from inside the message: same channel, in disguise."),
          ok("Check in the game itself", "Yes. The ask is log in, the deadline is 1 hour, and the link came from inside the message."),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "A week later",
        lead: "You’ve been collecting points in the library reading challenge. You’re one book away from the next level. What now?",
        message: { from: "Reading trail alert", text: "Your points expire at five. Use this link to sign in and move them to your new card." },
        options: [
          ok("Leave the link alone and check my points elsewhere", "You can find out what happens to your points without opening that link."),
          no("Sign in through the alert", "You could give your login to whoever made the page."),
          hmm("Reply asking how many points I have", "A convincing answer still wouldn’t tell you where the link goes."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "What happens to the points?",
        lead: "Where do you ask about the change of card?",
        contacts: [
          no("Card transfer line in the alert", "That number comes from the same alert as the link."),
          ok("Reading challenge desk (already saved)", "The desk checks your record. “Your card is current and your points carry on until July. There’s no transfer today.” Leave the link unopened."),
        ],
      },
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
      {
        kind: "choice",
        ...help.code,
        title: "A sale on your account",
        lead: "You’ve sold a keyboard for £140. A text arrives as you’re packing it, followed by a sign-in code. What do you do?",
        message: { from: "Marketplace payout desk", text: "Your buyer has paid. Read us the code to release your first payout and clear the item for dispatch." },
        options: [
          hmm("Ask the buyer for a payment screenshot", "A picture from the buyer won’t confirm a credit to your account."),
          ok("Keep the code private and hold the parcel", "You still have the keyboard. Check the sale independently before sending it."),
          no("Give the desk the code", "It could let someone sign in to your account."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Has the payment arrived?",
        lead: "Which number do you use to check the order?",
        contacts: [
          no("Payout number supplied in the text", "That takes you back to the people asking for the code."),
          ok("Marketplace support (already saved)", "Support checks your order. “Payment is still pending. We didn’t send that text.” Keep the keyboard until your own seller account confirms payment."),
        ],
      },
      {
        kind: "choice",
        ...help.account,
        title: "Message 1",
        message: { from: "Unknown", text: "Earn £300 a week. Receive payments into your account and send them on; keep a cut." },
        options: [
          no("Reply to find out more", "The ask is the use of your bank account."),
          ok("Don't reply; if you already said yes, tell an adult or your bank now", "Yes. This is money muling: moving money for someone else through your account."),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Message 2",
        message: { from: "Game", text: "Your account will be banned in 1 hour. Log in here to appeal." },
        options: [no("Log in through the link", "That's their link."), ok("Leave it; check inside the game or app itself", "Yes.")],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Message 3",
        message: { from: "Courier?", text: "Your parcel is held. Pay a £1.49 redelivery fee within 12 hours." },
        options: [no("Pay", "Pay is the ask, through their route."), ok("Leave it; check the courier's own app with the shop's tracking number", "Yes.")],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Message 4",
        message: { from: "Your bank's own app", text: "A notification about a card payment you did make." },
        options: [
          ok("Genuine", "Yes. It asks nothing, and it's already in the real app."),
          hmm("Leave it: it could be a scam", "It's inside your bank's own app, about a payment you made. This one is real."),
        ],
      },
      {
        kind: "contacts",
        ...help.bank,
        title: "If money has already moved",
        lead: "Who do you call first?",
        contacts: [
          { label: "The number in the message", outcome: "retry", feedback: "That's their number. Use one you already have." },
          { label: "Your bank, on the number on your card", outcome: "next", feedback: "Yes. Or 159, where your bank takes part." },
          { label: "Wait and see", outcome: "stay", feedback: "Quick action helps. Who can act on your account?" },
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "A week later",
        lead: "Your first wages from a new café job are due tomorrow. You get a message that knows your start date. What’s your move?",
        message: { from: "Café payroll update", text: "Your bank details didn’t transfer to the new system. Enter them again on this link by noon for tomorrow’s pay run." },
        options: [
          no("Use the link before noon", "You’d be giving bank details to a page chosen by the sender."),
          hmm("Reply with the date of my first shift as a test", "The sender already knows that date. A reply stays in the same conversation."),
          ok("Leave the form closed and contact work separately", "You can ask about tomorrow’s pay without entering any details."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "What’s happening with payroll?",
        lead: "Which contact do you choose?",
        contacts: [
          ok("Café payroll office (already saved)", "Payroll confirms your details are on file and tomorrow’s pay is scheduled. They haven’t changed systems. Report the message to your manager."),
          no("New payroll line at the foot of the message", "That number came with the form you’re checking."),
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
