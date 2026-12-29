import { DETAILS_REPAIR, GAME_DETAILS_REPAIR, LOGIN_LENT, LOGIN_YOUNG, MONEY_YOUNG, MUM_CODE_REPAIR } from "./recovery";
import { fine, hmm, ok, type Option, type Step } from "./types";

// A risky choice is a rewind, not a "reasonable but incomplete" one.
const retry = (label: string, feedback: string, repair?: string): Option => ({ label, outcome: "retry", feedback, ...(repair ? { repair } : {}) });

type Case = Extract<Step, { kind: "choice" }>;
export type MixedReview = { title: string; cases: Case[] };

function scene(title: string, from: string, text: string, ...options: Option[]): Case {
  return { kind: "choice", title, message: { from, text }, options };
}

// Short replays from the decision table. Each stands alone, including the evidence
// that would otherwise come from a follow-up step. All age routes can play together.
// Every case has three options. The right one is not always the longest or in the same place.
const rounds: Record<number, Case[]> = {
  3: [
    // 1A.6
    scene("A birthday wish", "Auntie Jo", "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo.",
      fine("Check with Jo another way first", "That works. You can check another way, or just say thanks. The wish doesn’t ask for anything."),
      ok("Say thanks", "This looks like a birthday wish. It asks for nothing. You can say thanks, check another way, leave it unanswered, or block contact that makes you uncomfortable."),
      fine("Block Jo", "It’s OK to block someone you don’t want to hear from. You don’t have to say why. Jo hasn’t asked you for anything.")),
    // 3A.7 — a cropped photo of the notebook, before the later image lessons.
    scene("The garden headline", "Garden group", "Every seed in the garden grew! The photo shows one line of the notebook, “Every bean in the blue pot grew.” The other rows are cut off.",
      ok("Write about the blue pot only", "The photo cuts off the other rows. We can say that every bean in the blue pot grew."),
      hmm("Use the headline for the whole garden", "Look at the edge of the photo. Which pot can you read about?"),
      hmm("Say most of the garden grew", "“Most” is a guess. The photo shows one line about the blue pot. What can you say from that line?")),
    // 1A.5
    scene("The bus home", "Unknown number", "Mum, my phone broke. Can you send money for the bus? Don’t ring.",
      hmm("Ask the new number if it’s really them", "The same person could say yes. Which number did Mum have yesterday?"),
      retry("Send a small amount for the bus", "In this story, the money could go to someone else. Which number did Mum have yesterday, and what could Mum ask there?", MONEY_YOUNG),
      ok("Ask Mum to call the number she had", "Mum can check on the number she already had before sending anything. If nobody answers, or someone else may have the phone, she can ask school or another trusted person. Don’t pay while you check.")),
    // 1B.6
    scene("Sunday plans", "Gran in the usual chat", "Can you help with the photo app when we’re next together?",
      fine("Refuse because she mentioned an app", "You can say no. Mentioning an app doesn’t mean something is wrong. Gran is asking for help when you’re next together. She can sign in herself."),
      ok("Tell Gran when I can help", "You can offer help or leave the message for later. Gran signs in herself and hasn’t asked for any account details."),
      hmm("Ask for her photo-app password first", "You don’t need it to help with the app together. Gran can sign in herself.")),
    // 1A.1
    scene("A surprise", "Grandma on a new phone", "Quick, read me the sign-in code on Mum’s phone before it goes. Keep it a secret!",
      ok("Keep it private and tell a trusted adult", "The code stays private. Tell Mum, or another adult you trust. Mum can ask Grandma on the number she already had, from her contacts."),
      retry("Read out the code before it goes", "Someone could use that code to sign in. How could Mum reach Grandma another way?", MUM_CODE_REPAIR),
      retry("Read out only the first three digits, then stop", "Keep every digit private. How can Mum check another way?", MUM_CODE_REPAIR)),
  ],
  6: [
    // 4B.8
    scene("A new character", "A game you’ve just opened", "Tell us your full name, birthday and school to make your character.",
      retry("Fill in every box so the character saves", "That would give away where you go to school. What could you leave out?", GAME_DETAILS_REPAIR),
      hmm("Ask the game why it wants those details", "Check the game’s explanation with an adult. Leave unnecessary details out, and try a nickname."),
      ok("Skip those boxes and try a nickname", "Use a nickname for the character and leave your personal details out. If the game is checking your age, stop and ask an adult. Never invent a birthday.")),
    // 3A.6
    scene("Sports day", "School newsletter", "Sports day is on Friday. Your school calendar says Friday too.",
      ok("Keep Friday in the diary", "Your school calendar and newsletter both say Friday. You can keep Friday in your diary. It’s fine to ask the school again."),
      hmm("Cross Friday out", "Read both dates aloud. Do they match?"),
      fine("Ask the school office to confirm Friday", "That works. It’s fine to ask the school again. The newsletter and the school calendar both say Friday.")),
    // 1B.7
    scene("The missing music", "Voice note from Nell", "I’ve lost my music. Send me your login so I can print it before lunch!",
      retry("Lend Nell my login until lunch", "That would let someone use your account. How else could you help with the music?", LOGIN_LENT),
      ok("Keep my login private and ring Nell", "You can ring Nell on her saved number and help her find the music without giving anyone your login."),
      hmm("Tell Nell to ask the teacher for a new login", "That could help later. Right now you can ring Nell on her saved number and help her find the music.")),
    // 5A.9
    scene("Music practice", "Your practice partner", "Our teacher said we can quiz each other. Can you ask me to name an instrument?",
      hmm("Say no to any help with schoolwork", "Who would be doing the remembering if you asked the question?"),
      hmm("Show my partner the instrument names before asking", "That gives away the answers before they try to remember. Ask your partner to name an instrument first and give them time to remember. You can check the answer together afterwards."),
      ok("Ask a question and let them answer", "Your partner gets to remember the name. That’s the practice your teacher agreed to.")),
    // 6A.2
    scene("The pond picture", "Club chat", "Three white foxes by the pond! Put this photo by Noor on the wildlife wall.",
      hmm("Put it up as a photo of three foxes", "The same fox could appear more than once. Who made the picture?"),
      ok("Wait and call Noor", "Noor says she copied one fox to make a puzzle. Ask first. If we can show it, add a label saying how it was made."),
      hmm("Put it up and add “maybe edited”", "A label helps, but you’d still be showing it before you know how it was made. Ask Noor first.")),
  ],
  9: [
    // 8B.8
    scene("A game message", "Account warning", "Your account will close in an hour. Sign in through this link to appeal.",
      retry("Follow the link before the hour is up", "The message would choose where you sign in. How do you usually open the game?", LOGIN_YOUNG),
      hmm("Ask a friend whether they got the same message", "A friend can’t tell you what your account says. Open the game the way you usually do, with an adult."),
      ok("Leave the link and open the game as usual", "You can look for a warning inside the game, with an adult, without using the link.")),
    // 1C.8
    scene("On the way home", "Your sibling on their usual number", "Can you pick up milk on the way home?",
      ok("Reply about the milk", "If this fits the journey and spending already agreed with your adult, you can reply about the milk or wait. If it would mean going somewhere else or changing the plan, check with a trusted adult first."),
      hmm("Block the number", "Look at the request again. What would you be giving away by saying yes or no?"),
      fine("Ask them to ring instead", "That works. It asks for nothing private, so you can reply, wait or check separately. If it would change the plan, check with a trusted adult first.")),
    // 7A.4–5
    scene("The park picture", "Town chat", "The park is flooded today! The photo matches one in a newspaper from three years ago.",
      hmm("Share it as news about today", "When did the paper print this picture?"),
      hmm("Share it with a note that it might be old", "A note helps, but the newspaper shows the picture is at least three years old. Look for a current update first."),
      ok("Leave the post unshared for now", "An old photo can show a real flood. It can’t tell you what the park looks like today, so look for a current update.")),
    // 9B.4
    scene("Lost and found", "A number you don’t know", "I found your phone case at the park. What’s your address so I can drop it round?",
      ok("Keep my address private", "You can ask a trusted adult for help getting the case back without telling a stranger where you live."),
      retry("Send my address to get it back", "That would tell a stranger where you live. Who could help instead?", DETAILS_REPAIR),
      hmm("Wait and see if they message again", "Waiting is fine, but you may still want the case. A trusted adult can help you without anyone being told where you live.")),
    // 8A.5
    scene("Tonight’s training", "Football club", "Football cancelled tonight. The hall is flooded. Updates on the club website as usual.",
      hmm("Dismiss it because it sounds urgent", "The news is for tonight. Does it ask you to send anything in a rush?"),
      ok("Take note and check the usual club site", "The club has changed a plan. There’s nothing to send and no new link to follow."),
      hmm("Reply to ask which hall is flooded today", "That’s a fair question, but nothing here asks for a reply. The club’s usual site will say more.")),
  ],
};

export function mixedReview(number: number): MixedReview | undefined {
  if (!(process.env.COURSE_MIXED_REVIEW === "1" || process.env.NEXT_PUBLIC_COURSE_FULL === "1") || !rounds[number]) return;
  return { title: "Try five mixed cases", cases: rounds[number] };
}
