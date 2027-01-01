import { brand } from "../../lib/brand";
import type { NextId, StepId } from "./logic/path";
import type { ContactId, PathRecord } from "./logic/record";
import type { RefProblem } from "./logic/shared";
import type { Problem } from "./key";

/**
 * The words of the rebuilt /first-hour and /emergency (lib/safety/help-pages.ts), copied word for word, so this feature and
 * those pages open together and say the same. The tests compare every line with them, so a change there fails here until
 * this copy is brought into line. Never reword one here. It is a copy because importing that file would send every line
 * of both pages to the reader's browser.
 */
export const APPROVED = {
  screen: "Can the scammer see or control your screen, or did you install an app they suggested? Keep a way to get help. If safe, disconnect that device now. Turn off its Wi-Fi and mobile data. Unplug any network cable from that device. Don't bank on it.",
  stop: "If safe, hang up and stop replying. Don't send money or codes.",
  callBank: "From a trusted phone call the number on your card or statement. Ignore numbers callers give you. Or dial 159 yourself. It covers most UK current accounts. Charges vary by provider. If unsuccessful, use your card or statement. 159 never calls you.",
  evenIf: "Call even if nothing's missing. Mention unfamiliar payments, shared details or codes.",
  askBank: "Ask the bank to try to stop or recall the payment, block your cards, and check for any other payments or new payees.",
  password: "On a trusted device, change exposed passwords, email first. Could they have a sign-in code?",
  code: "If you can still get in, change the password if there is one, then sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.",
  otherPasswords: "Then change banking passwords, then anything that uses the same password. Turn on 2-step verification wherever you can.",
  card: "If you gave card details, call the bank or card provider and ask them to block the card.",
  noBanking: "Don't use online banking on a device the scammer may have reached until it has been checked.",
  details: "If private, note what happened, when, who called and where the money went. No screenshot needed.",
  refund: "We can't tell you whether you'll get money back. Your bank has to look at your claim, and you can challenge its answer.",
  cardPayment: "Ask your card provider about a chargeback straight away, because there are time limits. If you paid at least part of it on a credit card and the item's cash price was more than £100 and no more than £30,000, Section 75 of the Consumer Credit Act may also help if what you bought never came or wasn't as described.",
  second: "Watch for a second scam. Don't trust unexpected offers to refund you or get your money back, even if there's no fee. If someone says they're from your bank, follow the safe calling advice in step 1 before calling the number on your card or statement.",
  tell: "If safe, tell someone you trust and warn people at risk. Skip anyone you fear. A code word and callback rule are optional.",
  low: "If this has left you very low, talk to someone now: Samaritans, any time, on 116 123.",
  lifeAtRisk: "Call 999 now for a serious injury or possible overdose, even if the person seems well. Call 999 if you can't keep yourself or someone else safe.",
  crisis: "For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
} as const;

/** New wording, not yet read by Ben. It stays behind the closed switch until he has approved it. */
export const NEW = {
  answered: "Answered by you",
  notSaved: `Nothing you type here is kept or sent to ${brand.name}, so write dates and reference numbers down too. Before you hand this device to someone else, press “Clear everything on this page”. Closing the page may not be enough.`,
  notKeptYet: `Nothing you type here is sent to ${brand.name}, or kept on this device unless you choose to. Before you hand this device to someone else, press “Clear everything on this page”. Closing the page may not be enough.`,
  keptNow: `Your dates, ticks, choices and reference numbers are kept on this device. They aren't sent to ${brand.name}, but anyone who can use this device may be able to see them. Changes you make are kept too.`,
  keepLater: "Once you've put something in, you can keep it on this device or clear it here.",
  keepShort: `Keep your dates, ticks, choices and reference numbers on this device, ready for when you come back. They aren't sent to ${brand.name}.`,
  keepWhat: `They aren't shared with your household or put in your ${brand.name} download. Your device's own backup may include them. Your dashboard may show a link to carry on, with a date, but it won't say what it's about.`,
  gone: "If you refresh or close this page, you may lose anything you haven't kept. Closing the page doesn't guarantee that nobody can see it again.",
  keepSoon: "Coming back to this later?",
  remote: "If a scammer had you install an app or software, or controlled your device, keep that device offline. Get trusted technical help to remove the software and check the device before you use it again.",
  holidays: "We don't count weekends or bank holidays anywhere in the UK. Your bank's deadline may be earlier, so ask which date applies.",
  theirDevice: "Use a device they can't check.",
  homeLines: "These domestic abuse helplines are free, and open day and night unless they say otherwise.",
  papers: "Keep emails, receipts and bank statements together.",
  calendar: "Calendar reminders may appear on other devices or shared calendars. Only add one to a calendar you know is private.",
  noBank: "I paid another way, such as cash or a gift card.",
  noBankChase: "If you withdrew cash or used a card to buy gift cards for the scammer, contact your bank or card provider straight away. For gift cards, contact the company that issued them too. If no bank or card company was involved, there’s no bank claim to follow up here.",
  paused: "The bank has told me it's still waiting for information.",
  lateDay: "A pause for information can move the deadline. The five-business-day clock resumes when all replies are in. The 35-business-day limit still applies. Tick below only if the bank says it's still waiting.",
  agreed: "Check your account for the money. If it hasn't arrived by the day the bank gave you, call the bank again. If it came from a chargeback, ask whether it could still be taken back.",
  keepWho: "Anyone using this browser may see this record. Don't save it on a shared or monitored device, or if a scammer may have been able to see or control this device.",
  keepLose: "You'd lose them if this device is lost or its browser data is cleared. Some browsers clear it on their own if you don't visit for a while. So write dates and reference numbers down too.",
  keepUntil: "If you don’t change anything, we’ll try to delete this record",
  keepUntilDone: "We’ll try to delete this record",
  keepNext: "the next time someone who is signed in opens the library or account in the same browser and profile.",
  keepEnds: "We try to delete them when you press delete, when you sign out on this device, or when someone else signs in here. When your sign-in expires, they're hidden but not deleted. If you choose \"Sign out everywhere\" on another device, this browser may still show them until its sign-in expires, normally within an hour. An open page may still be visible. We aim to delete the record 30 days after all its plans are finished or 12 months after its last change, whichever comes first. If we couldn't establish the date at the time, we count from the next successful date check instead. We try to delete it when someone signed in opens the library or account in this browser and profile on or after the due date. It may stay longer.",
  unreadable: "Something is kept in this browser but it can't be opened. You can delete it and start again. If you don't, we'll try to delete it later. It may stay for longer than 12 months if we can't check its age or nobody signs in here.",
  elsewhere: "A record is already kept in this browser. Opening it replaces what's on this page now, including anything half-typed. Write down anything you need first.",
  askDelete: "Delete everything kept here? You can't get it back.",
  copiesStay: "This doesn't remove printouts, saved files, calendar reminders or your device's own backups.",
  unsaved: "You've typed something but haven't pressed the button beside it, so it isn't kept or printed yet.",
  notYet: "Not added yet. Press the button to add it.",
  notKept: "Your latest changes aren't kept on this device. Write your dates and reference numbers down before you leave this page.",
  printed: "A printout or saved file is a separate copy. Check who could see it before you make one. It stays until you get rid of it.",
  printsOne: "This prints only the plan on the screen. Open each other plan to print it too.",
  printKeep: "Keep this somewhere private.",
  giftCard: "Paid with a gift card? Contact the gift card company now too, and ask it to block the card. Find its number on the card or its own website.",
  dontWrite: "Leave out names, phone numbers, account numbers, card numbers and passwords.",
  childStart: "Tell them it isn't their fault, and that you're glad they told you.",
  childWeek: "Ask how they feel about it now, even if the money part is finished.",
  childMonth: "Ask how being online feels. Some children feel embarrassed, guilty or angry afterwards, or worry about going back online.",
  childTalk: "If they'd rather talk to someone else, Childline is free for under-19s on 0800 1111.",
  adultStart: "Listen first. Say it isn't their fault, and offer to do the next step with them.",
  adultWeek: "Ask how they feel about it now, and whether anyone new has been in touch about the money.",
  adultMonth: "Check in once more, and look through recent bank payments together if they'd like that.",
  meStart: "Tell one person you trust, if you haven't yet.",
  meWeek: "Notice how you're feeling now. It's normal for this to stay with you for a while.",
  meMonth: "Look through your recent bank payments once more for anything you don't recognise.",
  transfer: "For an eligible UK bank transfer scam, you should normally get your money back within 5 working days of your claim. The bank can refuse in some cases.",
  notAgreed: "Tell the bank as soon as you notice, and within 13 months of the payment. It should normally refund a payment you didn't agree to by the end of the next working day. It can refuse in some cases. Credit cards and overdrafts have their own rules, which protect you too, so ask the bank how they apply.",
  covers: "These dates are for bank transfers made in the UK by Faster Payments or CHAPS. They don't cover transfers sent abroad or to an account you control, or payments to or from a credit union, municipal bank or national savings bank. For any of those, choose the second option above.",
  deductions: "Under these rules, the refund limit is £85,000 per claim. Linked claims share that limit. The bank can take off up to £100 once, but it can't do this if a vulnerability made it significantly harder for you to protect yourself from the scam when you made any of the payments.",
  pause: "The bank can pause the clock while it gathers information, but it must reach a decision within 35 working days.",
  thirteen: "If more than one payment was made, tell the bank about all of them. The refund rules only cover claims made within 13 months of the last payment.",
  otherPerson: "Is this about a different person? Each person needs a plan of their own, so that calls, dates and ticks are never mixed up.",
  planFinished: "This plan is finished",
  planOpen: "You still have another plan open. It's below.",
  keepClock: "We use the time from our server to count these days. We can keep counting for a while after losing the connection. If we can't establish the date, we don't delete a record because of its age. We try again at the next visit.",
  oldCopy: "What's on this page is an older copy, so it can't be kept or printed. Write down anything you need, then open the kept record.",
  newPlan: "Start a separate plan",
  samePerson: "It's the same person. I chose the wrong answer before",
  cancel: "Go back without changing anything",
  clearsAll: "This clears every problem open on this page, including any that isn't showing. It doesn't delete a record you've kept.",
  onePlan: "Each plan is for one person and one problem. We don't ask for names, so make your own note of whose plan is whose.",
  startOther: "Start a plan for someone else",
  noRoom: "There's room for eight plans here. To start another, clear this page or delete the kept record first. Write down or print what you need before you do.",
  startedAlready: "You've already started a plan for this. Do you want to go back to it, or is this about someone else?",
  backToIt: "Go back to it",
  typedThere: "Something you typed there isn't added yet.",
  addToKept: "You can add what's on this page to that record as a separate plan. The plans already in it stay as they are.",
  unsure: "We can't check the kept record right now, so this page may be out of date. If someone is in danger or money is still at risk, don't wait for this page. Check again before you rely on its dates or ticks, or print it.",
  checkFirst: { title: "Check the kept record first", text: "Until then, this page can't tell you whether anything is left to do." },
  keepUndated: "We'll work out the day to delete this record the next time we can reach our server.",
  whichPayment: "Is this the same payment? If you're only correcting how it was paid, everything here stays. A different payment needs a plan of its own, so its calls and dates are never mixed up with these.",
  samePayment: "It's the same payment",
  newPayment: "It's a different payment",
  lateRefund: "The bank gave you a later day than this. For an eligible UK bank transfer scam, the refund should normally reach you by the day above, so ask the bank why it needs longer.",
  noFixed: "There's no fixed date for this kind of payment. If you've reported it to a bank or company, ask when you'll hear back, and put that date here.",
  cardTime: "Ask about a chargeback now, because there's a time limit, often 120 days. Ask when you'll hear back, and put that date here.",
  disagree: "Tell the bank you want to make a complaint, and why you disagree.",
  delay: "You can make a complaint about the delay, even if the bank hasn't given you a date. Tell the bank that's what you want to do.",
  complaint: "Ask the bank which day it will answer by. A complaint about a scam should normally get an answer within 15 of the bank's business days after the day it received your complaint. The bank can take longer only in exceptional circumstances outside its control. Within those 15 days, it must tell you why and when it will send its final answer. It must send that answer within 35 of its business days after the day it received your complaint.",
  cardComplaint: "A complaint about a chargeback or Section 75 can take the bank up to 8 weeks. Ask the bank which time limit applies to yours.",
  ombudsman: "The Financial Ombudsman Service is free. You have 6 months from the date on the bank's final response to send it your complaint. Asking a question doesn't count, so keep proof that you've sent it.",
} as const;

/** The first question. */
export const START = {
  saved: "Open a saved record",
  question: "What happened?",
  money: { title: "Money was sent to a scammer", text: "Or a payment was made that the account holder didn't agree to. Choose this now to see what to do first." },
  bullying: { title: "A child is being bullied online", text: "What to do today, what to ask the school, and when to go back to them." },
  picture: { title: "A child's picture is being shared or threatened", text: "Nude, sexual, fake, embarrassing or shared without permission." },
  phone: { title: "A phone is lost or stolen", text: "Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened. If it isn't an emergency, choose this now to see what to do first." },
  spending: { title: "A child has spent money without asking", text: "In a game or app. How to stop more, and ask for it back." },
  account: { title: "Someone got into an account", text: "Email, games, social media or shopping. How to take it back and lock them out." },
  intimate: "An intimate picture or video of an adult?",
  worried: "Worried someone is grooming or sexually abusing a child online, or that a child may otherwise be unsafe?",
  help: "See emergency help.",
  other: "Choose a different problem",
  stillOpen: "What you typed for another problem is still open on this page. Clear it before you hand this device to someone else. This doesn't delete a record you've kept.",
  clearOpen: "Clear what's open on this page",
  carryOn: "Carry on:",
  kept: "Kept in this browser. Changes are saved automatically.",
} as const satisfies Record<Problem, { title: string; text: string }> & Record<string, unknown>;
export const CHECK_IN_TITLES = { today: "Today", week: "In a week", month: "In 30 days" } as const;

export const KEEP_NOTES = {
  kept: "Kept on this device.",
  changed: "This was changed in another tab, so the page now shows that copy.",
  deleted: "Deleted from this browser profile.",
  deletedElsewhere: "This record isn't in this browser profile any more, so the page is clear.",
  gone: "That record isn't in this browser profile any more. If you saved it in another browser or profile, check there too.",
  failed: "This couldn't be kept on this device. Write your dates and reference numbers down before you leave this page.",
  full: "There isn't room to add this. A record holds up to eight plans, so nothing was changed. Write down or print what's on this page.",
  busy: "We couldn't finish that just now. Write down anything you need before closing any tabs. Check the record and try again.",
  changedFirst: "This record changed after you pressed delete, so nothing was deleted. Look at it again before you delete it.",
  unchecked: "We couldn't check whether this record has changed, so we haven't deleted it. Check again before trying to delete it.",
  notDeleted: "We couldn't confirm that this was deleted. Try again. If that doesn't work, clear this site's data in your browser settings before anyone else uses this browser.",
} as const;

export const STEP_WORDS: Record<StepId, { title: string; done: string }> = {
  bank: { title: "Stop contact and tell the bank or payment provider", done: "You called the bank" },
  secure: { title: "Secure your accounts", done: "Marked complete by you" },
  keep: { title: "Keep what you'll need", done: "Marked complete by you" },
  report: { title: "Report it", done: "You reported it" },
  chase: { title: "Follow up the money", done: "The money part is finished" },
  after: { title: "Look after the person it happened to", done: "Marked complete by you" },
};

export const NEXT_WORDS: Record<NextId, { title: string; text: string }> = {
  bank: { title: "Contact the bank or payment provider", text: "If anyone is in immediate danger or someone is threatening violence, call 999 now. As soon as it's safe, read the warnings here, then contact your bank or payment provider straight away." },
  secure: { title: "Secure your accounts", text: "Four quick checks. Tick one if it's done or doesn't apply." },
  keep: { title: "Keep what you'll need", text: "The bank and the police may ask for it." },
  report: { title: "Report it", text: "Choose where you live to see who to tell. In Northern Ireland, some scams need a call to the police now." },
  payment: { title: "Say how the money was paid", text: "Different payments have different rules, so this sets your dates." },
  "ask-date": { title: "Ask the bank when you'll hear back", text: "Put the date in step 5 and it will show here." },
  "wait-bank": { title: "Wait for the bank", text: "You should have an answer by the date below. Step 5 shows what can change it." },
  "chase-bank": { title: "Call the bank again", text: "The date below has passed. Have your reference ready and ask what's happening with your claim. If the bank still doesn't answer, tell it you want to make a complaint about the delay. It's free, and step 5 shows how." },
  "chase-refund": { title: "Ask the bank where the refund is", text: "The date below has passed. Check your account, then call the bank. Put any new date it gives you in step 5." },
  "claim-undated": { title: "Ask the bank for its decision", text: "We can't work out the bank's deadline from the date you gave. Ask the bank today when it will decide your claim or, if it has agreed to refund you, when the money will arrive." },
  "wait-claim": { title: "Wait for the decision on your claim", text: "This is the bank's last day to decide a bank transfer claim. A pause or a complaint doesn't change that day." },
  "ask-refund": { title: "Ask when the refund will arrive", text: "The bank agreed to pay it back. Ask for the day, and put it in step 5." },
  "ask-complaint": { title: "Ask when the bank will answer your complaint", text: "Put the day in step 5 and it will show here." },
  "refund-late": { title: "Ask why the refund will take longer", text: "The bank agreed to pay it back, but gave you a later day than the rules normally allow. Ask it why. If it isn't waiting for information any more, the money may be due sooner than the day below." },
  "wait-refund": { title: "Check the refund has arrived", text: "The bank agreed to pay it back. It should arrive by the day below. Change your answer in step 5 when it's in the account for good." },
  complain: { title: "Decide whether to challenge the answer", text: "If you disagree with the bank, you can make a complaint for free." },
  "wait-complaint": { title: "Wait for the bank's answer to your complaint", text: "The bank said it would answer by the day below. If it has said no since you complained, or refunded only some of it, tell it you disagree with that too." },
  "claim-late": { title: "Ask for the decision on your claim", text: "The bank's last day to decide your claim has passed. Ask for the decision today. If you haven't complained about the delay, you can do that for free. Step 5 shows how. A complaint doesn't change the bank's last day." },
  "chase-complaint": { title: "Chase your complaint", text: "The day below has passed. Ask the bank for its final answer. If its time limit has passed too, you can go to the Financial Ombudsman Service. It's free, and step 5 shows how." },
  ombudsman: { title: "Decide whether to go to the ombudsman", text: "It's free. Send your complaint on or before the date below." },
  "ombudsman-late": { title: "Ask the ombudsman if it can still help", text: "The six months have passed. It can sometimes look at a late case, so ask." },
  "wait-ombudsman": { title: "Wait for the ombudsman", text: "Ask when to expect an answer, and follow up if you haven't heard." },
  "check-in": { title: "Check in", text: "See step 6 for what to say." },
  finished: { title: "Nothing left to do", text: "You've reached the end of this plan. You can reopen any step if something changes." },
};

export const PEOPLE_WORDS: Record<NonNullable<PathRecord["who"]>, string> = { me: "Me", adult: "Another adult", child: "A child", shared: "More than one person, or I'm not sure" };
/** Whether the police or the school already know, when something new has happened. */
export const KNOWN_WORDS = { yes: "Yes, they know about all of it", no: "No, or I'm not sure" } as const;
export const NATION_WORDS: Record<NonNullable<PathRecord["nation"]>, string> = {
  "england-wales": "England or Wales", scotland: "Scotland", ni: "Northern Ireland",
};
export const PAYMENT_WORDS: Record<NonNullable<PathRecord["payment"]>, string> = {
  transfer: "A bank transfer someone was tricked into making",
  "transfer-outside": "A transfer abroad, to an account you control, or to or from a credit union, municipal bank or national savings bank",
  "not-agreed": "A payment the account holder didn't make or agree to, even if someone they know made it",
  card: "A card payment someone was tricked into making",
  other: "Cash, gift cards, cryptocurrency or something else",
  unsure: "I'm not sure how it was paid",
};
export const OUTCOME_WORDS: Record<NonNullable<PathRecord["outcome"]> | "none", string> = {
  none: "They're still looking into it, or I'm not sure",
  refunded: "All of it is back in the account for good", agreed: "They agreed to refund it, but it hasn't arrived, or it could be taken back", part: "Only some of it was refunded", refused: "The bank said no",
};
export const CONTACT_WORDS: Record<ContactId, { save: string; saved: string }> = {
  bank: { save: "I've called the bank", saved: "Called the bank" },
  report: { save: "I've reported it", saved: "Reported" },
  complaint: { save: "I've complained to the bank", saved: "Complained to the bank" },
  ombudsman: { save: "I've sent my complaint to the ombudsman", saved: "Sent your complaint to the ombudsman" },
};
export const REF_WORDS: Record<RefProblem, string> = {
  characters: "Use up to 40 letters, numbers, spaces, dots, dashes or slashes.",
  card: "That looks like a card number. Put the reference given to you by the organisation you contacted instead.",
};
export const SUPPORT: Record<NonNullable<PathRecord["nation"]>, string> = {
  "england-wales": "In England and Wales, Victim Support is free, day or night, on 0808 168 9111.",
  scotland: "Victim Support Scotland is free on 0800 160 1985, Monday to Friday, 8am to 8pm, and weekends, 10am to 4pm. Its hours can change over holidays.",
  ni: "Victim Support NI is on 028 9024 3133 (Belfast) or 028 7137 0086 (Foyle).",
};
export const SOURCES = [
  ["Payment Systems Regulator: bank transfer scam refunds", "https://www.psr.org.uk/information-for-consumers/app-fraud-reimbursement-protections"],
  ["Financial Conduct Authority: payments you didn't agree to", "https://www.fca.org.uk/consumers/unauthorised-payments-account"],
  ["Financial Ombudsman Service: how to complain", "https://www.financial-ombudsman.org.uk/consumers/how-to-complain"],
  ["Stop! Think Fraud: support after fraud", "https://stopthinkfraud.campaign.gov.uk/recovery-from-fraud/get-support-after-fraud/"],
  ["Internet Matters: when a child has been scammed", "https://www.internetmatters.org/issues/online-scams/deal-with-online-scams/"],
] as const;
