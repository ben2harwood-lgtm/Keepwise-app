// Build-time switch shared by the session data, the sample and the adult keys.
// Leave draft wording out of the embedded steps until it is cleared.
export const courseHints = process.env.NEXT_PUBLIC_COURSE_HINTS === "1";

function prompt(question: string, answerReason: string) {
  return courseHints ? { hints: [question], answerReason } : {};
}

// Each decision opts into a prompt for the particular error it rehearses.
// A separate reason works even where the original success feedback just says “Yes”.
export const help = {
  code: prompt("What could someone do with the code?", "The code could let someone into the account."),
  contact: prompt("Who could you call to check using a number you already had?", "A saved contact lets you check outside the new message."),
  bank: prompt("Where could you find a number away from the call or message?", "Use the bank’s phone number printed on this card instead of a number from the call or message."),
  voucher: prompt("What could someone do with the picture?", "Someone who sees the code could spend the money on the card."),
  payment: prompt("Who would get the money?", "You can leave the money where it is and ask someone you trust to help check the request."),
  ordinary: prompt("What are you being asked to give away?", "This time nobody is asking for money or private details."),
  check: prompt("Who could help you check this another way?", "The person who made the request could also answer a reply."),
  login: prompt("Who else could get into the account?", "Sharing your login could let someone else use your account."),
  source: prompt("Where could you look for the original or another reliable source?", "Checking the original can show whether the details match."),
  evidence: prompt("Which words, if any, back up that part of the story?", "A source can agree with part of a story and say nothing about the rest."),
  details: prompt("What does the task really need?", "You can get help with the task without giving away private details."),
  rules: prompt("What kind of help did the teacher allow?", "The rules can change from task to task."),
  record: prompt("Who could show you the original?", "They can check the details in the original for you."),
  organiser: prompt("Who already knows the plan?", "Someone involved can help without seeing the private details."),
  teacher: prompt("Who set this piece of work?", "The person who set the task can explain the rules for it."),
  own: prompt("Whose work would be on the page?", "Doing the thinking yourself lets you show what you have learnt."),
  practice: prompt("Which part will you still do yourself?", "You can practise a skill while getting help with a small part of it."),
  group: prompt("Whose words would change?", "Check the task rules and ask everyone in the group before using AI to change shared work."),
  image: prompt("Who could tell you how this was made?", "A picture or clip alone may not tell you how it was made or changed."),
  trace: prompt("Where and when did this first appear?", "An old post can look new when someone shares it again."),
  correction: prompt("Where did you share the first version?", "A correction can reach people who saw the first post."),
  app: prompt("Where would you normally check this?", "You can check with a trusted adult. Use the usual app, website or phone number instead of following the message."),
  account: prompt("Whose account would the money pass through?", "Someone else would be using your account to move money."),
  adult: prompt("Which trusted adult could help you decide?", "Even if you’re unsure, you can pause and ask a trusted adult for help before you act."),
};
