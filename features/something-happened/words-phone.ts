import { SHARED } from "./words-shared";
import type { PhoneContact, PhoneNextId, PhoneRecord, PhoneStep } from "./logic/phone";

/** Already on /first-hour or in the lost phone guide, word for word. Tested like APPROVED. */
export const PHONE_COPIED = {
  lock: "Open Find My for an iPhone or Find Hub for Android and mark the phone as lost.",
  network: "Call your mobile network to block the SIM even if you couldn't lock the phone.",
  passwords: "Do this after any theft, even if the phone was locked with a passcode.",
  erase: "Once you're sure you can't get the phone back, erase its data remotely using Erase in Find My or Factory reset in Find Hub. Keep a stolen iPhone listed in Find My so Activation Lock stays on. After an Android phone is erased, Find Hub can't locate it.",
} as const;

/** New wording, not yet read by Ben. */
export const PHONE = {
  missing: "Is a child missing?",
  unsafe: "Anything else that feels unsafe?",
  mapAsk: "Does a map show where it is?",
  cantLock: "Step 2 shows who to call, and the network can block the SIM. After those calls, if it's safe to do so, change the password for the phone's Apple or Google account straight away, from another device you trust.",
  afterCalls: "Tell the network it's back. Update any police report or insurance claim, and undo any blocks you no longer need.",
  other: "Use another phone or a computer you trust. Someone you trust can help from theirs.",
  android: "On Android, if you set up Remote Lock, you can also lock it from any web browser.",
  keepListed: "On an iPhone, don't remove it from Find My. That turns off the lock that stops someone else using it.",
  within: "Some monthly contracts cap the cost of calls someone else makes at £100 if you report the loss quickly, usually within 24 hours. Ask your provider what it needs from you. On pay as you go, you may not get back credit that has been used.",
  imei: "Ask the network to block the phone itself too, and to tell you its IMEI number. The police may ask for it.",
  sim: "Ask for a replacement SIM, so your number and your codes come to you again.",
  bankFirst: "Answer step 2 before you call. If the bank needs a call too, make that one first.",
  codes: "Use a device you trust. If you can't get a code, start the service's account recovery and carry on with the next steps. Come back to these when you can.",
  bank: "If a bank card was lost or stolen with the phone, ask its provider to cancel and replace it.",
  found: "Don't trust a call, text or email claiming your phone has been found. Open Find My or Find Hub yourself to check. Never give anyone your passcode, password or verification code, or remove the phone from your account because a message asks you to.",
  child: "Is it a child's phone? Tell them it isn't their fault. If someone took it, ask whether they were hurt or threatened, and tell the police that too.",
  backAgain: "Check your bank and accounts if someone else may have had it. Report a theft even if the phone has come back.",
  insurer: "Look at home insurance, bank accounts and the phone contract too. Many have a time limit, so call soon.",
} as const;

export const LOCKED_WORDS = { yes: "Yes, it's marked as lost", cant: "I couldn't lock it, or I'm not sure" } as const;
export const USED_WORDS = { yes: "Yes, or I'm not sure", no: "No, nobody else had it, and our SIM is still in it" } as const;
export const OPEN_WORDS = { yes: "Yes, or I'm not sure", no: "No, it was locked and nobody knows the passcode" } as const;
export const CARD_WORDS = { yes: "Yes, or I'm not sure", no: "No" } as const;
export const KIND_WORDS = { lost: "Lost, as far as I know", stolen: "Stolen, or I think it was stolen" } as const;
export const ACCOUNT_TICKS: Record<PhoneRecord["accounts"][number], string> = {
  email: "Change the email password first, because it can be used to reset many other accounts.",
  device: "Change the password for the Apple or Google account the phone uses. On an iPhone, still don't remove it from Find My.",
  banking: "Change the banking passwords, and remove the phone from the bank's list of devices.",
  warn: "Warn people now, from another phone or account, not to trust messages from the missing number, especially ones asking for money or a code.",
  messages: "When the new SIM comes, put it in another phone and sign back in to WhatsApp and other messaging apps.",
};
export const INSURED_WORDS = { yes: "Yes, or I'll check", no: "No" } as const;
export const PHONE_PEOPLE = { me: "Mine", adult: "Another adult’s", child: "A child’s", shared: "Shared, or I’m not sure" } as const;

const done = "Marked complete by you";
export const PHONE_STEP_WORDS: Record<PhoneStep, { title: string; done: string }> = {
  lock: { title: "Lock it and call the network", done },
  money: { title: "Protect your money", done },
  accounts: { title: "Protect your accounts", done },
  report: { title: "Report it", done },
  after: { title: "Look again later", done },
};
export const PHONE_NEXT: Record<PhoneNextId, { title: string; text: string }> = {
  lock: { title: "Lock the phone", text: "Do it from another device. Don't wait for the lock to work. If it hasn't worked or you're not sure, say so in step 1 and carry on straight away." },
  network: { title: "Call the mobile network", text: "Find the number on its website or a bill." },
  open: { title: "Could someone use it?", text: "Answer the questions in step 2, so we know who to call." },
  card: { title: "Are there bank cards to protect?", text: "Answer the two questions in step 2 about cards and banking apps. If the answer to either is yes, or you're not sure, call each bank or card provider now, even if the phone was locked." },
  bank: { title: "Call the bank", text: "Make any 999 call first. Then call the bank straight away." },
  "bank-again": { title: "Does the bank know about this too?", text: "You've told us something new since you called. Say in step 2 whether that call covered it. If it didn't, or you're not sure, call each bank or card provider again now." },
  accounts: { title: "Protect your accounts", text: "Start with email. If you're waiting for a code or a new SIM, say so in step 3 and carry on." },
  sim: { title: "Finish protecting your accounts", text: "Do the rest of step 3 when the code or the new SIM comes." },
  police: { title: "Tell the police", text: "You may need the crime reference number for insurance." },
  back: { title: "Did someone else have it?", text: "Answer in step 5, so we know what still needs protecting." },
  "tell-back": { title: "Tell people it's back", text: "Step 5 shows who." },
  insured: { title: "Is it insured?", text: "Look at home insurance and bank accounts too." },
  insurer: { title: "Call the insurer", text: "Have the police reference ready if it was stolen." },
  "check-in": { title: "Look again", text: "See step 5 for what to check." },
  finished: { title: "Nothing left to do", text: "You've reached the end of this plan. You can reopen any step if something changes." },
};
export const PHONE_CONTACT_WORDS: Record<PhoneContact, { save: string; saved: string }> = {
  network: { save: "I've called the network", saved: "Called the network" },
  bank: { save: "I've called the bank", saved: "Called the bank" },
  police: { save: "I've told the police", saved: "Told the police" },
  insurer: { save: "I've called the insurer", saved: "Called the insurer" },
};
export const PHONE_CHECK_INS = {
  week: "Look at your bank payments and your next phone bill for anything you don't recognise.",
  month: "Look once more. If the phone isn't coming back, erase it from another device.",
} as const;
export const PHONE_SOURCES = [
  ["Apple: how to find your lost iPhone or iPad", "https://support.apple.com/en-gb/101593"],
  ["Android: what to do if your phone is lost or stolen", "https://android.com/intl/en_uk/articles/what-to-do-if-your-phone-is-lost-or-stolen/"],
  ["Ofcom: lost or stolen phone", "https://www.ofcom.org.uk/phones-and-broadband/mobile-phones/lost-or-stolen-phone"],
  ["Citizens Advice: if your mobile phone is lost or stolen", "https://www.citizensadvice.org.uk/consumer/phone-internet-downloads-or-tv/what-to-do-if-your-mobile-phone-is-lost-or-stolen/"],
] as const;
