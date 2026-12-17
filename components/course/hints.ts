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
  contact: prompt("Which contact was there before the message arrived?", "A saved contact lets you check outside the new message."),
  bank: prompt("Where could you find a number away from the call or message?", "The number on your card comes from the bank."),
  voucher: prompt("What could someone do with the picture?", "Someone who sees the code could spend the money on the card."),
  payment: prompt("Who would get the money?", "You can find out who asked before any money changes hands."),
  ordinary: prompt("What are you being asked to give away?", "This time nobody is asking for money or private details."),
  check: prompt("Who could help you check this another way?", "The person who made the request could also answer a reply."),
  login: prompt("Who else could get into the account?", "Sharing a login gives someone else access."),
  source: prompt("Where could you look up the original?", "Checking the original can show whether the details match."),
  evidence: prompt("Which words back up that part of the story?", "A source can agree with part of a story and say nothing about the rest."),
  details: prompt("What does the task really need?", "You can get help with the task without giving away private details."),
  rules: prompt("What kind of help did the teacher allow?", "The rules can change from task to task."),
  record: prompt("Who could show you the original?", "They can check the details in the original for you."),
  organiser: prompt("Who already knows the plan?", "Someone involved can help without seeing the private details."),
  teacher: prompt("Who set this piece of work?", "The person who set the task can explain the rules for it."),
  own: prompt("Whose work would be on the page?", "Doing the thinking yourself lets you show what you have learnt."),
  practice: prompt("Which part will you still do yourself?", "You can practise a skill while getting help with a small part of it."),
  group: prompt("Whose words would change?", "Everyone in the group has a say in how their work is used."),
  image: prompt("Who could tell you how this was made?", "A picture alone may leave out what happened behind the camera."),
  trace: prompt("Where and when did this first appear?", "An old post can look new when someone shares it again."),
  correction: prompt("Who saw the earlier version?", "A correction can reach people who saw the first post."),
  app: prompt("Where would you normally check this?", "You can check for yourself without following the instructions in the message."),
  account: prompt("Whose account would the money pass through?", "Someone else would be using your account to move money."),
  adult: prompt("Who could help you decide?", "You can get help before you act, even when you are unsure."),
};
