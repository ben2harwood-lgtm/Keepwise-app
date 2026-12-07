/**
 * Session 1 of "AI, Fakes & What to Trust": the free sample (Team 8). Script of record:
 * docs/content/course/session-01-the-voice-and-the-ask.md (rev 2). All cases are fictional. Nothing the family chooses
 * is stored or sent: the player keeps its state in memory only.
 */

export type Outcome = "next" | "retry" | "stay";

export interface Option {
  label: string;
  outcome: Outcome;
  feedback: string;
}

export interface Message {
  from: string;
  text: string;
}

export type Step =
  | { kind: "read"; title: string; body: string[]; tells?: boolean }
  | { kind: "choice"; title: string; lead?: string; message?: Message; options: Option[] }
  | { kind: "contacts"; title: string; lead: string; contacts: Option[]; after: string[] }
  | { kind: "end"; title: string; body: string[] };

export interface Route {
  id: "together" | "alongside" | "hard-cases";
  name: string;
  ages: string;
  how: string;
  steps: Step[];
}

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
    "Write the rule and two or three trusted numbers on paper, or print the free callback card. Write the numbers by hand: they never go into KeepWise.",
    "Choose a family check word out loud, and don't write it on the card. Even if someone knows the word, we still call back on a number we already have.",
  ],
};

export const ROUTES: readonly Route[] = [
  {
    id: "together",
    name: "Together",
    ages: "Ages 8 to 11",
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      {
        kind: "read",
        title: "Before we start",
        tells: true,
        body: [
          "Computers can now copy how someone's voice sounds. So if a message sounds like Grandma, that doesn't tell us it is Grandma.",
          "What tells us to be careful is what it asks us to do. Look out for these four things.",
        ],
      },
      {
        kind: "choice",
        title: "A message on the tablet",
        message: {
          from: "Grandma (new phone)",
          text: "Hi it's Grandma! I'm on a new phone. Can you read me the sign-in code that just came up on Mum's phone? Quick, before it goes. It's a surprise so don't tell anyone.",
        },
        options: [
          { label: "Read Grandma the code", outcome: "retry", feedback: `${RETRY} A sign-in code is like a key to Mum's account.` },
          { label: "Not sure", outcome: "stay", feedback: "Not sure is a good place to start. What could we do that doesn't need the code?" },
          { label: "Leave the code alone and call Grandma", outcome: "next", feedback: "Yes. It had a deadline, a secret and an ask. Let's call Grandma the way we always do." },
        ],
      },
      {
        kind: "contacts",
        title: "Practise the callback",
        lead: "Which contact do we call? Pick it from the list, not from the message.",
        contacts: [
          { label: "Grandma", outcome: "next", feedback: "That's the number we already had. Now say it out loud: \"Hi Grandma, did you just text me?\"" },
          { label: "Grandma new number?", outcome: "retry", feedback: "That's the number from the message. Calling it would reach whoever sent it. Try the one we already had." },
          { label: "Granddad", outcome: "stay", feedback: "Granddad might know, but let's call Grandma herself first." },
          { label: "Pizza place", outcome: "stay", feedback: "Not this one! Who do we want to check with?" },
        ],
        after: [
          "Grown-up, play Grandma: \"No, love, I haven't got a new phone!\"",
          "Child: \"I thought so.\"",
        ],
      },
      {
        kind: "choice",
        title: "Can you catch the grown-up?",
        lead: "Grown-up, read this one out and start to say: \"Oh, poor thing, I'll just send it…\"",
        message: {
          from: "Unknown number",
          text: "Mum, it's me, phone broke, this is my new number. Can you send £20 for the bus? Don't ring, I'm on the bus.",
        },
        options: [
          { label: "Stop! It has an ask and a secret", outcome: "next", feedback: "Well caught. Now, who should the grown-up call, and on which number?" },
          { label: "Let them send it", outcome: "retry", feedback: `${RETRY} Look for the ask and the secret.` },
        ],
      },
      {
        kind: "choice",
        title: "One more",
        message: { from: "Auntie Jo", text: "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo." },
        options: [
          { label: "It's fine, say thank you", outcome: "next", feedback: "Yes. No rush, no secret, nothing to give. You can just enjoy it." },
          { label: "It's a trick", outcome: "stay", feedback: "Being careful is good. This one asks for nothing, so it's OK to enjoy it." },
        ],
      },
      MAKE_CARD,
    ],
  },
  {
    id: "alongside",
    name: "Alongside",
    ages: "Ages 12 to 14",
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "choice",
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
        title: "How would you check?",
        lead: "Pick the channel you'd use.",
        contacts: [
          { label: "Call Mum's saved number", outcome: "next", feedback: "Yes: a channel you already had." },
          { label: "Reply to the new number", outcome: "retry", feedback: "That's the same channel the message came from. Try one you already had." },
          { label: "Ask another adult who'd know where she is", outcome: "next", feedback: "That works too: someone you already trust." },
        ],
        after: [
          "Adult, play Mum: \"What? No, I'm at work, I'm fine!\"",
          "Run it again. This time the adult plays a pushy caller: \"There's no time, just send it.\" Practise: \"I'm going to call you back on your normal number.\" Then end the pretend call.",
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
        title: "Fresh case",
        message: { from: "jess_new_acc", text: "hey it's me, new account, old one got hacked. can you send money, it's urgent, don't message my old account" },
        options: [
          { label: "Send it", outcome: "retry", feedback: `${RETRY} The ask, the deadline and the secret are all there.` },
          { label: "Message Jess's old account or ask her in person", outcome: "next", feedback: "Yes. Check on the channel you already had." },
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "Gran", text: "Can you help me set up the photo app on Sunday?" },
        options: [
          { label: "Reply normally", outcome: "next", feedback: "Yes. Her usual number, no tells. Plenty of messages are just ordinary." },
          { label: "It's a scam", outcome: "stay", feedback: "Careful is good, but this one asks for nothing risky. Rejecting everything has a cost too." },
        ],
      },
      MAKE_CARD,
    ],
  },
  {
    id: "hard-cases",
    name: "Hard cases",
    ages: "Ages 15 to 18",
    how: "The young person leads and guides the adult. About 20 minutes.",
    steps: [
      {
        kind: "choice",
        title: "A call from \"the bank\"",
        lead: "The adult reads the caller's lines. Decide before anything else.",
        message: { from: "Caller", text: "\"This is your bank's fraud team. We've stopped a payment on your card ending 4821. To keep your money secure, move your balance to this holding account now. Don't hang up or the block will fail.\"" },
        options: [
          { label: "Move the money", outcome: "retry", feedback: `${RETRY} What is it asking you to do?` },
          { label: "Hang up and call the number on the back of the card", outcome: "next", feedback: "Yes. A bank can block a card itself; it doesn't need you to move money. Knowing four digits isn't proof: that kind of detail leaks." },
          { label: "Ask them to prove who they are", outcome: "stay", feedback: "Anything they say could be made up. Which number could you call instead?" },
        ],
      },
      {
        kind: "read",
        title: "Swap roles: you guide the adult",
        body: [
          "The adult takes a call from \"your school\": you're hurt, and a payment is needed now for a taxi to hospital. They start to go along with it.",
          "Talk them through it: hang up, call the school on the number from its website or the saved contact, and call you.",
          "If your bank takes part, 159 connects you to it. Ideally call from a different phone.",
        ],
      },
      {
        kind: "choice",
        title: "On your own: case 1",
        message: { from: "A friend", text: "There's an account with your name and photos messaging people we know." },
        options: [
          { label: "Message the fake account", outcome: "stay", feedback: "Better not to engage. Note the account name and report the profile instead." },
          { label: "Note the account name, report the profile, tell a trusted adult", outcome: "next", feedback: "Yes. If it involves an intimate image of someone under 18, don't copy or forward it: get an adult's help." },
        ],
      },
      {
        kind: "choice",
        title: "On your own: case 2",
        message: { from: "Unknown", text: "I'll write your English coursework for you, £40, no one will know." },
        options: [
          { label: "Pay", outcome: "retry", feedback: `${RETRY} Coursework must be your own work.` },
          { label: "Ignore it, and tell a teacher if you're worried", outcome: "next", feedback: "Yes. The ask is money and your work." },
        ],
      },
      {
        kind: "choice",
        title: "On your own: case 3",
        message: { from: "Your sibling (usual number)", text: "Can you pick up milk on the way home?" },
        options: [
          { label: "Reply normally", outcome: "next", feedback: "Yes. Usual number, no tells." },
          { label: "It's a scam", outcome: "stay", feedback: "Careful, but this one's ordinary. Letting genuine messages through matters too." },
        ],
      },
      MAKE_CARD,
    ],
  },
];
