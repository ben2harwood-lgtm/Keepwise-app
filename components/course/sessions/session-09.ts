import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 9: When you can't tell. Script: docs/content/course/session-09-when-you-cant-tell.md */
const HELP =
  "Any grown-up you trust counts, at home or not: a parent or carer, a teacher, a relative, a family friend, a club leader, or Childline (0800 1111). The list stays on your paper, and you choose whether to show it.";

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.adult,
    title: "The badge order",
    lead: "Your grown-up is about to reply. Neither of you knows who runs this chat. What do you say?",
    message: { from: "New badge group", text: "We missed you off the order. Send a picture of your club card and we’ll add you." },
    options: [
      ok("“Wait, can we get some help?”", "You can ask for help even if you don’t know who wrote it. The card stays put.",
        ["Your grown-up sits beside you.", "The card stays in its place."]),
      no("“Send the picture.”", "That gives someone you don’t know the details on your card.",
        ["Strangers could see the card details.", "Put the card away and ask for help."]),
      hmm("“Tell everyone it’s a trick.”", "You don’t know that. Who could help you work it out?",
        ["The club might hear a rumour.", "Hold off and ask who runs the group."]),
    ],
  },
  {
    kind: "contacts",
    ...help.contact,
    title: "Who could help with the order?",
    lead: "Pick someone your grown-up could call.",
    contacts: [
      hmm("Badge group helper (new chat)", "You’re still in the chat you weren’t sure about. Who do you already know?",
        ["The same group replies.", "Leave the chat and ask someone you know."]),
      ok("Club leader (already saved)", "The leader says, “I don’t know who set up that group. I’ll ask at the club.” You can leave the question open and keep the card private.",
        ["The leader listens to your question.", "You can wait while they find out."]),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.adult,
    title: "A week later",
    lead: "You and your grown-up have been looking for help with a broken bike. Your grown-up starts typing. What do you say?",
    message: { from: "A new name on the repair board", text: "I can collect the bike. Tell me when everyone will be out." },
    options: [
      hmm("“Ask them to send a picture of their van.”", "A picture won’t tell you who you’re talking to.",
        ["A van photo arrives with no name.", "Leave it and ask someone you know."]),
      ok("“Hold on, let’s ask someone together.”", "You don’t need to work this out alone. Your grown-up leaves the message unanswered.",
        ["Your grown-up pauses too.", "You can decide together who to ask."]),
      no("“Tell them when we’re out.”", "That would tell a stranger when nobody’s home.",
        ["Someone could learn when the house is empty.", "Keep the plans private and ask for help."]),
    ],
  },
  {
    kind: "contacts",
    ...help.contact,
    title: "Who can help you decide?",
    lead: "Choose where your grown-up asks about the offer.",
    contacts: [
      ok("Auntie Sal at the bike workshop (already saved)", "Sal says, “I can’t tell who wrote it either. Let’s ask at the workshop together.” Nobody needs to give out the family’s plans.",
        ["Sal makes time to listen.", "You can leave the offer unanswered."]),
      hmm("Repair helper (number under the offer)", "That takes you back to the same offer. Who else could you ask?",
        ["The same offer comes back.", "Leave it unanswered and ask someone outside it."]),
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
        ...help.adult,
        title: "1. In a game",
        message: { from: "A name you don't know", text: "Want to be friends? I can give you free coins." },
        options: [
          ok("Ask a grown-up", "Yes. A stranger offering free things is a good time to ask.",
            ["Your grown-up looks at the offer with you.", "The invitation can wait."]),
          no("Do it", "Free coins from a stranger is the ask.",
            ["A stranger could start chatting to you.", "Leave the invite alone and get help."]),
          hmm("Ignore it", "Ignoring is OK too. Asking a grown-up is even better.",
            ["The offer might pop up again.", "Show a grown-up what you saw."]),
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "2. A pop-up",
        message: { from: "Pop-up", text: "You won a tablet! Tap to claim." },
        options: [
          ok("Ignore it, or ask", "Yes. Don't tap it.",
            ["The pop-up gets no reply.", "You can show a grown-up what appeared."]),
          no("Tap to claim", "Prizes you didn't enter for are the trick.",
            ["A new page might open.", "Step away and tell a grown-up."]),
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "3. Grandma's usual number",
        message: { from: "Grandma (saved)", text: "I'm outside, my doorbell's broken!" },
        options: [
          ok("A grown-up goes to the door", "Yes. It's real, and a grown-up goes.",
            ["Grandma gets a welcome.", "Your grown-up takes care of the door."]),
          hmm("Ignore it", "It's Grandma's usual number and she's asking for nothing risky. Rejecting everything has a cost too.",
            ["Grandma might be left waiting.", "Show your grown-up her message."]),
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
      {
        kind: "choice",
        ...help.adult,
        title: "The last bus",
        lead: "Your team is travelling home after a tournament. Two different pick-up times are going round. What do you do?",
        message: { from: "New travel chat", text: "The bus is leaving early. Come round to the side gate on your own and we’ll tick you off." },
        options: [
          ok("Stay with the team and ask for help", "You don’t have to work out who wrote it on your own.",
            ["You stay together in the hall.", "Someone can help check the journey home."]),
          no("Go to the side gate to see who’s there", "That would separate you from the group before anyone knows where you are.",
            ["You could lose sight of the team.", "Stay in the hall and ask for help."]),
          hmm("Ask the chat to vote on the time", "A vote can’t confirm the travel plan.",
            ["A popular guess might leave someone behind.", "Stay together and check with the manager."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who knows the plan?",
        lead: "Which contact can help you settle this while you stay with the group?",
        contacts: [
          hmm("Number in the new chat", "That only reaches someone in the chat you’re unsure about.",
            ["You reach the same unknown group.", "Leave the chat and try your team contact."]),
          ok("Team manager (already saved)", "The manager says, “Stay together in the hall. I’ll come in and take everyone to the bus.” Show the manager the message when they arrive.",
            ["The manager hears what happened.", "You can show the message when you meet."]),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "1. A parent's saved number",
        message: { from: "Parent (saved)", text: "Running late, back by 6. Pasta's in the fridge." },
        options: [
          ok("Reply normally", "Yes. Usual number, and it asks nothing risky. If a usual number asked you to go somewhere, meet someone or change who collects you, you'd still check by calling.",
            ["Someone at home knows you got the supper plan.", "Any travel change can wait for a call."]),
          hmm("It's a scam", "It asks nothing risky. Rejecting everything has a cost.",
            ["Your family might wonder if you saw the plan.", "Read the supper message again."]),
        ],
      },
      {
        kind: "choice",
        ...help.adult,
        title: "2. An unknown number",
        message: { from: "Unknown", text: "Is this Sam? I found your phone case at the park, what's your address so I can drop it round?" },
        options: [
          no("Send the address", "The ask is where you live.",
            ["A stranger could learn where you live.", "Keep the address private and ask for help."]),
          ok("Don't give the address; ask an adult", "Yes. The ask is where you live.",
            ["Your address stays private.", "You can work out what to do together."]),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "3. A classmate's account",
        message: { from: "Classmate", text: "Vote for me in the school council, link here (the link goes to the school's real site)." },
        options: [
          ok("Fine to look", "Yes. Known account, and the link goes to the real site.",
            ["The school page opens.", "You can read about the vote."]),
          hmm("Block them", "It's a known account and the school's real site.",
            ["You might miss a chance to vote.", "Look for the invitation on the school page."]),
        ],
      },
      {
        kind: "choice",
        ...help.login,
        title: "4. A friend's account, odd wording",
        message: { from: "Friend's account", text: "can u lend me ur login for the game, just for today" },
        options: [
          no("Send the login", "Login is the ask.",
            ["Someone else could use your account.", "Offer help without handing over your login."]),
          ok("Can't tell: ask the friend in person", "Yes. Login is the ask.",
            ["Your login stays private.", "You have a question ready for your friend."]),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "5. A deadline",
        message: { from: "Unknown", text: "Your Wi-Fi will stop at midnight. Reply YES to keep it." },
        options: [
          no("Reply YES", "Deadline and an ask.",
            ["The sender could get a reply from your number.", "Leave the text and ask an adult."]),
          ok("Can't tell: ask an adult, and check the provider's app", "Yes. Deadline and an ask.",
            ["The reply stays unsent.", "You can look for the notice together."]),
        ],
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
      {
        kind: "choice",
        ...help.check,
        title: "A week later",
        lead: "You sent a short story to the school magazine. An account you don’t recognise knows the title. What do you do?",
        message: { from: "Page proofs account", text: "We’ve put your story on page six. Can you confirm the pen name you want under it?" },
        options: [
          hmm("Tell the group someone stole my story", "The magazine team might have sent this. You don’t know yet.",
            ["An accusation could spread through the group.", "Pause and check the byline with the team."]),
          ok("Wait and ask someone on the magazine team", "You can check who’s working on the page before replying.",
            ["Your story keeps its pen name for now.", "You can ask who edits the page."]),
          hmm("Send my full name so there’s no mix-up", "You chose a pen name. You don’t need to share more.",
            ["Your real name might appear in print.", "Leave it out and check with the teacher."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who’s editing page six?",
        lead: "Where do you ask about the proof?",
        contacts: [
          ok("Magazine teacher (already saved)", "The teacher confirms the account belongs to the editor and shows you page six. You give the teacher just your chosen pen name.",
            ["The teacher checks the page and editor.", "You can discuss which name to print."]),
          hmm("Contact in the account bio", "The account you’re checking supplied those details.",
            ["The same account asks for your details.", "Leave it and contact the magazine through school."]),
        ],
      },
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
      {
        kind: "choice",
        ...help.check,
        title: "The spare key",
        lead: "You’re finishing a paid pet-sitting job. The owner is away and you’ve had two different instructions for returning the key. What do you do?",
        message: { from: "Message signed “the neighbour”", text: "I’ve come to collect the flat key. The owner said to leave it under the planter if I miss you." },
        options: [
          hmm("Ask what the cat is called", "Knowing a pet’s name doesn’t establish permission to collect a key.",
            ["The neighbour might know the cat’s name too.", "Keep the key and ask the owner directly."]),
          no("Put the key under the planter", "Anyone who knows the spot could pick it up.",
            ["Someone unexpected could collect the key.", "Keep it with you until the owner confirms the plan."]),
          ok("Keep the key with me and ask the owner", "You can wait for clear instructions before handing over access.",
            ["The key stays in your pocket.", "You can check whether the handover changed."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Who can authorise a handover?",
        lead: "Which number do you choose?",
        contacts: [
          ok("Flat owner (already saved)", "The owner says, “I haven’t arranged a collection. Keep the key for our usual handover tomorrow.” Follow that plan and leave the message unanswered.",
            ["The owner picks up.", "You can ask about the collection yourself."]),
          hmm("Owner’s number supplied by the neighbour", "The person asking for the key picked that number.",
            ["Someone else could confirm the neighbour’s story.", "Use your own contact for the owner."]),
        ],
      },
      {
        kind: "choice",
        ...help.login,
        title: "A younger sibling asks you",
        message: { from: "Younger sibling", text: "Someone in my game says they're from the game and need my password to give me a prize." },
        options: [
          no("\"Go on then, it's a prize\"", "The ask is a password.",
            ["Someone could use your sibling’s account.", "Keep the password private and check together."]),
          hmm("\"It's a scam, ignore it\"", "Close, but help them check rather than just giving a verdict.",
            ["Your sibling might still wonder about the prize.", "Offer to look at the game’s help together."]),
          ok("\"Let's not send it. Real games don't ask for passwords. Let's check in the game's own help together.\"", "Yes.",
            ["Your sibling keeps the password private.", "You can read the help page side by side."]),
        ],
      },
      {
        kind: "choice",
        ...help.app,
        title: "A grandparent asks you",
        message: { from: "Grandparent", text: "My bank texted, I need to confirm my details with this link." },
        options: [
          no("\"Just do what it says\"", "The link came from the message.",
            ["The details could go straight to the sender.", "Leave it closed and help find the card."]),
          ok("\"Let's not tap it. Let's call the number on the back of your card together.\"", "Yes. A number you already have.",
            ["Your grandparent finds the card.", "They can lead the call with you beside them."]),
        ],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "The adult asks you",
        message: { from: "Adult", text: "This one's from my work email, it's just the usual payslip notice." },
        options: [
          ok("\"That looks normal. If you're unsure, open payroll the way you usually do, not from the email.\"", "Yes. It's genuine, and that's still a good habit.",
            ["The notice needs no reply.", "You can check the payslip through the usual route."]),
          hmm("\"It's definitely a scam\"", "Nothing here asks for anything risky. Rejecting everything has a cost.",
            ["A routine update could be missed.", "Check what the notice actually asks for."]),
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
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You’ve paid a deposit for a daytime course. You’d prefer evenings, but your new shift clashes with the first evening class. What do you decide?",
        message: { from: "Workshop waiting list", text: "A place has opened up on the evening course. We can move your deposit if you let us know today." },
        options: [
          ok("Keep my booking while I ask about the offer", "You can find out what’s available before giving up a place or changing shifts.",
            ["Your place stays booked.", "You can compare the offer with your work rota."]),
          hmm("Cancel my shift straight away", "You could lose a shift before you know whether the switch is possible.",
            ["You could lose a shift before the place is confirmed.", "Keep the shift while you check."]),
          hmm("Dismiss it because I don’t know the sender", "You did ask about evenings. There’s a way to settle this.",
            ["A useful place might go to someone else.", "Check with the centre before deciding."]),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Can the deposit move?",
        lead: "Who can check your booking and the waiting list?",
        contacts: [
          hmm("Enquiries number in the offer", "That puts you back in touch with the sender you’re unsure of.",
            ["The same offer comes back without a booking record.", "Try the centre independently."]),
          ok("Training centre bookings (already saved)", "Bookings confirms the evening place is yours if you want it and the deposit transfers in full. Check your rota and decide with the centre whether to switch.",
            ["The centre checks the booking.", "You can weigh up the new time against your shift."]),
        ],
      },
      {
        kind: "end",
        title: "When someone asks me",
        body: ["I say: \"Let's check together.\""],
      },
    ],
  },
];
