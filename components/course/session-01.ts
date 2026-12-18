/**
 * Session 1 of "AI, Fakes & What to Trust": the free sample (Team 8). Script of record:
 * docs/content/course/session-01-the-voice-and-the-ask.md. All cases are fictional. Nothing the family chooses
 * is stored or sent: the player keeps its state in memory only.
 */

import { courseHints, help } from "./hints";
import { RETRY, hmm, no, ok, type Route, type Step } from "./types";

export type { Option, Outcome, Message, Route, Step } from "./types";

export { TELLS } from "./tells";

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
      ok("“Wait, put the camera down.”", "Your grown-up stops. How could they find out whether Kit called?",
        ["The camera goes back on the table.", "The voucher stays in your hand."]),
      no("“Send the picture to Kit.”", "The picture could let someone else spend the voucher.",
        ["Someone else could use the picture at the shop.", "Put the voucher away and try again."]),
      hmm("“Ask for another voice note.”", "A second recording could sound familiar too.",
        ["Another familiar voice asks for the photo.", "Put the camera down while you check."]),
    ],
  },
  {
    kind: "contacts",
    ...help.contact,
    title: "Who could you ring?",
    lead: "Which number should your grown-up use to ask Kit about the voucher?",
    known: "Before today, your grown-up's phone already had Kit at 07700 900411. The voice note came from 07700 900412.",
    contacts: [
      no("Kit · 07700 900412", "That goes back to whoever left the note. How else could you reach Kit?",
        ["The caller asks for the picture again.", "Hang up and find Kit in the contacts."]),
      ok("Kit · 07700 900411", "Kit answers, “I bought the fabric yesterday. I didn't ask for a photo.” Your grown-up keeps the voucher private.",
        ["Kit picks up at the other end.", "You ask about the fabric."]),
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
          {
            label: "Read Grandma the code", outcome: "retry", feedback: `${RETRY} A sign-in code is like a key to Mum's account.`,
            consequence: ["The sender could get into Mum’s account.", "Go back and leave the code on Mum’s phone."],
          },
          {
            label: "Not sure", outcome: "stay", feedback: "Not sure is a good place to start. What could we do that doesn't need the code?",
            consequence: ["The phone lights up again.", "Ask your grown-up to pause with you."],
          },
          {
            label: "Wait, leave the code alone", outcome: "next", feedback: "The code stays private. How could we find out if Grandma sent this?",
            consequence: ["Mum puts the phone down.", "You have time to talk it over."],
          },
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "How will you reach Grandma?",
        lead: "Pick a number on this pretend phone.",
        known: "Before today, your phone already had Grandma at 07700 900301. The message came from 07700 900302.",
        contacts: [
          {
            label: "Grandma · 07700 900301",
            playerLabel: "Call Grandma on 07700 900301",
            outcome: "next",
            feedback: "Grandma answers on the number you saved before today. What will you ask her?",
            consequence: ["You hear Grandma pick up.", "She waits for you to speak."],
          },
          {
            label: "Grandma · 07700 900302",
            playerLabel: "Call Grandma on 07700 900302",
            outcome: "retry",
            feedback: "Your reply goes to whoever sent the message. You still don’t know if it’s Grandma. Which number did you have before today?",
            consequence: ["The same chat lights up.", "Leave it and look for Grandma in your contacts."],
          },
          {
            label: "Granddad · 07700 900303", outcome: "stay", feedback: "Granddad might know, but let's call Grandma herself first.",
            consequence: ["Granddad hasn’t seen the message.", "Try Grandma herself."],
          },
          {
            label: "Pizza place · 01632 960040", outcome: "stay", feedback: "Not this one! Who do we want to check with?",
            consequence: ["Someone asks which pizza you want.", "Look for Grandma’s name instead."],
          },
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
          ok("Wait, let’s check first", "They want £20 and say “Don’t ring”. Adult, ask “Which number would you use?” Listen first. Then act out calling your child on their saved number. Leave the new number alone.",
            ["The money stays put.", "You and your grown-up can check the bus story."]),
          {
            label: "Let them send it", outcome: "retry", feedback: `${RETRY} What do they want you to send? What do they ask you not to do?`,
            consequence: ["The fare could go to someone else.", "Go back and ask your grown-up to pause."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "A message from Auntie Jo",
        lead: "Child, read this made-up message or ask your adult to read it. Choose first, then ask “What would you do?” Adult, explain what helped you decide.",
        message: { from: "Auntie Jo", text: "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo." },
        options: [
          ok("It's fine, say thank you", "No rush, no secret, nothing to give. You can say thanks or just enjoy the birthday wish together.",
            ["Auntie Jo gets your thanks.", "You smile about the birthday message together."]),
          hmm("Ask Jo for a code word to prove it's her", "A code word is a good habit, but this message asks nothing, so there's nothing to prove. Say thanks.",
            ["Jo laughs and says it's just a birthday wish.", "You can say thanks together."]),
          hmm("It's a trick", "It’s OK to take a moment. Read it together. What, if anything, does Jo want you to send?",
            ["Jo might think you missed her wish.", "Read it again. Does Jo want anything from you?"]),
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
          {
            label: "Send the code", outcome: "retry", feedback: `${RETRY} A banking code is a key to an account.`,
            consequence: ["Someone else could get into the account.", "Rewind and leave the code unread."],
          },
          {
            label: "Wait", outcome: "stay", feedback: "Waiting is a good start. How could you check whether Mum needs help without sending the code?",
            consequence: ["The voice note still needs checking.", "Ask someone you trust to listen with you."],
          },
          {
            label: "Leave the code and check another way", outcome: "next", feedback: "Good. Now, how would you check?",
            consequence: ["The code stays on the phone.", "You have time to check the voice note."],
          },
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Find who to call",
        lead: courseHints
          ? "Who in your contacts would you call to check?"
          : "These are your contacts. Find the one you'd call to check. No hints.",
        known: "Your phone already had Dad at 07700 900321 and Mum at 07700 900322 before today. The voice note came from 07700 900323, a new number for Mum.",
        contacts: [
          {
            label: "Dad · 07700 900321", outcome: "next", feedback: "That works: someone you already trust, on a number you already had, who may know where Mum is.",
            consequence: ["Dad picks up.", "You can ask him to reach Mum."],
          },
          {
            label: "Mum · 07700 900323", outcome: "retry", feedback: "That's the number from the voice note. Calling it reaches whoever sent it. Find one you already had.",
            consequence: ["The new caller could repeat the same story.", "End the call and look in your contacts."],
          },
          {
            label: "Mum · 07700 900322", outcome: "next", feedback: "Yes: her saved number, a channel you already had.",
            consequence: ["The familiar number rings.", "Mum picks up and waits for your question."],
          },
          {
            label: "School office · 01632 960041", outcome: "stay", feedback: "They can't tell you if Mum is OK. Who could?",
            consequence: ["The office hasn’t heard from Mum.", "Pick a family contact instead."],
          },
          {
            label: "Unknown caller · 07700 900323", outcome: "retry", feedback: "That's where the voice note came from. Find a number you already had.",
            consequence: ["Another stranger could answer.", "End the call and find a number you recognise."],
          },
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
          {
            label: "Send it", outcome: "retry", feedback: `${RETRY} The ask, the deadline and the secret are all there.`,
            consequence: ["The money could miss Jess entirely.", "Pause the payment and check outside the chat."],
          },
          {
            label: "Message Jess's old account", outcome: "stay", feedback: "If it really was hacked, someone else may be reading it. Use a channel that doesn't depend on that account.",
            consequence: ["Both accounts might give the same reply.", "Leave both chats and try a call."],
          },
          {
            label: "Ask Jess in person, or call her on the number you already have", outcome: "next", feedback: "Yes. A channel that doesn't depend on either account.",
            consequence: ["Both chats stay quiet.", "You can hear Jess’s side before offering help."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Fresh case",
        message: { from: "Gran", text: "Can you help me set up the photo app on Sunday?" },
        options: [
          {
            label: "Reply normally", outcome: "next", feedback: "Yes. Her usual number, no tells. Plenty of messages are just ordinary.",
            consequence: ["Gran can plan for Sunday.", "You’ve arranged a time to help."],
          },
          {
            label: "It's a scam", outcome: "stay", feedback: "Careful is good, but this one asks for nothing risky. Rejecting everything has a cost too.",
            consequence: ["Gran might think you’re busy.", "Read again to see what she wants to arrange."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.login,
        title: "A week later",
        lead: "You recognise your duet partner’s voice. You’ve both been rehearsing for the concert. What do you do?",
        message: { from: "Voice note from Nell", text: "I’ve lost my part. Can you send me your login for the music room so I can print it before lunch?" },
        options: [
          no("Send Nell my login", "That would let someone use your account.",
            ["Someone else could use your account.", "Go back and offer help without the login."]),
          ok("Keep my login private and check what Nell needs", "You can help with the music without sharing an account.",
            ["The music can wait a moment.", "You keep control of your account."]),
          hmm("Ask her to sing our first line", "Other people heard you rehearse too.",
            ["A familiar tune comes back.", "Put the recording aside and check another way."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who gets the call?",
        lead: "You want to ask Nell about her copy. Which number do you pick?",
        known: "Before today, your phone already had Nell at 07700 900431. The recording came from 07700 900432.",
        contacts: [
          no("Nell · 07700 900432", "You’d reach whoever sent the recording.",
            ["The same voice asks again.", "End the call and look for Nell in contacts."]),
          ok("Nell · 07700 900431", "Nell says, “My copy’s in my bag. I didn’t send that.” Leave the message unanswered and tell the music teacher.",
            ["Nell checks her bag.", "You can ask whether she needs a copy."]),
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
          {
            label: "Move the money", outcome: "retry", feedback: `${RETRY} What is it asking you to do?`,
            consequence: ["The balance could go where the caller chooses.", "Rewind and end the call before making a transfer."],
          },
          {
            label: "Hang up and contact the bank yourself", outcome: "next", feedback: "Yes. A bank can block a card itself; it doesn't need you to move money. Knowing four digits isn't proof: that kind of detail leaks. Next: which number?",
            consequence: ["The caller can no longer steer the conversation.", "You can choose how to reach the bank."],
          },
          {
            label: "Ask them to prove who they are", outcome: "stay", feedback: "Anything they say could be made up. Which number could you call instead?",
            consequence: ["The caller quotes another detail and keeps pushing.", "End the call and check independently."],
          },
        ],
      },
      {
        kind: "contacts",
        ...help.bank,
        title: "Find the number yourself",
        lead: "You've hung up. Which number do you call the bank on?",
        known: "The bank's own number, 0345 000 0003, is printed on the back of your card. The caller rang from 07700 900441 and gave you 07700 900442.",
        contacts: [
          {
            label: "Call back · 07700 900441", outcome: "retry", feedback: "The number that shows can be faked, and the line can stay open. Use one you already have.",
            consequence: ["You could hear the same voice again.", "Hang up and find a number independently."],
          },
          {
            label: "Caller's number · 07700 900442", outcome: "retry", feedback: "That number came from the caller. Use one you already have.",
            consequence: ["The original caller could pick up.", "End the call and check your card."],
          },
          {
            label: "Search result · 0161 496 0777", outcome: "stay", feedback: "Ads can be fakes too. Is there a number you already have?",
            consequence: ["The advert might lead to another stranger.", "Leave the search results and use the card."],
          },
          {
            label: "Bank · 0345 000 0003", outcome: "next", feedback: "Yes. Or the bank's own app. If your bank takes part, 159 connects you to it. Ideally call from a different phone.",
            consequence: ["You make the call on your own terms.", "There’s time to explain what the caller wanted."],
          },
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
          {
            label: "Pay first, check after", outcome: "retry", feedback: `${RETRY} The deadline is the pressure. Checking takes a minute.`,
            consequence: ["The fare could leave before anyone checks the journey.", "Pause payment and contact the school directly."],
          },
          {
            label: "Ask the caller for the teacher's name", outcome: "stay", feedback: "Anything the caller says could be made up. What number could the adult use?",
            consequence: ["A familiar name might convince you too soon.", "End the call and check with school."],
          },
          {
            label: "Hang up, call the school on its own number, then call me", outcome: "next", feedback: "Yes. The number from the school's website or the saved contact, then your own phone.",
            consequence: ["The school can check where I am.", "You can compare that with what I tell you."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "On your own: case 1",
        message: { from: "A friend", text: "There's an account with your name and photos messaging people we know." },
        options: [
          {
            label: "Message the fake account", outcome: "stay", feedback: "Better not to engage. Note the account name and report the profile instead.",
            consequence: ["A reply could draw more attention to the profile.", "Leave the chat and report the account by name."],
          },
          {
            label: "Note the account name, report the profile, tell a trusted adult", outcome: "next", feedback: "Yes. If it involves an intimate image of someone under 18, don't copy or forward it: get an adult's help.",
            consequence: ["An adult listens while you describe the profile.", "You can report it without passing anything on."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "On your own: case 2",
        message: { from: "Unknown", text: "I'll write your English coursework for you, £40, no one will know." },
        options: [
          {
            label: "Pay", outcome: "retry", feedback: `${RETRY} Coursework must be your own work.`,
            consequence: ["You could end up with someone else’s essay.", "Leave the offer and start from your notes."],
          },
          {
            label: "Ignore it, and tell a teacher if you're worried", outcome: "next", feedback: "Yes. The ask is money and your work.",
            consequence: ["The offer goes unanswered.", "You can ask about the assignment on your own terms."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "On your own: case 3",
        message: { from: "Your sibling (usual number)", text: "Can you pick up milk on the way home?" },
        options: [
          {
            label: "Reply normally", outcome: "next", feedback: "Yes. Usual number, no tells.",
            consequence: ["The milk makes it onto the shopping list.", "The errand is sorted."],
          },
          {
            label: "It's a scam", outcome: "stay", feedback: "Careful, but this one's ordinary. Letting genuine messages through matters too.",
            consequence: ["Someone might still be waiting for milk.", "Read the request again and look at what it asks."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "A week later",
        lead: "You’re at the till on your Saturday shift. The voice sounds like your manager. What’s your first move?",
        message: { from: "Voicemail from Sol at the deli", text: "The bread delivery’s here early. Give the driver £65 from the till and I’ll sort the receipt when I get in." },
        options: [
          ok("Leave the cash in the till until I’ve checked", "You still have the cash. Now find out how this order should be paid for.",
            ["The till stays closed.", "You can check the delivery records before paying."]),
          hmm("Ask the driver to confirm the amount", "The driver can quote a price without knowing what Sol agreed.",
            ["The driver quotes a price but has no payment record.", "Check the order with the shop."]),
          no("Pay and write down the amount", "A note won’t get the cash back if the order was already paid for.",
            ["The shop might pay twice.", "Rewind and check the invoice before cash changes hands."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who authorised the payment?",
        lead: "Which number do you use to ask about this delivery?",
        known: "Before today, your work phone already had Sol at 07700 900451. The voicemail left 07700 900452.",
        contacts: [
          ok("Sol · 07700 900451", "Sol checks the invoice. “We paid for that order on Monday. I didn’t leave you a voicemail.” You keep the till closed.",
            ["Sol pulls up the order.", "You can trace the payment together."]),
          no("Sol · 07700 900452", "That only takes you back to the caller.",
            ["The caller repeats the demand for cash.", "End the call and use your usual work contact."]),
        ],
      },
      MAKE_CARD,
    ],
  },
];
