import { ok, type Message, type Option, type Step } from "./types";

type Card = Extract<Step, { kind: "choice" }> & { message: Message };

function card(from: string, text: string, first: Option, second: Option): Card {
  return { kind: "choice", title: "What would you do?", message: { from, text }, options: [first, second] };
}

// These mistakes include missed genuine messages. No presumption that the sender meant to trick anyone.
function retry(label: string, feedback: string): Option {
  return { label, outcome: "retry", feedback };
}

// Shared family practice for sessions 2–9. Each pair follows the error and repair in the decision table.
const pools: Record<string, [Card, Card, Card]> = {
  "ai-writes-it-doesnt-know": [
    card("Costume helper bot", "The first moon cloak was made of silk. Add that to the museum label. It’s in sewing book six.",
      retry("Add silk to the label", "The book number sounds precise. Can you find the page that names the cloth?"),
      ok("Leave a gap and check the sewing book", "The maker wrote ‘silver paper’. Use those words and name the book.")),
    card("Den club host", "An AI says our den holds nine people. Can you invite that many?",
      ok("Ask the host to check the den sign first", "The sign says six. Count the host too before you invite anyone."),
      retry("Ask the same AI to count again", "It could repeat the number. Where could the host see the limit?")),
    card("Sound hunt organiser", "A chatbot says the tapping on our recording is a spoon on glass. Put that on the answer sheet?",
      retry("Cross it out because it sounds odd", "An unusual sound could be real. Who made the recording?"),
      ok("Ask the person who recorded it to check their notes", "Their notes say spoon on glass. Keep the answer and say where you checked.")),
  ],
  "a-source-can-exist": [
    card("Lantern maker", "Tell the group that all lanterns come with string. The pack says ‘String included with round lanterns’.",
      ok("Say the round ones come with string", "That matches the pack. Leave the other shapes open until you can check."),
      retry("Say every shape comes with string", "Someone could turn up without string. Which shape did the pack name?")),
    card("Bowling partner", "Please put us down for two free games each. The ticket says ‘Two free games per pair’.",
      retry("Book two each", "That would use four games. Who shares the two on the ticket?"),
      ok("Share the two games between us", "‘Per pair’ covers both players together. You can have one each.")),
    card("Book cart volunteer", "Can you add a stop at Birch Lane to our map? The current route sheet says ‘Birch Lane after the pond’.",
      retry("Leave the stop off just in case", "Readers could miss the cart. What comes after the pond on the sheet?"),
      ok("Add Birch Lane after the pond", "Both the stop and its place on the route match the sheet.")),
  ],
  "what-never-goes-in": [
    card("Garden club friend", "Can you ask an AI to design a scarecrow? Send it our garden photo with the house number and street sign.",
      retry("Use the whole photo", "The signs could show where you live. Which colours could you describe instead?"),
      ok("Describe a straw hat and a red scarf", "The design has a starting point. The street and house stay private.")),
    card("Dance partner", "Feed our sign-up sheet to a bot so it can pick a name for our dance.",
      ok("Give it just the theme, dancing in rain", "The theme is enough for ideas. Everyone’s contact details stay on the sheet."),
      retry("Send the sheet without the heading", "The rows still have details about people. What is the dance about?")),
    card("Crossword writer", "Ask for clues for these words only. Pebble, shell, wave.",
      ok("Use just those three words", "They describe a beach. There is no need to add anyone’s details."),
      retry("Drop the puzzle because the words came from a friend", "Do the words tell anyone who your friend is? Try reading just the list.")),
  ],
  "ai-and-schoolwork": [
    card("Science partner", "Our teacher allows AI for a word list. Get it to write up what happened to our ice cubes too?",
      ok("Use the list and explain what I saw myself", "Pick one word from the list. Say what changed in your tray."),
      retry("Hand in the bot’s report", "The report might describe a different tray. What did your teacher allow?")),
    card("Reading buddy", "Can we get a bot to finish our book review? I missed what the teacher said about AI.",
      retry("Copy a review and swap the last word", "Most of the review would still be someone else’s work. Who can explain the task?"),
      ok("Ask the teacher first and give my own view", "While you wait, think of a scene you liked and say why.")),
    card("Language tutor", "For this practice you can use AI to ask questions. Try naming the things in a kitchen.",
      retry("Ask for the questions and read out the answers it gives", "That skips remembering the words. What could you cover up?"),
      ok("Ask for one question at a time and answer myself", "You get to practise finding each word. Check it in your class list afterwards.")),
  ],
  "real-changed-or-cant-tell-yet": [
    card("Sky scrapbook editor", "This picture shows a cloud shaped like a violin. Can we file it as a real cloud? Nobody knows who took it.",
      retry("File it as real because the light looks right", "Light alone cannot tell us how the picture was made. Who might have the original?"),
      ok("Leave it undecided and look for the maker", "Keep the picture out of the real cloud section while its story is missing.")),
    card("Model railway builder", "I added steam to this picture on my tablet. Can you label it for the show?",
      ok("Label it as a model with steam added", "The label explains the change and visitors can still enjoy the picture."),
      retry("Call it a working steam engine", "Visitors might expect real steam. Which part did the builder add?")),
    card("Nature diary group", "Can we include this pink leaf? Our gardener took the photo and showed us the same leaf on the tree.",
      ok("Include it and credit the gardener", "You have the photographer’s account and the leaf to compare it with."),
      retry("Reject it because the colour looks strange", "You might lose a real example. What did you see on the tree?")),
  ],
  "who-posted-it-first": [
    card("Skate group chat", "Pass this round, the ramp is being painted today! I found a copy of the notice with the date cut off.",
      ok("Find the park’s original notice and check the date", "The work finished last month. Leave today’s plans alone."),
      retry("Warn everyone to stay away today", "They might miss a session. When did the park first put up the notice?")),
    card("Beach art page", "Add this sand castle to our local gallery. The caption says ‘built here’ but the video starts halfway through.",
      retry("Use the new caption as the place", "‘Here’ depends on who posted it. Where was the first film made?"),
      ok("Check the opening of the first film", "The opening names a different beach. Leave it out of the local gallery.")),
    card("Neighbourhood singers", "Please move our song sheet to the new time. Today’s rehearsal is earlier, says a shared picture.",
      retry("Ignore it because shared pictures can be old", "You could miss the start. Who put up the first notice?"),
      ok("Check the choir’s own dated notice", "It names today’s group and the earlier start. Update the sheet.")),
  ],
  "the-code-on-your-phone": [
    card("Puzzle room host", "Read me the sign-in code that just arrived so I can unlock a bonus clue.",
      retry("Read the code for the clue", "Someone could use it to sign in. How could an adult reach the venue another way?"),
      ok("Keep the code private and ask an adult to call the saved desk number", "The desk gives clues in the room. Leave the message alone.")),
    card("Seed library desk", "Your seed box is waiting. Follow this link and pay a holding fee before we give it away.",
      ok("Leave the link alone and check with the librarian in person", "The librarian finds your box on the shelf. There is no fee for it."),
      retry("Use the link because the box sounds familiar", "The sender picked the payment page. Where do you usually collect your seeds?")),
    card("Chess club notice", "Put a pencil in your bag for tonight. The same reminder is on the usual club board.",
      ok("Pack a pencil without replying", "The board matches. You can act on the reminder without sending anything."),
      retry("Miss chess because the message says tonight", "A time alone needn’t stop you going. What does the notice ask you to send?")),
  ],
  "when-you-cant-tell": [
    card("New choir account", "I’m making a surprise film. Send me a clip of your group singing after practice.",
      ok("Keep the clip and ask a trusted adult to check with the choir leader", "The leader is unsure too. Leave the clip where it is while they check."),
      retry("Send a short clip to find out who replies", "Even a short clip could identify friends. Who could help you check first?")),
    card("Tabletop game guest", "Let me into your private game room. I know someone on your team.",
      retry("Let them in for one round", "They could see the private chat. Who on your team could help you check?"),
      ok("Leave the invite waiting and ask the team leader in person", "The leader can ask the group. You can wait even if nobody knows yet.")),
    card("Unknown craft helper", "Can you leave the club’s fabric box by the back door for me to pick up?",
      retry("Leave half the fabric out", "Some of the cloth could still go missing. Who looks after the box?"),
      ok("Keep the box inside and ask an adult to call the usual organiser", "The organiser hasn’t arranged a collection. Keep the box for the next meeting.")),
  ],
};

// Server pages pass only the current session’s cards. No public client flag or new route.
export function returnPracticeEnabled() {
  return process.env.KEEPWISE_COURSE_TRY_ANOTHER === "1";
}

export function returnCardsFor(id: string) {
  if (!returnPracticeEnabled() || !Object.prototype.hasOwnProperty.call(pools, id)) return undefined;
  return pools[id];
}
