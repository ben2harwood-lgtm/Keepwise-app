// Build-time switch shared by the session data, the sample and the adult keys.
// Leave draft wording out of the embedded steps until it is cleared.
export const courseHints = process.env.NEXT_PUBLIC_COURSE_HINTS === "1" || process.env.NEXT_PUBLIC_COURSE_FULL === "1";

function prompt(question: string, answerReason: string) {
  return courseHints ? { hints: [question], answerReason } : {};
}

/** The same prompt with a reason that fits this one case (Astra CO52: the shared reason didn't explain every answer). */
export function because<T extends { hints?: string[]; answerReason?: string }>(hint: T, answerReason: string): T {
  return hint.hints ? { ...hint, answerReason } : hint;
}

// Each decision opts into a prompt for the particular error it rehearses.
// A separate reason works even where the original success feedback just says “Yes”.
export const help = {
  agreed: prompt("Which details did you agree?", "Compare the plan with what you agreed before the message."),
  idea: prompt("Whose choice is this?", "An idea can suit one person and not another."),
  benefit: prompt("Which result could tell you who benefits?", "Look for independent records, even when another page repeats the story."),
  code: prompt("What could someone do with the code?", "The code could let someone into the account."),
  contact: prompt("Which number did you already have before this message arrived?", "A number you already had lets you check outside the new message. If that phone could be in someone else’s hands, check face to face or with another trusted person."),
  bank: prompt("Which number can you find on your bank card?", "Use the bank’s phone number printed on this card instead of a number from the call or message."),
  voucher: prompt("What could someone do with the picture?", "Someone who sees the code could spend the money on the card."),
  payment: prompt("Who would get the money?", "You can leave the money where it is and ask someone you trust to help check the request."),
  ordinary: prompt("What are you being asked to give away?", "This time nobody is asking for money or private details."),
  check: prompt("Who could answer you without using this message?", "The person who made the request could also answer a reply."),
  login: prompt("Who else could get into the account?", "Sharing your login could let someone else use your account."),
  source: prompt("What would you need to see for yourself before you believed this?", "Checking the original can show whether the details match."),
  evidence: prompt("Which words, if any, back up that part of the story?", "A source can agree with part of a story and say nothing about the rest."),
  details: prompt("What does the task really need?", "You can get help with the task without giving away private details."),
  rules: prompt("What kind of help did the teacher allow?", "The rules can change from task to task."),
  record: prompt("Who could check this for you, without using the message?", "They can check their own records. The sender chose what went into the message."),
  organiser: prompt("Who already knows the plan?", "Someone involved can help without seeing the private details."),
  teacher: prompt("Whose rules apply to this task?", "The person who set the task can explain the rules for it."),
  own: prompt("Whose work would be on the page?", "Doing the thinking yourself lets you show what you have learnt."),
  practice: prompt("Which part will you still do yourself?", "You can practise a skill while getting help with a small part of it."),
  group: prompt("Whose words would change?", "Check the task rules and ask everyone in the group before using AI to change shared work."),
  image: prompt("What do you know so far about where this came from?", "A picture or clip alone may not tell you how it was made or changed."),
  latest: prompt("Which notice here is the latest from whoever runs it?", "Use the newest dated notice from the people in charge, and check it is about your own class or place."),
  funder: prompt("Which result could help you check who paid for this study?", "A grant to an organisation doesn’t show who paid for one particular study."),
  today: prompt("Which result is dated today and says what was checked?", "The town paper’s diary is dated today and cites the station’s works log. An old clip can’t show today’s work."),
  trace: prompt("Which result here is closest to the original, and what does it tell you?", "Check the most original source shown here: who made or first posted it, and when, if it says."),
  correction: prompt("Where did you share the first version?", "A correction can reach people who saw the first post."),
  app: prompt("What would you do if this message had never arrived?", "You can check with a trusted adult. Use the usual app, website or phone number instead of following the message."),
  account: prompt("Whose account would the money pass through?", "Someone else would be using your account to move money."),
  payroll: prompt("Who can check the pay record?", "Payroll can check its own records if you contact it on the usual work number."),
  adult: prompt("Who might know more than you do about this?", "Even if you’re unsure, you can pause and ask a trusted adult for help before you act."),
};
