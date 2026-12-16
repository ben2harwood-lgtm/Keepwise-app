/**
 * Session 1 of "AI, Fakes & What to Trust": the free sample (Team 8). Script of record:
 * docs/content/course/session-01-the-voice-and-the-ask.md. All cases are fictional. Nothing the family chooses
 * is stored or sent: the player keeps its state in memory only.
 */

import { courseHints, help } from "./hints";
import { hmm, no, ok, type Route, type Step } from "./types";

export type { Option, Outcome, Message, Route, Step } from "./types";

export const TELLS = [
  { name: "Trouble", note: "Someone says they're in trouble, or something bad will happen" },
  { name: "A deadline", note: "Quick, now, before it goes" },
  { name: "A secret", note: "Don't tell anyone, don't call" },
  { name: "An ask", note: "Money, a code, a password or a picture" },
] as const;

const RETRY = "That's what the message wanted. Let's rewind and try the check.";

const MAKE_CARD: Step = {
  kind: "end",
  title: "Make your callback card",
  body: [
    "Your rule: pause, and call back on a number you already have. You can check even if someone gets cross.",
    "Print a blank card and write the rule and two or three trusted numbers on it by hand. Or fill one in on screen with the free card maker: what you type there stays on that page and isn't saved or sent.",
    "Choose a family check word out loud, and don't write it on the card. Even if someone knows the word, we still call back on a number we already have.",
  ],
  links: [
    { label: "Print a blank card", href: "/course/the-voice-and-the-ask/paper#card" },
    { label: "Fill one in on screen", href: "/code-word" },
  ],
};

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.voucher,
    title: "A week later",
    lead: "Your grown-up recognises the voice and opens the camera. What do you say?",
    message: { from: "Voice note from Kit, the costume maker", text: "We need fabric for the show. Send me a photo of the back of the shop voucher so I can spend it now." },
    options: [
      ok("“Wait, put the camera down.”", "Your grown-up stops. How could they find out whether Kit called?"),
      no("“Send the picture to Kit.”", "The picture could let someone else spend the voucher."),
      hmm("“Ask for another voice note.”", "A second recording could sound familiar too."),
    ],
  },
  {
    kind: "contacts",
    ...help.contact,
    title: "Who could you ring?",
    lead: "Which number should your grown-up use to ask Kit about the voucher?",
    contacts: [
      no("Kit (number on the voice note)", "That goes back to whoever left the note. How else could you reach Kit?"),
      ok("Kit (already saved)", "Kit answers, “I bought the fabric yesterday. I didn't ask for a photo.” Your grown-up keeps the voucher private."),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    id: "together",
    name: "Together",
    ages: "Ages 8 to 11",
    how: "Adult reads aloud · 15 min",
    steps: [
      {
        kind: "choice",
        ...help.code,
        title: "A message on the tablet",
        lead: "Your grown-up reaches for the phone. What do you say?",
        message: {
          from: "Grandma (new phone)",
          text: "Hi it's Grandma! I'm on a new phone. Can you read me the sign-in code that just came up on Mum's phone? Quick, before it goes. It's a surprise so don't tell anyone.",
        },
        options: [
          { label: "Read Grandma the code", outcome: "retry", feedback: `${RETRY} A sign-in code is like a key to Mum's account.` },
          { label: "Not sure", outcome: "stay", feedback: "Not sure is a good place to start. What could we do that doesn't need the code?" },
          { label: "Wait, leave the code alone", outcome: "next", feedback: "The code stays private. How could we find out if Grandma sent this?" },
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "How will you reach Grandma?",
        lead: "Pick a number on this pretend phone.",
        contacts: [
          {
            label: "Grandma (already saved)",
            playerLabel: "Call Grandma (saved before today)",
            outcome: "next",
            feedback: "Grandma answers on the number you saved before today. What will you ask her?",
          },
          {
            label: "Grandma (from the message)",
            playerLabel: "Reply to the new number in the message",
            outcome: "retry",
            feedback: "Your reply goes to whoever sent the message. You still don’t know if it’s Grandma. Which number did you have before today?",
          },
          { label: "Granddad", outcome: "stay", feedback: "Granddad might know, but let's call Grandma herself first." },
          { label: "Pizza place", outcome: "stay", feedback: "Not this one! Who do we want to check with?" },
        ],
      },
      {
        kind: "say",
        title: "What will you say?",
        prompt: "Grandma picks up. Child, say out loud what you'll say first. The grown-up listens.",
        example: [
          "Example: \"Hi Grandma, did you just send me a message?\"",
          "Grown-up, play Grandma: \"No, love, I haven't got a new phone!\"",
        ],
      },
      {
        kind: "read",
        title: "Four things to look out for",
        tells: true,
        body: [
          "Computers can now copy how someone's voice sounds. So if a message sounds like Grandma, that doesn't tell us it is Grandma.",
          "What tells us to be careful is what it asks us to do. Look out for these four things.",
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Swap roles. Help your grown-up decide",
        lead: "Adult, read this made-up message and pretend to reply, “Oh, poor thing, I’ll just send it…” Let your child tell you what to do or point to a choice. If they hesitate, say “We can stop here. You don’t have to say why.”",
        message: {
          from: "Unknown number",
          text: "Mum, it's me, phone broke, this is my new number. Can you send £20 for the bus? Don't ring, I'm on the bus.",
        },
        options: [
          ok("Wait, let’s check first", "They want £20 and say “Don’t ring”. Adult, ask “Which number would you use?” Listen first. Then act out calling your child on their saved number. Leave the new number alone."),
          { label: "Let them send it", outcome: "retry", feedback: `${RETRY} What do they want you to send? What do they ask you not to do?` },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "A message from Auntie Jo",
        lead: "Child, read this made-up message or ask your adult to read it. Choose first, then ask “What would you do?” Adult, explain what helped you decide.",
        message: { from: "Auntie Jo", text: "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo." },
        options: [
          ok("It's fine, say thank you", "No rush, no secret, nothing to give. You can say thanks or just enjoy the birthday wish together."),
          hmm("It's a trick", "It’s OK to take a moment. Read it together. What, if anything, does Jo want you to send?"),
        ],
      },
      ...WEEK_LATER,
      MAKE_CARD,
    ],
  },
  {
    id: "alongside",
    name: "Alongside",
    ages: "Ages 12 to 14",
    how: "Young person leads · 20 min",
    steps: [
      {
        kind: "choice",
        ...help.code,
        title: "A voice note",
        lead: "Decide first. We'll talk about it after.",
        message: { from: "Mum (new number)", text: "Voice note, written out: \"It's me. I'm in trouble. I need the code from the banking text on your phone, quickly. Don't call anyone.\"" },
        options: [
          { label: "Send the code", outcome: "retry", feedback: `${RETRY} A banking code is a key to an account.` },
          { label: "Wait", outcome: "stay", feedback: "Waiting is a good start. How could you check whether Mum needs help without sending the code?" },
          { label: "Leave the code and check another way", outcome: "next", feedback: "Good. Now, how would you check?" },
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Find who to call",
        lead: courseHints
          ? "Who in your contacts would you call to check?"
          : "These are your contacts. Find the one you'd call to check. No hints.",
        contacts: [
          { label: "Dad (already saved)", outcome: "next", feedback: "That works: someone you already trust, on a number you already had, who may know where Mum is." },
          { label: "Mum (new number)", outcome: "retry", feedback: "That's the number from the voice note. Calling it reaches whoever sent it. Find one you already had." },
          { label: "Mum (already saved)", outcome: "next", feedback: "Yes: her saved number, a channel you already had." },
          { label: "School office", outcome: "stay", feedback: "They can't tell you if Mum is OK. Who could?" },
          { label: "Unknown caller", outcome: "retry", feedback: "That's where the voice note came from. Find a number you already had." },
        ],
      },
      {
        kind: "say",
        title: "Say your first sentence",
        prompt: "Before you see ours, say out loud what you'd say first when they pick up. The adult listens.",
        example: [
          "Example: \"Hi, it's me. Did you just send me a voice note asking for a code?\"",
          "Adult, if Mum was called, play Mum: \"What? No, I'm at work, I'm fine!\"",
          "If Dad was called, play Dad: \"No idea, but I'll ring Mum on her normal number right now and call you back. Don't send anything.\"",
          "Run it again with the adult as a pushy caller: \"There's no time, just send it.\" Practise: \"I'm going to call you back on your normal number.\" Then end the pretend call.",
        ],
      },
      {
        kind: "read",
        title: "The move",
        tells: true,
        body: [
          "AI can copy a voice from a short clip, and an account can wear anyone's name and photo. So the question isn't \"does this sound like her?\" It's \"what is it asking me to do?\"",
          "The check is a channel you already have: a saved number, or face to face.",
        ],
      },
      {
        kind: "choice",
        ...help.check,
        title: "Fresh case",
        message: { from: "jess_new_acc", text: "hey it's me, new account, old one got hacked. can you send money, it's urgent, don't message my old account" },
        options: [
          { label: "Send it", outcome: "retry", feedback: `${RETRY} The ask, the deadline and the secret are all there.` },
          { label: "Message Jess's old account", outcome: "stay", feedback: "If it really was hacked, someone else may be reading it. Use a channel that doesn't depend on that account." },
          { label: "Ask Jess in person, or call her on the number you already have", outcome: "next", feedback: "Yes. A channel that doesn't depend on either account." },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Fresh case",
        message: { from: "Gran", text: "Can you help me set up the photo app on Sunday?" },
        options: [
          { label: "Reply normally", outcome: "next", feedback: "Yes. Her usual number, no tells. Plenty of messages are just ordinary." },
          { label: "It's a scam", outcome: "stay", feedback: "Careful is good, but this one asks for nothing risky. Rejecting everything has a cost too." },
        ],
      },
      {
        kind: "choice",
        ...help.login,
        title: "A week later",
        lead: "You recognise your duet partner’s voice. You’ve both been rehearsing for the concert. What do you do?",
        message: { from: "Voice note from Nell", text: "I’ve lost my part. Can you send me your login for the music room so I can print it before lunch?" },
        options: [
          no("Send Nell my login", "That would let someone use your account."),
          ok("Keep my login private and check what Nell needs", "You can help with the music without sharing an account."),
          hmm("Ask her to sing our first line", "Other people heard you rehearse too."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who gets the call?",
        lead: "You want to ask Nell about her copy. Which number do you pick?",
        contacts: [
          no("Number attached to the recording", "You’d reach whoever sent the recording."),
          ok("Nell (already saved)", "Nell says, “My copy’s in my bag. I didn’t send that.” Leave the message unanswered and tell the music teacher."),
        ],
      },
      MAKE_CARD,
    ],
  },
  {
    id: "hard-cases",
    name: "Hard cases",
    ages: "Ages 15 to 18",
    how: "Teen guides the adult · 20 min",
    steps: [
      {
        kind: "choice",
        ...help.payment,
        title: "A call from \"the bank\"",
        lead: "The adult reads the caller's lines. Decide before anything else.",
        message: { from: "Caller", text: "\"This is your bank's fraud team. We've stopped a payment on your card ending 4821. To keep your money secure, move your balance to this holding account now. Don't hang up or the block will fail.\"" },
        options: [
          { label: "Move the money", outcome: "retry", feedback: `${RETRY} What is it asking you to do?` },
          { label: "Hang up and contact the bank yourself", outcome: "next", feedback: "Yes. A bank can block a card itself; it doesn't need you to move money. Knowing four digits isn't proof: that kind of detail leaks. Next: which number?" },
          { label: "Ask them to prove who they are", outcome: "stay", feedback: "Anything they say could be made up. Which number could you call instead?" },
        ],
      },
      {
        kind: "contacts",
        ...help.bank,
        title: "Find the number yourself",
        lead: "You've hung up. Which number do you call the bank on?",
        contacts: [
          { label: "Call back the number that rang", outcome: "retry", feedback: "The number that shows can be faked, and the line can stay open. Use one you already have." },
          { label: "The number the caller gave you", outcome: "retry", feedback: "That number came from the caller. Use one you already have." },
          { label: "A number from a search ad", outcome: "stay", feedback: "Ads can be fakes too. Is there a number you already have?" },
          { label: "Bank (already saved from the back of your card)", outcome: "next", feedback: "Yes. Or the bank's own app. If your bank takes part, 159 connects you to it. Ideally call from a different phone." },
        ],
      },
      {
        kind: "say",
        title: "Say your first sentence",
        prompt: "Before you see ours, say out loud what you'd tell the bank first. The adult listens.",
        example: ["Example: \"I've had a call from someone saying they were you, asking me to move money. Can you check my account?\""],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Swap roles: you guide the adult",
        lead: "The adult takes a call from \"your school\": you're hurt, and a payment is needed now for a taxi to hospital. They say: \"I'll just pay, they said it's urgent.\" What do you tell them first?",
        options: [
          { label: "Pay first, check after", outcome: "retry", feedback: `${RETRY} The deadline is the pressure. Checking takes a minute.` },
          { label: "Ask the caller for the teacher's name", outcome: "stay", feedback: "Anything the caller says could be made up. What number could the adult use?" },
          { label: "Hang up, call the school on its own number, then call me", outcome: "next", feedback: "Yes. The number from the school's website or the saved contact, then your own phone." },
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "On your own: case 1",
        message: { from: "A friend", text: "There's an account with your name and photos messaging people we know." },
        options: [
          { label: "Message the fake account", outcome: "stay", feedback: "Better not to engage. Note the account name and report the profile instead." },
          { label: "Note the account name, report the profile, tell a trusted adult", outcome: "next", feedback: "Yes. If it involves an intimate image of someone under 18, don't copy or forward it: get an adult's help." },
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "On your own: case 2",
        message: { from: "Unknown", text: "I'll write your English coursework for you, £40, no one will know." },
        options: [
          { label: "Pay", outcome: "retry", feedback: `${RETRY} Coursework must be your own work.` },
          { label: "Ignore it, and tell a teacher if you're worried", outcome: "next", feedback: "Yes. The ask is money and your work." },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "On your own: case 3",
        message: { from: "Your sibling (usual number)", text: "Can you pick up milk on the way home?" },
        options: [
          { label: "Reply normally", outcome: "next", feedback: "Yes. Usual number, no tells." },
          { label: "It's a scam", outcome: "stay", feedback: "Careful, but this one's ordinary. Letting genuine messages through matters too." },
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "A week later",
        lead: "You’re at the till on your Saturday shift. The voice sounds like your manager. What’s your first move?",
        message: { from: "Voicemail from Sol at the deli", text: "The bread delivery’s here early. Give the driver £65 from the till and I’ll sort the receipt when I get in." },
        options: [
          ok("Leave the cash in the till until I’ve checked", "You still have the cash. Now find out how this order should be paid for."),
          hmm("Ask the driver to confirm the amount", "The driver can quote a price without knowing what Sol agreed."),
          no("Pay and write down the amount", "A note won’t get the cash back if the order was already paid for."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who authorised the payment?",
        lead: "Which number do you use to ask about this delivery?",
        contacts: [
          ok("Sol (already saved)", "Sol checks the invoice. “We paid for that order on Monday. I didn’t leave you a voicemail.” You keep the till closed."),
          no("Return number in the voicemail", "That only takes you back to the caller."),
        ],
      },
      MAKE_CARD,
    ],
  },
];
