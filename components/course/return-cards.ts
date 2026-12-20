import { TOOL_CHECK } from "./recovery";
import { sevenDayEnabled } from "./returns";
import { hmm, ok, type Message, type Option, type Step } from "./types";

type Card = Extract<Step, { kind: "choice" }> & { message: Message };

function card(from: string, text: string, ...options: Option[]): Card {
  return { kind: "choice", title: "What would you do?", message: { from, text }, options };
}

// These mistakes include missed genuine messages. No presumption that the sender meant to trick anyone.
function retry(label: string, feedback: string): Option {
  return { label, outcome: "retry", feedback };
}

// Shared family practice for sessions 2–9. Each pair follows the error and repair in the decision table.
const pools: Record<string, [Card, Card, Card]> = {
  "ai-writes-it-doesnt-know": [
    card("Costume helper bot", "The first moon cloak was made of silk. Add that to the museum label. It’s in sewing book six.",
      ok("Leave a gap and check the sewing book", "The maker wrote ‘silver paper’. Use those words and name the book."),
      retry("Add silk to the label", "The book number sounds precise. Can you find the page that names the cloth?"),
      hmm("Add silk and note on the label that a bot said it", "Saying where it came from is honest, but the label would still show a claim nobody checked. Can you find the page that names the cloth?")),
    card("Den club host", "An AI says our den holds nine people. Can you invite that many?",
      hmm("Invite eight, just under what the AI said", "Eight is still based on what the AI said, and nobody has checked it. Where could the host see the limit?"),
      ok("Ask the host to check the den sign first", "The sign says six. Count the host too before you invite anyone."),
      retry("Ask the same AI to count again", "It could repeat the number. Where could the host see the limit?")),
    card("Sound hunt organiser", "A chatbot says the tapping on our recording is a spoon on glass. Put that on the answer sheet?",
      retry("Cross it out because it sounds odd", "An unusual sound could be real. Who made the recording?"),
      hmm("Put it on the sheet and write ‘a chatbot thinks so’ next to it", "That is honest about the source, but the sheet would still hold a guess. Who made the recording?"),
      ok("Ask the person who recorded it to check their notes", "Their notes say spoon on glass. Keep the answer and say where you checked.")),
  ],
  "a-source-can-exist": [
    card("Lantern maker", "Tell the group that all lanterns come with string. The pack says ‘String included with round lanterns’.",
      hmm("Say lanterns come with string and add ‘ask for details’", "Asking can help, but the group would still hear a promise the pack doesn’t make. Which shape did the pack name?"),
      ok("Say the round ones come with string", "That matches the pack. Leave the other shapes open until you can check."),
      retry("Say every shape comes with string", "Someone could turn up without string. Which shape did the pack name?")),
    card("Bowling partner", "Please put us down for two free games each. The ticket says ‘Two free games per pair’. It covers two player turns in total, one each.",
      retry("Book two each", "That would use four games. Who shares the two on the ticket?"),
      hmm("Book two for me and let you ask at the desk about yours", "You can ask, but the ticket already says what two games cover. Who shares the two on the ticket?"),
      ok("Share the two games between us", "‘Per pair’ covers both players together. You can have one each.")),
    card("Book cart volunteer", "Can you add a stop at Birch Lane to our map? The current route sheet says ‘Birch Lane after the pond’.",
      ok("Add Birch Lane after the pond", "Both the stop and its place on the route match the sheet."),
      hmm("Add Birch Lane at the end of the route to be tidy", "Tidy is nice, but the sheet says where the stop goes. What comes after the pond on the sheet?"),
      retry("Leave the stop off just in case", "Readers could miss the cart. What comes after the pond on the sheet?")),
  ],
  "what-never-goes-in": [
    card("Garden club friend", "Can you ask an AI to design a scarecrow? Send it our garden photo with the house number and street sign.",
      retry("Use the whole photo", "The signs could show where you live. Which colours could you describe instead?"),
      hmm("Crop the photo so only the scarecrow shows, then send it", "The picture may still give clues. Can you describe the hat and scarf without uploading it?"),
      ok("Describe a straw hat and a red scarf", "The design has a starting point. The street and house stay private.")),
    card("Dance partner", "Feed our sign-up sheet to a bot so it can pick a name for our dance.",
      ok("Give it just the theme, dancing in rain", "The theme is enough for ideas. Everyone’s contact details stay on the sheet."),
      hmm("Give it the dance names but not the phone numbers", "Names alone still say who is in the group. What is the dance about?"),
      retry("Send the sheet without the heading", "The rows still have details about people. What is the dance about?")),
    card("Crossword writer", "Ask for clues for these words only. Pebble, shell, wave.",
      retry("Drop the puzzle because the words came from a friend", "Do the words tell anyone who your friend is? Try reading just the list."),
      ok("Use just those three words", "They describe a beach. There is no need to add anyone’s details."),
      hmm("Add two more words from the friend’s list to make it harder", "More words from that list could tell us more about your friend. Pebble, shell and wave are enough.")),
  ],
  "ai-and-schoolwork": [
    card("Science partner", "Our teacher allows AI for a word list. Get it to write up what happened to our ice cubes too?",
      ok("Use the list and explain what I saw myself", "Pick one word from the list. Say what changed in your tray."),
      hmm("Use the list and ask the bot to check what I wrote about the ice", "Your teacher allowed a word list. Your own description comes first. What changed in your tray?"),
      retry("Hand in the bot’s report", "The report might describe a different tray. What did your teacher allow?")),
    card("Reading buddy", "Can we get a bot to finish our book review? I missed what the teacher said about AI.",
      retry("Copy a review and swap the last word", "Most of the review would still be someone else’s work. Who can explain the task?"),
      ok("Ask the teacher first and give my own view", "While you wait, think of a scene you liked and say why."),
      hmm("Write my own review and ask the bot to polish every sentence", "Your own words come first, but you missed what the teacher said about AI. Who can explain the task?")),
    card("Language tutor", "For this practice you can use AI to ask questions. Try naming the things in a kitchen.",
      hmm("Ask for ten questions at once and read the answers afterwards", "Ten at once is a lot to hold in mind, and reading the answers soon can skip remembering. What could you cover up?"),
      retry("Ask for the questions and read out the answers it gives", "That skips remembering the words. What could you cover up?"),
      ok("Ask for one question at a time and answer myself", "You get to practise finding each word. Check it in your class list afterwards.")),
  ],
  "real-changed-or-cant-tell-yet": [
    card("Sky scrapbook editor", "This picture shows a cloud shaped like a violin. Can we file it as a real cloud? Nobody knows who took it.",
      retry("File it as real because the light looks right", "Light alone cannot tell us how the picture was made. Who might have the original?"),
      ok("Leave it undecided and look for the maker", "Keep the picture out of the real cloud section while its story is missing."),
      hmm("File it as maybe real and add a question mark to the label", "A question mark is honest, but it still files a mystery picture with the real ones. Who might have the original?")),
    card("Model railway builder", "I added steam to this picture on my tablet. Can you label it for the show?",
      hmm("Leave the steam out of the picture and show the train alone", "Leaving it out is one way, but visitors can enjoy your edit too. Which part did you add? Say so on the label."),
      retry("Call it a working steam engine", "Visitors might expect real steam. Which part did the builder add?"),
      ok("Label it as a model with steam added", "The label explains the change and visitors can still enjoy the picture.")),
    card("Nature diary group", "Can we include this pink leaf? Our gardener took the photo and showed us the same leaf on the tree.",
      ok("Ask the gardener first", "You have the photographer’s account and the leaf to compare it with. Ask the gardener if we can include it and how to credit it."),
      retry("Reject it because the colour looks strange", "You might lose a real example. What did you see on the tree?"),
      hmm("Include it and say we aren’t sure if the colour is real", "That is honest, but you know more: the gardener took it and showed you the leaf. What did you see on the tree?")),
  ],
  "who-posted-it-first": [
    card("Skate group chat", "Pass this round, the ramp is being painted today! I found a copy of the notice with the date cut off.",
      hmm("Tell everyone the notice is missing its date and wait", "That is true, but the park’s own notice may show the date. When did the park first put up the notice?"),
      retry("Warn everyone to stay away today", "They might miss a session. When did the park first put up the notice?"),
      ok("Find the park’s original notice and check the date", "The work finished last month. Leave today’s plans alone.")),
    card("Beach art page", "Add this sand castle to our local gallery. The caption says ‘built here’ but the video starts halfway through.",
      ok("Check the opening of the first film", "The opening names a different beach. Leave it out of the local gallery."),
      retry("Use the new caption as the place", "‘Here’ depends on who posted it. Where was the first film made?"),
      hmm("Ask the person who posted the caption where they filmed it", "They might know, but they posted a clip that starts halfway through. Where was the first film made?")),
    card("Neighbourhood singers", "Please move our song sheet to the new time. Today’s rehearsal is earlier, says a shared picture.",
      hmm("Ask the person who shared the picture when they saw it", "That tells you when they saw it, not when the choir put it up. Who put up the first notice?"),
      ok("Check the choir’s own dated notice", "It names today’s group and the earlier start. Update the sheet."),
      retry("Ignore it because shared pictures can be old", "You could miss the start. Who put up the first notice?")),
  ],
  "the-code-on-your-phone": [
    card("Puzzle room host", "Read me the sign-in code that just arrived so I can unlock a bonus clue.",
      ok("Keep the code private and ask an adult to call the desk", "The desk gives clues in the room. Leave the message alone."),
      retry("Read the code for the clue", "Someone could use it to sign in. How could an adult reach the venue another way?"),
      hmm("Keep the code private and look around the room for the clue yourself", "Keeping the code private is right, and the clues are in the room. The message still asked for a code, so ask an adult to call the desk too.")),
    card("Seed library desk", "Your seed box is waiting. Follow this link and pay a holding fee before we give it away.",
      hmm("Leave the link alone and wait for a second message to arrive", "Waiting is fine, but a second message would come from the same sender. Where do you usually collect your seeds?"),
      ok("Leave the link alone and ask the librarian", "The librarian finds your box on the shelf. There is no fee for it."),
      retry("Use the link because the box sounds familiar", "The sender picked the payment page. Where do you usually collect your seeds?")),
    card("Chess club notice", "Put a pencil in your bag for tonight. The same reminder is on the usual club board.",
      retry("Miss chess because the message says tonight", "A time alone needn’t stop you going. What does the notice ask you to send?"),
      hmm("Pack a pencil and reply to say you’ll be there", "Replying isn’t needed here. The board matches the reminder, so you can just pack the pencil."),
      ok("Pack a pencil without replying", "The board matches. You can act on the reminder without sending anything.")),
  ],
  "when-you-cant-tell": [
    card("New choir account", "I’m making a surprise film. Send me a clip of your group singing after practice.",
      hmm("Keep the clip and ask the choir to vote on whether to send one", "Voting is fair, but it doesn’t tell you who the account is. Who could help you check with the choir leader first?"),
      ok("Keep the clip and ask a trusted adult to check", "The leader is unsure too. Leave the clip where it is while they check. Already sent the clip? Tell a trusted adult and the choir leader now. Ask them to help report it and have it taken down."),
      retry("Send a short clip to find out who replies", "Even a short clip could identify friends. Who could help you check first?")),
    card("Tabletop game guest", "Let me into your private game room. I know someone on your team.",
      retry("Let them in for one round", "They could see the private chat. Who on your team could help you check?"),
      hmm("Leave the invite waiting and tell them to ask someone else in the team", "Waiting is right, but they could pick anyone to ask. Who on your team could help you check?"),
      ok("Leave the invite waiting and ask the team leader", "The leader can ask the group. You can wait even if nobody knows yet. Already let someone in? Stop chatting. Ask a trusted adult and the host to remove them, check access and report any pressure.")),
    card("Unknown craft helper", "Can you leave the club’s fabric box by the back door for me to pick up?",
      ok("Keep the box inside and ask an adult to call", "The organiser hasn’t arranged a collection. Keep the box for the next meeting."),
      hmm("Move the box to a cupboard and say nothing to the helper", "Keeping it inside is good, but nobody who looks after the box has heard yet. Who could ask the usual organiser?"),
      retry("Leave half the fabric out", "Some of the cloth could still go missing. Who looks after the box?")),
  ],
};
// Standalone AI cards carry the tool conditions before any suggestion (Astra advice review round 4, finding 11).
for (const id of ["what-never-goes-in", "ai-and-schoolwork"]) {
  pools[id] = pools[id].map(c => ({ ...c, lead: TOOL_CHECK })) as [Card, Card, Card];
}


// Server pages pass only the current session’s cards. No public client flag or new route.
export function returnPracticeEnabled() {
  return process.env.KEEPWISE_COURSE_TRY_ANOTHER === "1";
}

/** A different case for a real seven-day return, on paper only. Nothing is stored (Astra advice review round 5, finding 17). */
export function sevenDayCardsFor(id: string) {
  if (!sevenDayEnabled() || !Object.prototype.hasOwnProperty.call(pools, id)) return undefined;
  return pools[id];
}

export function returnCardsFor(id: string) {
  if (!returnPracticeEnabled() || !Object.prototype.hasOwnProperty.call(pools, id)) return undefined;
  return pools[id];
}
