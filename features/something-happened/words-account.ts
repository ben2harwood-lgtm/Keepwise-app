import type { AccountContact, AccountNextId, AccountRecord, AccountStep } from "./logic/account";

/** Already on /first-hour, word for word. Tested like APPROVED. */
export const ACCOUNT_COPIED = {
  emailFirst: "Once you've dealt with the bank, secure your email first, because it can be used to reset many other accounts. Then banking, then anything that uses the same password.",
  twostep: "Turn on 2-step verification wherever you can.",
  recovery: "On a device you trust, start recovery in the service's own app or type its website address yourself. Don't use links from unexpected messages. If the service sends a reset link you just requested, check it's genuine before using it.",
} as const;

/** New wording, not yet read by Ben. */
export const ACCOUNT = {
  money: "Once any urgent call is made, look for payments, orders or game purchases you don't recognise, in the account itself and in your bank app.",
  moneyAsk: "You don't need to check payments first. If you're not sure, choose Yes.",
  try: "If you're afraid someone close to you could be watching the account, get domestic abuse advice first from a device they can't check. Trying to sign in could alert them and show roughly where you are. When it's safe, use a device you trust. Open the service's app, or type its address yourself, then try to sign in. Don't use links from unexpected messages.",
  passkey: "Only add a passkey on a device only you can unlock.",
  close: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it could be a partner, an ex or someone close to you, you can tell the police from a device they can't check. If it isn't an emergency, call the police on 101 as soon as it's safe. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  moved: "I've changed the email address on every account that used it.",
  tricked: "Were you tricked into sending money? Go back and choose “Money was sent to a scammer” instead.",
  helpers: "Anyone who messages offering to get an account back for you is very likely a scammer, even if other people say it worked.",
  noDate: "Ask when you'll hear back. If the service gives you a day, put it here.",
  emailGone: "Change the email address on every account that used it, starting with your bank.",
  lost: "Make a new account and tell your contacts. If the lost one was an email account, give your new address to your bank, your phone network and anyone else who used it.",
  report: "You can report a hacked account even if no money has gone. If you know about a serious offence or someone may be unsafe, contact the police for advice.",
  child: "Do these together. Thank them for telling you, and don't take the device away as a punishment, so they tell you next time.",
} as const;

export const ACCOUNT_MONEY_WORDS = { yes: "Yes, or I'm not sure", no: "No" } as const;
export const ACCESS_WORDS: Record<NonNullable<AccountRecord["access"]>, string> = {
  in: "Yes, I can still sign in",
  out: "No, I'm locked out",
  back: "I was locked out, but I'm back in",
  lost: "The service says it can't give it back",
  untried: "I haven't tried yet, or I'm not sure",
};
export const LOCK_WORDS: Record<AccountRecord["lock"][number], string> = {
  password: "Change the password to a new one you don't use anywhere else.",
  signout: "Sign out all other devices. Look in the account's settings, under security or privacy.",
};
export const OTHERS_WORDS: Record<AccountRecord["others"][number], string> = {
  details: "Check that the recovery phone number, email address and 2-step verification are yours. Remove any passkeys, sign-in methods and connected apps you don't recognise.",
  same: "Change the password anywhere else you used the same one.",
  twostep: ACCOUNT_COPIED.twostep,
  devices: "Update your phone, computer and apps.",
};
export const ACCOUNT_PEOPLE = { me: "Mine", adult: "Another adult’s", child: "A child’s", shared: "Shared, or I’m not sure" } as const;
export const EMAIL_CHECK = "Check your email account for forwarding rules or filters you didn't set up. They can send your messages to someone else. Write down what you find, then delete them.";
export const EMAIL_WORDS = { done: "Yes, and nobody else can use it", unchecked: "Not yet, or I'm not sure it's secure", cant: "No, I can't get into it", gone: "The service says it can't give it back", none: "This account doesn't use email" } as const;
export const WARN = "Tell people who know the account not to trust messages from it for now, especially ones asking for money or a code.";

export const ACCOUNT_STEP_WORDS: Record<AccountStep, { title: string; done: string }> = {
  money: { title: "Check for money first", done: "Marked complete by you" },
  access: { title: "Take the account back", done: "Marked complete by you" },
  others: { title: "Close the other ways in", done: "Marked complete by you" },
  report: { title: "Warn people and report it", done: "Marked complete by you" },
  after: { title: "Look again later", done: "Marked complete by you" },
};

export const ACCOUNT_NEXT: Record<AccountNextId, { title: string; text: string }> = {
  money: { title: "Check for money first", text: "One quick question, because a bank can sometimes stop a payment if it knows soon." },
  bank: { title: "Call the bank", text: "If anyone is in immediate danger or someone is threatening violence, call 999 now. If someone close to you could be watching the account, read the warning here before you contact your bank or payment provider. Otherwise, contact your bank or payment provider straight away." },
  email: { title: "Check your email first", text: "Someone who controls your email may be able to reset your other accounts." },
  "email-again": { title: "Get your email back", text: "Use your email service's own recovery page. When you're back in, make the check in step 2 and change your answer there." },
  "email-moved": { title: "Move your accounts to a new email address", text: "Someone else may still have the old one. Step 2 shows where to start, and what to tick when it's done." },
  access: { title: "Try to sign in", text: "Your answer sets the next steps." },
  recover: { title: "Start the service's own recovery", text: "Do it from a device you trust." },
  lock: { title: "Lock them out", text: "Change the password, then sign out every other device." },
  others: { title: "Close the other ways in", text: "Four checks for other ways someone could get back in." },
  warn: { title: "Warn people", text: "Hacked accounts are often used to ask friends and family for money." },
  report: { title: "How to report it", text: "Choose where you live to see who to tell." },
  "ask-service": { title: "Look for an answer from the service", text: "Check its messages, then change your answer in step 2 when you're back in." },
  "wait-service": { title: "Wait for the service", text: "It said you'd hear by the day below. Change your answer in step 2 when you're back in." },
  "chase-service": { title: "Go back to the service", text: "The day below has passed. Try its recovery page again, and put in any new day it gives you, or remove the date." },
  "check-in": { title: "Look again", text: "See step 5 for what to check." },
  finished: { title: "Nothing left to do", text: "You've reached the end of this plan. You can reopen any step if something changes." },
};

export const ACCOUNT_CONTACT_WORDS: Record<AccountContact, { save: string; saved: string }> = {
  bank: { save: "I've called the bank", saved: "Called the bank" },
  recovery: { save: "I've asked for the account back", saved: "Asked for the account back" },
  report: { save: "I've reported it", saved: "Reported" },
};

export const ACCOUNT_CHECK_INS = {
  week: "Look at the list of signed-in devices, your email forwarding rules and your bank payments again.",
  month: "Look once more. If everything is yours, you're done.",
} as const;

export const ACCOUNT_SOURCES = [
  ["National Cyber Security Centre: recovering a hacked account", "https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account"],
  ["Stop! Think Fraud: what to do if you've been hacked", "https://stopthinkfraud.campaign.gov.uk/recovery-from-fraud/recovering-losses/what-to-do-if-youve-been-hacked"],
  ["Report Fraud: computer hacking", "https://www.reportfraud.police.uk/computer-hacking/"],
  ["Police Scotland: hacked accounts", "https://www.scotland.police.uk/advice/internet-safety/hacked-accounts/"],
] as const;
