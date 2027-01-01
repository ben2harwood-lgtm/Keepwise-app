/**
 * Session 1 of "AI, Fakes & What to Trust": the free sample (Team 8). Script of record:
 * docs/content/course/session-01-the-voice-and-the-ask.md. All cases are fictional. Nothing the family chooses
 * is stored or sent: the player keeps its state in memory only.
 */

import { CALL_LINE, CARD_REPAIR, CODE_REPAIR, ESSAY_REPAIR, FIRST_STEPS, FIRST_STEPS_YOUNG, MONEY_REPAIR, MONEY_YOUNG, PRESSURE } from "./recovery";
import { courseHints, help } from "./hints";
import { ifThen, teachBack } from "./habit";
import { RETRY, fine, hmm, no, ok, type Route, type Step } from "./types";
import { SEVEN_DAY_END, sevenDayEnabled } from "./returns";

export type { Option, Outcome, Message, Route, Step } from "./types";

export { TELLS } from "./tells";

/** Maker check (Astra advice review round 5, finding 17). */
export const MAKER = "Maker check: on a pretend message, add a deadline such as ‘in the next ten minutes’. Show your partner what changes. Put it back and say what you’d do instead.";

/** A voucher or gift-card photo already sent (8 to 11). */
const VOUCHER_REPAIR = "Sent a photo of a voucher or gift card? Tell a grown-up you trust now. If the grown-up with you is part of the worry, tell another. They can contact the shop or service that sold it, and the card brand if it’s different, and keep the card and receipt.";

/** The first code belongs to Mum, so the child tells a grown-up and the account owner acts (Astra E05 J04-B8). */
const MUM_CODE_YOUNG = "Tell a grown-up you trust now. If the grown-up with you is part of the worry, tell another, such as a teacher. Show them which service sent the code. Don’t read the code out. The account owner needs to act.";

/** Cash already handed over at the till (Astra E05 J04-B12, E06 J05-B5). */
const TILL_REPAIR = "If anyone is in danger, the fraud is happening at the shop now, or you think the suspect is still there or nearby, call 999 first. Otherwise, tell your manager straight away on the usual number, even if you have no receipt. Keep any receipt you have.";

/** The 999 line comes first on every card (Astra E05 J04-B1). */
const EMERGENCY_FIRST = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";

/** Where the mission doesn't ask anyone to name their helper (Astra E05 D-2, J04-B4). */
const MISSION_YOUNG = "Think of a grown-up you trust and a day next week. You can keep your choice in your head. You don’t have to say who it is. If they’re busy or you’d rather ask someone else, choose another grown-up you trust. Practise with a pretend contact. Don’t make a real call. If nobody can practise with you, point to the pretend contact instead. Try a different made-up case before you look at the answer.";
const MISSION = "Choose a trusted adult and a day next week. You don’t have to tell the person with you who you’ve chosen or write it down. If your first choice is unavailable or doesn’t feel right, choose someone else you trust. Practise the callback using a pretend contact, without making a real call. If nobody is available, point to the pretend contact instead. Try a different made-up case before looking at the answer.";

const makeCard = (mission: string, recovery: string[]): Step => ({
  kind: "end",
  title: "Make your callback card",
  body: [
    EMERGENCY_FIRST,
    recovery[0],
    "For other unexpected requests for money, codes, private details or a change to plans, your rule: pause, and check on a trusted number you found separately, not one the message gives. If nobody answers, or someone else may have that phone, check face to face or with another trusted person. You can check even if the caller gets cross.",
    `If you were on a call: ${CALL_LINE}`,
    ...recovery.slice(1).filter(line => line !== EMERGENCY_FIRST && !line.startsWith("Someone in danger now?")),
    MAKER,
    ...(sevenDayEnabled() ? [SEVEN_DAY_END] : []),
    mission,
    "Use pretend contacts only. Leave out real names, numbers and your check word.",
  ],
  links: [
    { label: "Print a blank card", href: "/course/the-voice-and-the-ask/paper#card" },
  ],
});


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
        ["Someone else could use the picture at the shop.", "Put the voucher away and try again."], VOUCHER_REPAIR),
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
      no("Kit · 07700 900412", "We don’t know who would answer. Don’t reply or use redial. Show a grown-up you trust. Let them check. If nobody answers, don’t send anything. How else could you reach Kit?",
        ["The caller asks for the picture again.", "Hang up and find Kit in the contacts."]),
      ok("Kit · 07700 900411", "Kit answers, “I bought the fabric yesterday. I didn't ask for a photo.” Your grown-up keeps the voucher private.",
        ["Kit picks up at the other end.", "You ask about the fabric."]),
      hmm("Costume shop · 01632 960043", "The shop can check the voucher. Which number would let your grown-up ask Kit directly?",
        ["The shop confirms the voucher is valid.", "You still don’t know who sent the note."]),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    id: "together",
    name: "Together",
    ages: "Ages 8 to 11",
    how: "Adult reads aloud",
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
            label: "Wait, leave the code alone", outcome: "next", feedback: "The code stays private. How could we find out if Grandma sent this?",
            consequence: ["Mum puts the phone down.", "You have time to talk it over."],
          },
          {
            label: "Not sure", outcome: "stay", feedback: "Not sure is a good place to start. What could we do that doesn't need the code?",
            consequence: ["The phone lights up again.", "Ask your grown-up to pause with you."],
          },
          { repair: MUM_CODE_YOUNG,
            label: "Read Grandma the code", outcome: "retry", feedback: `${RETRY} A sign-in code is like a key to Mum's account.`,
            consequence: ["The sender could get into Mum’s account.", "Go back and leave the code on Mum’s phone."],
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
            feedback: "We don’t know who would answer that number. Don’t reply or use redial. Which number did you have before today?",
            consequence: ["The same chat lights up.", "Leave it and look for Grandma in your contacts."],
          },
          {
            label: "Granddad · 07700 900303", outcome: "stay", feedback: "Granddad might know, but let's call Grandma herself first.",
            consequence: ["Granddad hasn’t seen the message.", "Try Grandma herself."],
          },
          {
            label: "Aunt Jo · 01632 960040", outcome: "stay", feedback: "Aunt Jo hasn’t heard from Grandma today. Who could tell you if Grandma sent it?",
            consequence: ["Aunt Jo says she hasn’t spoken to Grandma.", "Look for Grandma’s own number."],
          },
        ],
      },
      {
        kind: "say",
        title: "What will you say?",
        prompt: "Grandma picks up. Child, say or point to what you'll say first. The grown-up listens.",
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
          "Some computer tools can copy how a voice sounds from a short recording. So if a message sounds like Grandma, that doesn't tell us it is Grandma.",
          "What tells us to be careful is what it asks us to do. Look out for these four things.",
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Swap roles. Help your grown-up decide",
        lead: "Adult, read this made-up message and say, “Oh, poor thing, I’ll just send it…” Child, tell your adult what to do. Either of you can stop at any time.",
        message: {
          from: "Unknown number",
          text: "Mum, it's me, phone broke, this is my new number. Can you send £20 for the bus? Don't ring, I'm on the bus.",
        },
        options: [
          { repair: MONEY_YOUNG,
            label: "Let them send it", outcome: "retry", feedback: `${RETRY} What do they want you to send? What do they ask you not to do?`,
            consequence: ["The fare could go to someone else.", "Go back and ask your grown-up to pause."],
          },
          ok("Wait, let’s check first", "They want £20 and say “Don’t ring”. Which number would you use to check? Try calling your child on their saved number, from a different phone line if you can. No answer, or someone else might have their phone? Check face to face or ask another trusted person. Leave the new number alone.",
            ["The money stays put.", "You and your grown-up can check the bus story."]),
          hmm("Ask another grown-up what they think", "Asking another grown-up can help. To check with your child, which number did you already have?",
            ["Another grown-up reads the message too.", "You can still ring your child on their saved number."]),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "A message from Auntie Jo",
        lead: "Child, read this made-up message or ask your adult to read it. Choose first, then ask “What would you do?” Adult, explain what helped you decide.",
        message: { from: "Auntie Jo", text: "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo." },
        options: [
          fine("Check with Jo another way first", "That works. You can check another way, or just say thanks. Keep family words and codes out of the chat.",
            ["Jo laughs and says it's just a birthday wish.", "You can say thanks together."]),
          hmm("It's a trick", "It’s OK to take a moment. Read it together. What, if anything, does Jo want you to send?",
            ["Jo might think you missed her wish.", "Read it again. Does Jo want anything from you?"]),
          ok("It's fine, say thank you", "No rush, no secret, nothing to give. You can say thanks or just enjoy the birthday wish together.",
            ["Auntie Jo gets your thanks.", "You smile about the birthday message together."]),
        ],
      },
      ...WEEK_LATER,
      teachBack("Teach it back", "Use your notes if you want. Teach your grown-up the four things to look out for, and the one thing we do. Your grown-up asks one question.", [
        "Example: a threat or trouble, a deadline, a secret, an ask. Pause and tell a grown-up you trust. If someone threatens you or wants a secret chat, a meeting or a private photo, don’t reply, call back, meet them, pay or send more. For other requests, check on a trusted number you found separately. No answer? Ask another trusted person.",
        "Grown-up, ask: \"What would you do if I got a message like that?\" Give your child time. A pause is fine.",
      ]),
      ifThen("Finish this plan. Say it, point, write or pass: \"If a message asks for money, a code or a password, then I ...\" Your grown-up says it back.",
        "Example: \"If a message asks for money, a code or a password, then I stop and tell a grown-up I trust. I don’t send anything. If someone threatens me, we get help without calling them back.\""),
      makeCard(MISSION_YOUNG, [PRESSURE, ...FIRST_STEPS_YOUNG, VOUCHER_REPAIR]),
    ],
  },
  {
    id: "alongside",
    name: "Alongside",
    ages: "Ages 12 to 14",
    how: "Young person leads · no timer",
    steps: [
      {
        kind: "choice",
        ...help.code,
        title: "A voice note",
        lead: "Decide first. We'll talk about it after.",
        message: { from: "Mum (new number)", text: "Voice note, written out: \"It's me. I'm in trouble. I need the code from the banking text on your phone, quickly. Don't call anyone.\"" },
        options: [
          { repair: MONEY_REPAIR,
            label: "Send the code from the banking text now", outcome: "retry", feedback: `${RETRY} A banking code could let someone into your account or approve a payment.`,
            consequence: ["Someone else could get into the account.", "Rewind. Read the bank’s warning privately. Don’t share or use the code. Contact your bank now, or as soon as you can do that without risk if someone who watches your accounts frightens you. Use the money steps in Help now."],
          },
          {
            label: "Wait a while and see what happens", outcome: "stay", feedback: "Good that you kept the code private. If someone asks for a real banking code or one arrives unexpectedly, contact your bank straight away using the money steps in Help now. How could you also check whether Mum needs help?",
            consequence: ["The voice note still needs checking.", "Ask someone you trust to listen with you."],
          },
          {
            label: "Leave the code and check another way", outcome: "next", feedback: "Good. The code stays private. If this happens for real, contact your bank straight away using the money steps in Help now, even if you haven’t shared the code. How would you check whether Mum is OK?",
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
        known: "Your phone already had Dad at 07700 900321 and Mum at 07700 900322 before today. The voice note came from 07700 900323. Someone says it’s Mum’s new number.",
        contacts: [
          {
            label: "Dad · 07700 900321", outcome: "next", feedback: "If you’re comfortable asking Dad, he might help you check, on a number you already had. You can also ask another adult you trust.",
            consequence: ["Dad picks up.", "You can ask him to help check that Mum is OK."],
          },
          {
            label: "Mum · 07700 900323", outcome: "retry", feedback: "That's the number from the voice note. You can't tell who would answer it. Find one you already had.",
            consequence: ["The new caller could repeat the same story.", "End the call and look in your contacts."],
          },
          {
            label: "Mum · 07700 900322", outcome: "next", feedback: "Yes: her saved number, a channel you already had.",
            consequence: ["The familiar number rings.", "Mum picks up and waits for your question."],
          },
          {
            label: "School office · 01632 960041", outcome: "next", feedback: "That works. The office hasn’t heard from Mum. A teacher you trust can help you check without telling the caller anything.",
            consequence: ["The office answers.", "A teacher can help you check."],
          },
          {
            label: "Unknown caller · 07700 900323", outcome: "retry", feedback: "That's where the voice note came from. We don’t know who would answer that number. Don’t reply or use redial. Hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Use a trusted number you found separately. No answer, or someone else might have that phone? Check face to face or ask another trusted person.",
            consequence: ["Another stranger could answer.", "End the call and find a number you recognise."],
          },
        ],
      },
      {
        kind: "say",
        title: "Say your first sentence",
        prompt: "Before you see ours, say or point to what you'd say first when they pick up. The adult listens.",
        example: [
          "Example: \"Hi, it's me. Did you just send me a voice note asking for a code?\"",
          "Adult, if Mum was called, play Mum: \"What? No, I'm at work, I'm fine!\"",
          "If you called Dad or school, a first sentence could be: \"I got a message saying Mum’s in trouble. Can you help me check?\"",
          "If Dad was called, play Dad: \"No idea, but I'll ring Mum on her normal number right now and call you back. Don't send anything.\"",
          "Run it again with the adult as a pushy caller: \"There's no time, just send it.\" Practise: \"I'm going to call you back on your normal number.\" Then end the pretend call.",
        ],
      },
      {
        kind: "read",
        title: "The move",
        tells: true,
        body: [
          "Some computer tools can copy how a voice sounds from a short recording, and an account can wear anyone's name and photo. So the question isn't \"does this sound like her?\" It's \"what is it asking me to do?\"",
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
            label: "Ask Jess in person, or call her saved number", outcome: "next", feedback: "Yes. A channel that doesn't depend on either account.",
            consequence: ["Both chats stay quiet.", "You can hear Jess’s side before offering help."],
          },
          { repair: MONEY_REPAIR,
            label: "Send the money she asks for", outcome: "retry", feedback: `${RETRY} They want money urgently. Neither chat can prove who’s asking.`,
            consequence: ["The money could miss Jess entirely.", "Leave the money where it is and check another way."],
          },
          {
            label: "Message Jess on her old account to ask if it's her", outcome: "stay", feedback: "If it really was hacked, someone else may be reading it. Use a channel that doesn't depend on that account.",
            consequence: ["Both accounts might give the same reply.", "Leave both chats and try a call."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Fresh case",
        lead: "Your phone has had Gran saved as 07700 900461 for years. This message came from 07700 900461.",
        message: { from: "Gran · 07700 900461", text: "Can you help me set up the photo app on Sunday?" },
        options: [
          {
            label: "It's a scam", outcome: "stay", feedback: "This asks about Sunday. You can reply, wait or check with Gran separately. Keep passwords and codes private. What does Gran want you to send?",
            consequence: ["Gran might think you’re busy.", "Read again to see what she wants to arrange."],
          },
          {
            label: "Reply normally", outcome: "next", feedback: "Yes. It fits what you know about Gran and asks for nothing private. You can reply, wait or check separately. Plenty of messages are just ordinary.",
            consequence: ["Gran can plan for Sunday.", "You’ve arranged a time to help."],
          },
          {
            label: "Wait and ask Gran in person", outcome: "fine", feedback: "That works. You can check another way. This only asks about Sunday. Keep family words, sign-in codes and passwords out of the chat.",
            consequence: ["Gran laughs and says it’s only about Sunday.", "You can plan the photo app together."],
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
          ok("Keep my login private and check what Nell needs", "You can help with the music without sharing an account.",
            ["The music can wait a moment.", "You keep control of your account."]),
          no("Send Nell my login so she can print it before lunch", "That would let someone use your account.",
            ["Someone else could use your account.", "Go back and offer help without the login."], CODE_REPAIR),
          hmm("Ask her to sing our first line to prove it’s her", "Someone else could know the song or copy her voice.",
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
          no("Nell · 07700 900432", "We don’t know who would answer that number. Don’t reply or use redial.",
            ["The same voice asks again.", "End the call and look for Nell in contacts."]),
          hmm("Music teacher · 01632 960044", "Asking an adult can help. To check this request with Nell herself, which number did you already have?",
            ["The teacher hasn’t heard from Nell today.", "Look for Nell in your contacts."]),
          ok("Nell · 07700 900431", "Nell says, “My copy’s in my bag. I didn’t send that.” Leave the message unanswered and tell the music teacher.",
            ["Nell checks her bag.", "You can ask whether she needs a copy."]),
        ],
      },
      teachBack("Teach it back", "Teach the adult how you would check a message that asks for a code, as if they were a friend who had just got one. Use your notes if you want. Say it, point or pass.", [
        "Example: \"I'd leave the code alone, ask what it's asking me to do, and call the person on a number I already have.\"",
        "Adult, ask one question: \"What if they say there's no time?\" Let them answer in their own words.",
      ]),
      ifThen("Finish this plan. Say it, point, write or pass: \"If a message asks me for money, a code or a password, then I ...\"",
        "Example: \"If a message asks me for money, a code or a password, I stop and check another way. I keep codes and passwords private, even if there’s no rush.\""),
      makeCard(MISSION, [PRESSURE, ...FIRST_STEPS]),
    ],
  },
  {
    id: "hard-cases",
    name: "Hard cases",
    ages: "Ages 15 to 18",
    how: "Teen guides the adult · no timer",
    steps: [
      {
        kind: "choice",
        ...help.payment,
        title: "A call from \"the bank\"",
        lead: "The adult reads the caller's lines. Decide before anything else.",
        message: { from: "Caller", text: "\"This is your bank's fraud team. We've stopped a payment on your card ending 4821. To keep your money secure, move your balance to this holding account now. Don't hang up or the block will fail.\"" },
        options: [
          { repair: MONEY_REPAIR,
            label: "Move the money", outcome: "retry", feedback: `${RETRY} What is it asking you to do?`,
            consequence: ["The balance could go where the caller chooses.", "Rewind. Don’t transfer anything. Hang up and contact your bank on a number you already have."],
          },
          {
            label: "Hang up and contact the bank yourself", outcome: "next", feedback: "Yes. A request to move your money to a new account is a warning sign. Knowing four digits doesn't tell you who is calling. Next: which number?",
            consequence: ["The caller can no longer steer the conversation.", "You can choose how to reach the bank."],
          },
          {
            label: "Ask them to prove who they are by giving more details", outcome: "stay", feedback: "Anything they say could be made up. Which number could you call instead?",
            consequence: ["The caller quotes another detail and keeps pushing.", "End the call and check independently."],
          },
        ],
      },
      {
        kind: "contacts",
        ...help.bank,
        title: "Find the number yourself",
        lead: "You’ve hung up. Where would you find a number to check the call? Point only. Don’t dial.",
        known: "Practice bank card · 03069 990003 · pretend only. The caller rang from 07700 900441 and gave you 07700 900442.",
        contacts: [
          {
            label: "Practice bank card · 03069 990003 · pretend only", outcome: "next", feedback: "Yes. If they rang your landline, use a different phone line. If you can’t, hang up and wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Then use the number on the card or the bank’s own app. You can also dial 159 if your bank and phone provider take part.",
            consequence: ["You make the call on your own terms.", "There’s time to explain what the caller wanted."],
          },
          {
            label: "Call back · 07700 900441", outcome: "retry", feedback: "That number is the one the call came from. Use one you already have.",
            consequence: ["You could hear the same voice again.", "Hang up and find a number independently."],
          },
          {
            label: "Caller's number · 07700 900442", outcome: "retry", feedback: "That number came from the caller. Use one you already have.",
            consequence: ["The original caller could pick up.", "End the call and check your card."],
          },
          {
            label: "Search result · 0161 496 0777", outcome: "stay", feedback: "A search result can be an advert, and an advert can be a fake. Is there a number you already have?",
            consequence: ["The advert might lead to another stranger.", "Leave the search results and use the card."],
          },
        ],
      },
      {
        kind: "say",
        title: "Say your first sentence",
        prompt: "Before you see ours, say or point to what you'd tell the bank first. The adult listens.",
        example: ["Example: \"I've had a call from someone saying they were you, asking me to move money. Can you check my account?\""],
      },
      {
        kind: "read",
        title: "Four things to look out for",
        tells: true,
        body: [
          "A cloned voice or a copied profile can sound right. What tells you to be careful is what the message asks you to do.",
          "Look out for these four things. Spotting one is a reason to slow down. Check what the message asks before you act.",
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Swap roles: you guide the adult",
        lead: "The adult takes a call from \"your school\": you're hurt, and a payment is needed now for a taxi to hospital. They say: \"I'll just pay, they said it's urgent.\" What do you tell them first?",
        options: [
          { repair: CARD_REPAIR,
            label: "Pay first so the taxi can leave, and check after", outcome: "retry", feedback: `${RETRY} The deadline is the pressure. Hang up. You can check even if the caller gets cross.`,
            consequence: ["The fare could leave before anyone checks the journey.", "Don’t pay. Hang up and contact the school directly."],
          },
          {
            label: "Ask the caller for the teacher's name and the school's address", outcome: "stay", feedback: "Anything the caller says could be made up. What number could the adult use?",
            consequence: ["A familiar name might convince you too soon.", "End the call and check with school."],
          },
          {
            label: "Hang up, call the school on its own number, then call me", outcome: "next", feedback: "Yes. If you think someone is in immediate danger, call 999 first. Otherwise, hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Call school on its usual number. If nobody answers or someone else may have the phone, try another trusted person. Don’t pay while you check.",
            consequence: ["The school can check where I am.", "You can compare that with what I tell you."],
          },
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "Your turn to decide first: case 1",
        message: { from: "A friend", text: "There's a second account using your name and photos, messaging people we know." },
        options: [
          ok("Note the name, report the profile, tell an adult", "Yes. Don’t reply. Tell an adult you trust. Is it your own account that someone has taken? Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, recover it now on a different device you trust: change the password if you can still sign in, or start account recovery if you can’t. Is it a separate profile? If you can do it without opening any pictures or videos, note the link and username. Report impersonation, then block it. Warn friends another way. A reply from the app may take time.",
            ["An adult listens while you describe the profile.", "You can report it and let your friends know."]),
          no("Message the fake account and tell them to take it down", "That tells whoever runs it that you've noticed, and starts a chat with them. Note the account name and report the profile instead.",
            ["A reply could draw more attention to the profile.", "Leave the chat and report the account by name."]),
          hmm("Post a warning for everyone you know", "Warning friends helps, but the fake account stays up. Note the account name and report the profile too.",
            ["Some friends see the warning and some don't.", "The profile is still messaging people."]),
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Your turn to decide first: case 2",
        message: { from: "Unknown", text: "I'll write your English coursework for you, £40, no one will know." },
        options: [
          {
            label: "Pay", outcome: "retry", feedback: `${RETRY} Your school's rules say what help counts. Who could tell you?`,
            consequence: ["You could end up with someone else’s essay.", "Leave the offer and start from your notes."], repair: ESSAY_REPAIR,
          },
          ok("Report it, and ask a teacher what help is allowed", "Yes. The ask is money for work that should be yours. A teacher can say what help your school allows. Paid or shared payment details? Call your bank or payment provider now, or as soon as you can do that without risk if someone who watches your accounts frightens you. Haven’t paid? Don’t reply or buy it. Report the offer in the app or forward an ordinary scam text to 7726. If you used the work, keep your draft and tell your teacher now, even after submission.",
            ["The offer goes unanswered.", "You can ask about the assignment on your own terms."]),
          hmm("Ignore it and block the sender, then carry on with my coursework", "Ignoring and blocking are good starts. If you're unsure what help is allowed, a teacher can tell you.",
            ["The sender is blocked for now, but offers can come back.", "You can carry on with your own coursework."]),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Your turn to decide first: case 3",
        lead: "Your phone has had your sibling Sam saved as 07700 900462 for years. This message came from 07700 900462.",
        message: { from: "Sam · 07700 900462", text: "Can you pick up milk on the way home?" },
        options: [
          {
            label: "Reply normally", outcome: "next", feedback: "Yes. It fits what you know and asks for nothing private. You can reply, wait or check separately.",
            consequence: ["The milk makes it onto the shopping list.", "The errand is sorted."],
          },
          {
            label: "It's a scam", outcome: "stay", feedback: "This sounds like an ordinary errand. You can wait, reply or check separately. No photo is needed.",
            consequence: ["Someone might still be waiting for milk.", "Read the request again and look at what it asks."],
          },
          {
            label: "Ask Sam which shop and which milk", outcome: "fine", feedback: "That works. Sam says, “Any shop. Semi-skimmed, please.” You can sort out the errand without sharing a picture.",
            consequence: ["Sam replies with the details.", "You can get the milk."],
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
          hmm("Ask the driver to confirm the amount and show me the delivery note", "The driver can quote a price without knowing what Sol agreed.",
            ["The driver quotes a price but has no payment record.", "Check the order with the shop."]),
          no("Pay now, and write the amount down so I can show Sol later", "A note won’t get the cash back if the order was already paid for.",
            ["The shop might pay twice.", "Rewind and check the invoice before cash changes hands."], TILL_REPAIR),
          ok("Leave the cash in the till until I’ve checked", "You still have the cash. Now find out how this order should be paid for.",
            ["The till stays closed.", "You can check the delivery records before paying."]),
        ],
        followUp: "What if you’d already paid? If anyone is in danger, the fraud is happening at the shop now, or you think the suspect is still there or nearby, call 999 first. Otherwise, tell your manager straight away on the usual number, even if you have no receipt. Keep any receipt you have. Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen. In Scotland, also call 999 if the scam is happening right now. Elsewhere, for other ongoing scams, call 101. If you live in Scotland or it happened there, and it isn’t happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call the police on 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence, prevent a loss or recover money already sent. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud.police.uk or on 0300 123 2040.",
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
          no("Sol · 07700 900452", "We don’t know who would answer that number. Don’t reply or use redial. Hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Use a trusted number you found separately. No answer, or someone else might have that phone? Check face to face or ask another trusted person.",
            ["The caller repeats the demand for cash.", "End the call and use your usual work contact."]),
          hmm("Deli desk · 01632 960045", "Someone at the desk may not know what Sol arranged. Which number do you already have for Sol?",
            ["The desk says they haven’t seen the delivery note.", "Look for Sol in your contacts."]),
        ],
      },
      teachBack("Teach it back", "Explain to the adult why knowing a detail about you, like four card digits, doesn't prove who is calling. Then say what you check instead. You can use your notes.", [
        "Example: \"A caller can know a few details and still not be my bank. So I hang up and use a number I already have.\"",
        "Adult, ask one question: \"Who would you call first if money had already moved?\" Answer: the bank, on the number on the card or statement. If the suspicious caller rang your landline, use a different phone line. If you can’t, hang up and wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999. Call the bank now, or as soon as you can do that without risk if someone who watches your accounts frightens you.",
      ]),
      ifThen("Finish this plan. Say it, point, write or pass: \"If a call, text or voicemail asks me to move money, share a code or pay in a hurry, then I ...\"",
        "Example: \"If a call asks me to move money fast, then I hang up. If they rang my landline, I use a different phone line. If I can’t, I wait at least 15 minutes, then ring someone else whose voice I know, not the person the caller said they were, to check the line is clear. It only counts if they answer and I recognise them. I never wait to call 999. Then I call the number on my card.\""),
      makeCard(MISSION, [PRESSURE, ...FIRST_STEPS]),
    ],
  },
];
