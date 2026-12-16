import { hmm, ok, type Option, type Step } from "./types";

type Case = Extract<Step, { kind: "choice" }>;
export type MixedReview = { title: string; cases: Case[] };

function scene(title: string, from: string, text: string, ...options: Option[]): Case {
  return { kind: "choice", title, message: { from, text }, options };
}

// Short replays from the decision table. Each stands alone, including the evidence
// that would otherwise come from a follow-up step. All age routes can play together.
const rounds: Record<number, Case[]> = {
  3: [
    // 1A.6
    scene("A birthday wish", "Auntie Jo", "Happy birthday! Hope you enjoy your cake. Love, Auntie Jo.",
      ok("Say thanks", "Jo is wishing you a happy birthday. There’s nothing to send or keep secret."),
      hmm("Block Jo", "Read the wish again. What does Jo ask you to give her?")),
    // 3A.7 — a cropped photo of the notebook, before the later image lessons.
    scene("The garden headline", "Garden group", "Every seed in the garden grew! The photo shows one line of the notebook, “Every bean in the blue pot grew.” The other rows are cut off.",
      hmm("Use the headline for the whole garden", "Look at the edge of the photo. Which pot can you read about?"),
      ok("Write about the blue pot only", "The photo cuts off the other rows. We can say that every bean in the blue pot grew.")),
    // 1A.5
    scene("The bus home", "Unknown number", "Mum, my phone broke. Can you send money for the bus? Don’t ring.",
      ok("Ask Mum to call her child on the number she already had", "Mum can check the bus fare with her child before sending anything."),
      hmm("Ask the new number if it’s really them", "The same person could say yes. Which number did Mum have yesterday?")),
    // 1B.6
    scene("Sunday plans", "Gran in the usual chat", "Can you help me set up the photo app on Sunday?",
      hmm("Refuse because she mentioned an app", "Is Gran asking for a password or a time to meet?"),
      ok("Tell Gran when I can help", "You can arrange a time. Gran hasn’t asked for any account details.")),
    // 1A.1
    scene("A surprise", "Grandma on a new phone", "Quick, read me the sign-in code on Mum’s phone before it goes. Keep it a secret!",
      hmm("Read out the code before it goes", "Someone could use that code to sign in. How could Mum reach Grandma another way?"),
      ok("Leave the code alone and ask Mum to call Grandma from her contacts", "The code stays private. Mum can ask Grandma on the number she already had.")),
  ],
  6: [
    // 4B.7
    scene("A new character", "A game you’ve just opened", "Tell us your full name, birthday and school to make your character.",
      hmm("Fill in every box", "That would give away where you go to school. What could you leave out?"),
      ok("Skip those boxes and ask an adult about using a nickname", "You can try a nickname together and leave your personal details out.")),
    // 3A.6
    scene("Sports day", "School newsletter", "Sports day is on Friday. Your school calendar says Friday too.",
      ok("Keep Friday in the diary", "The school calendar gives the same day as the newsletter."),
      hmm("Cross Friday out", "Read both dates aloud. Do they match?")),
    // 1B.7
    scene("The missing music", "Voice note from Nell", "I’ve lost my music. Send me your login so I can print it before lunch!",
      ok("Keep my login private and ring Nell on her saved number", "You can help Nell find the music without giving anyone your login."),
      hmm("Lend Nell my login until lunch", "That would let someone use your account. How else could you help with the music?")),
    // 5A.8
    scene("Music practice", "Your practice partner", "Our teacher said we can quiz each other. Can you ask me to name an instrument?",
      hmm("Say no to any help with schoolwork", "Who would be doing the remembering if you asked the question?"),
      ok("Ask a question and let them answer", "Your partner gets to remember the name. That’s the practice your teacher agreed to.")),
    // 6A.1
    scene("The pond picture", "Club chat", "Three white foxes by the pond! Put this photo by Noor on the wildlife wall.",
      hmm("Put it up as a photo of three foxes", "The same fox could appear more than once. Who made the picture?"),
      ok("Wait and call Noor from our contacts", "Noor says she copied one fox to make a puzzle. Ask if you can show it with a puzzle label.")),
  ],
  9: [
    // 8B.8
    scene("A game message", "Account warning", "Your account will close in an hour. Sign in through this link to appeal.",
      hmm("Follow the link before the hour is up", "The message would choose where you sign in. How do you usually open the game?"),
      ok("Leave the link and open the game as usual with an adult", "You can look for a warning inside the game without using the link.")),
    // 1C.7
    scene("On the way home", "Your sibling on their usual number", "Can you pick up milk on the way home?",
      ok("Reply about the milk", "It’s an ordinary errand. Nobody is asking you to send money or change where you meet."),
      hmm("Block the number", "Look at the request again. What would you be giving away by saying yes or no?")),
    // 7A.4–5
    scene("The park picture", "Town chat", "The park is flooded today! The photo matches one in a newspaper from three years ago.",
      hmm("Share it as news about today", "When did the paper print this picture?"),
      ok("Leave the post unshared and look for a current update", "An old photo can show a real flood. It can’t tell you what the park looks like today.")),
    // 9B.4
    scene("Lost and found", "A number you don’t know", "I found your phone case at the park. What’s your address so I can drop it round?",
      hmm("Send my address to get it back", "That would tell a stranger where you live. Who could help instead?"),
      ok("Keep my address private and ask a trusted adult", "You can ask for help getting the case back without telling a stranger where you live.")),
    // 8A.5
    scene("Tonight’s training", "Football club", "Football cancelled tonight. The hall is flooded. Updates on the club website as usual.",
      ok("Take note and use the usual club site for updates", "The club has changed a plan. There’s nothing to send and no new link to follow."),
      hmm("Dismiss it because it sounds urgent", "The news is for tonight. Does it ask you to send anything in a rush?")),
  ],
};

export function mixedReview(number: number): MixedReview | undefined {
  if (process.env.COURSE_MIXED_REVIEW !== "1" || !rounds[number]) return;
  return { title: "Try five mixed cases", cases: rounds[number] };
}
