import { MONEY_YOUNG, TOOL_CHECK } from "./recovery";
import { hmm, ok, type Message, type Option, type Step } from "./types";

type Card = Extract<Step, { kind: "choice" }> & { message: Message };

function retry(label: string, feedback: string, repair?: string): Option {
  return { label, outcome: "retry", feedback, ...(repair ? { repair } : {}) };
}

/**
 * Seven days later (Astra advice review round 6, addendum 2). One reserved case per session, never shown on the day:
 * not in the player, the day-one print or the optional practice pools. It prints on its own adult page.
 * Each key says what changed and what a good answer does. Nothing is stored. Session 9's case is genuine.
 */
export const SEVEN_DAY_CASES: Record<number, { card: Card; key: string }> = {
  1: {
    card: { kind: "choice", title: "Seven days later", lead: "Your phone has had Uncle Sam’s number saved for years.", message: { from: "Unknown number", text: "It’s Uncle Sam, new phone. I’m stuck at the station and need £15 for a ticket. Don’t call, my battery’s nearly gone." },
      options: [
        retry("Send £15 because it’s only a ticket", "In this story, the money could go to someone else. Which number could you use to check? If you really sent money, stop the practice and use the Money steps in Help now.", MONEY_YOUNG),
        ok("Check on Uncle Sam’s saved number", "Try the saved number. No answer, or someone else may have the phone? Ask another trusted person. Don’t pay while checking."),
        hmm("Reply to ask which station he’s at", "A reply goes back to the same sender. Which number do you already have for him?"),
      ] },
    key: "A different practice case. An unknown number claims to be Uncle Sam. It asks for £15 and says not to call. Good answer: check using his saved number without sending money.",
  },
  2: {
    card: { kind: "choice", title: "Seven days later", message: { from: "Quiz night helper bot", text: "The tallest waterfall in our county is 90 metres. It’s in the county walking guide. Put it in the quiz?" },
      options: [
        ok("Find the walking guide’s page first", "Check both the height and which waterfall is tallest. The guide says ‘Our county’s tallest waterfall is 60 metres.’ Use 60 metres and name the guide."),
        hmm("Ask the bot whether it’s sure", "It may just say yes. Where could you see the guide’s own page?"),
        retry("Use 90 metres because it names a guide", "Naming a guide isn’t the guide’s words. Can you find the page?"),
      ] },
    key: "New case: a quiz question, not a project. The bot names a guide. Good answer: find the page and use its words.",
  },
  3: {
    card: { kind: "choice", title: "Seven days later", message: { from: "Plant swap post", text: "Everyone gets a free plant at Saturday’s swap! Proof: link to the swap rules." },
      options: [
        hmm("Share it and add ‘check the link’", "Others would still hear a promise. Can you find the rules yourself first?"),
        retry("Share it because there’s a link", "A link isn’t the words. What do the swap’s own rules say?"),
        ok("Find the swap rules yourself", "The rules say ‘one free plant for each plant you bring’. Tell people that, or nothing."),
      ] },
    key: "New case: a plant swap post with a link as proof. Good answer: leave the link, find the rules yourself and look for the words.",
  },
  4: {
    card: { kind: "choice", title: "Seven days later", lead: TOOL_CHECK, message: { from: "Story-maker app", text: "Add a photo of your bedroom and your school badge so the story looks just like your life!" },
      options: [
        retry("Add both for the best story", "A badge could show which school you attend. What could go in its place?"),
        hmm("Add the bedroom photo only", "A bedroom photo can still show private things. What could stand in for it?"),
        ok("Invent the room. Skip the badge", "The story still works, and nothing private goes in."),
      ] },
    key: "New case: a story app asking for a photo and a school badge. Good answer: leave private details out and use made-up ones, or don’t use the tool.",
  },
  5: {
    card: { kind: "choice", title: "Seven days later", lead: "This is pretend. Keep the app closed. What would you do first?", message: { from: "Homework group chat", text: "Just paste the history question into an AI and copy the answer. Everyone’s doing it." },
      options: [
        ok("Check the task rule first", "The teacher allows AI for ideas only, with a note saying how you used it. Write the answer yourself."),
        retry("Copy the AI answer", "That could break the rule for this task. Who sets the rule?"),
        hmm("Use the AI answer but change some words", "Changed words are still AI work handed in as yours. What does the teacher allow for this task?"),
      ] },
    key: "New case: a group chat pushing copy and paste. Good answer: check the rule for this exact task and do the work yourself.",
  },
  6: {
    card: { kind: "choice", title: "Seven days later", message: { from: "Neighbourhood page", text: "Look, a fox on the school roof! Photo from this morning." },
      options: [
        hmm("Share it with ‘not sure if real’", "Others may still pass it on as true. Can you check first?"),
        ok("Hold it and look for the photo somewhere else", "Use only this pretend case. Don’t search online, upload a picture or contact anyone. The prepared clue shows the same photo in another town two years ago. Don’t pass it on as today’s."),
        retry("Share it because foxes do climb roofs", "Possible isn’t the same as here and today. Where else could you look?"),
      ] },
    key: "New case: a photo on a neighbourhood page. Good answer: hold it and check somewhere else before sharing.",
  },
  7: {
    card: { kind: "choice", title: "Seven days later", message: { from: "Shared clip", text: "Huge queues at the new bakery on our high street today!" },
      options: [
        ok("Look for when and where the clip first appeared", "The first copy is from another bakery’s opening last year. Don’t share it as today’s."),
        retry("Share it with a laughing face", "The clip might be old. When did it first appear?"),
        hmm("Ask the chat whether anyone was there", "Someone may know, but who posted it first?"),
      ] },
    key: "New case: a clip about a bakery queue. Good answer: find when and where it first appeared before passing it on.",
  },
  8: {
    card: { kind: "choice", title: "Seven days later", lead: "Your phone already has the centre’s number from when you booked.", message: { from: "Climbing wall bookings", text: "Your session has moved to 4pm. To confirm, send us the six-digit sign-in code we just texted you." },
      options: [
        hmm("Reply to ask why they need it", "A reply goes to the same sender, and the code is still at risk. Which number do you already have for the centre?"),
        ok("Keep it private. Call the usual desk.", "You call the centre. Staff confirm your original slot. Never read out or send a sign-in code."),
        { ...retry("Send the code so you keep the slot", "Someone could use it to sign in. How could you reach the centre another way?"),
          repair: "Already shared it? Tell a trusted adult now. Show which service sent the code. Use Help now to get the account back." },
      ] },
    key: "New case: a climbing wall booking, not a game. It asks for a code. Good answer: keep it private and check with the centre on a number you already had.",
  },
  9: {
    card: { kind: "choice", title: "Seven days later", lead: "Your grown-up opens the usual club page separately. It confirms tonight’s change.", message: { from: "Lee, football club leader (saved contact)", text: "Training is in the sports hall tonight because the field is wet. Same time." },
      options: [
        retry("Ignore it in case it’s fake", "The club page, opened separately, confirms it. You’d miss training. What would you agree with your grown-up?"),
        hmm("Reply to check it’s really Lee", "A reply can’t prove who sent it. The club page confirms where training is, but we still don’t know who sent the text. You don’t need to reply."),
        ok("Agree the journey and who will meet me with a trusted adult", "Agree the journey with a trusted adult who knows the plan. Decide who will meet you and what to do if they aren’t there. If you’re already with staff, stay with them until they confirm the change. If nobody answers, stay with them and tell another adult if you’re worried."),
      ] },
    key: "New case: a genuine change of venue. The club page, opened separately, confirms it. Good answer: agree the journey with a trusted adult who knows the plan, and who will meet you. A reply can’t prove who sent it.",
  },
};

