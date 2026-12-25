import type { PhoneContact, PhoneNextId, PhoneRecord, PhoneStep } from "./logic/phone";

/** Already on /first-hour or in the lost phone guide, word for word. Tested like APPROVED. */
export const PHONE_COPIED = {
  lock: "Open Find My for an iPhone or Find Hub for Android and mark the phone as lost.",
  network: "Call your mobile network to block the SIM even if you couldn't lock the phone.",
  map: "If you see a location on the map, pass it to the police. Don't go there yourself.",
  passwords: "Do this after any theft, even if the phone was locked with a passcode.",
  erase: "Erase it from Find My or Find Hub only once you're sure it won't come back.",
} as const;

/** New wording, not yet read by Ben. */
export const PHONE = {
  notThis: "Was someone hurt or threatened, or is a child missing? Call 999. For anything else that feels unsafe, use the emergency signpost.",
  other: "Use another phone or a computer you trust. Someone you trust can help from theirs.",
  android: "On Android, if you set up Remote Lock, you can also lock it from any web browser.",
  keepListed: "On an iPhone, don't remove it from Find My. That turns off the lock that stops someone else using it.",
  within: "Do it now if you can. On a monthly contract with a big network, calls someone else makes are usually capped at £100 if you report it within 24 hours. On pay as you go, you may not get back credit that has been used.",
  imei: "Ask the network to block the phone itself too, and to tell you its IMEI number. The police may ask for it.",
  sim: "Ask for a replacement SIM, so your number and your codes come to you again.",
  bankFirst: "Was it stolen or unlocked, or could someone know the passcode? Do step 2 first, then come back.",
  bankToo: "If a bank card was with it, call the bank even if the phone was locked.",
  codes: "If a site sends a code to the lost phone, choose another way to sign in, or wait for the new SIM.",
  bank: "Ask the bank to freeze the cards on the phone and any card that was with it, and to check for payments you don't recognise.",
  found: "Apple never contacts you to say your phone has been found. A message or call that says so, or asks for your passcode, is a scam.",
  child: "Is it a child's phone? Tell them it isn't their fault. If someone took it, ask whether they were hurt or threatened, and tell the police that too.",
  backAgain: "If someone else had it, still call the bank and change your passwords. Tell the network, the police if you reported it, and your insurer if you made a claim. Keep the new passwords.",
  police: "Call the police on 101, or report it on your police force's website. If you were threatened or hurt, or it's happening now, call 999.",
  insurer: "Look at home insurance, bank accounts and the phone contract too. Many have a time limit, so call soon.",
} as const;

export const OPEN_WORDS = { yes: "Yes, or I'm not sure", no: "No, it was locked and nobody knows the passcode" } as const;
export const CARD_WORDS = { yes: "Yes, or I'm not sure", no: "No" } as const;
export const KIND_WORDS = { lost: "Lost, as far as I know", stolen: "Stolen" } as const;
export const ACCOUNT_TICKS: Record<PhoneRecord["accounts"][number], string> = {
  email: "Change the email password first, because email can reset everything else.",
  device: "Change the Apple or Google account password on the phone. On an iPhone, still don't remove it from Find My.",
  banking: "Change the banking passwords, and remove the phone from the bank's list of devices.",
  messages: "Put the new SIM in another phone and sign back in to WhatsApp and other messaging apps. Tell people not to trust messages from the number until then.",
};
export const INSURED_WORDS = { yes: "Yes, or I'll check", no: "No" } as const;
export const PHONE_PEOPLE = { me: "Mine", adult: "Another adult’s", child: "A child’s" } as const;

const done = "Marked complete by you";
export const PHONE_STEP_WORDS: Record<PhoneStep, { title: string; done: string }> = {
  lock: { title: "Lock it and call the network", done },
  money: { title: "Protect your money", done },
  accounts: { title: "Protect your accounts", done },
  report: { title: "Report it", done },
  after: { title: "Look again later", done },
};
export const PHONE_NEXT: Record<PhoneNextId, { title: string; text: string }> = {
  lock: { title: "Lock the phone", text: "Do it from another device. If it doesn't work after a few minutes, tick it and carry on." },
  network: { title: "Call the mobile network", text: "Find the number on its website or a bill." },
  open: { title: "Could someone use it?", text: "Two quick questions in step 2, so we know who to call." },
  card: { title: "Was a bank card with it?", text: "Answer in step 2. If it was, call the bank even if the phone was locked." },
  bank: { title: "Call the bank", text: "If anyone is in danger, or was hurt or threatened, call 999 first. Then call the bank before anyone else." },
  accounts: { title: "Protect your accounts", text: "Start with email." },
  sim: { title: "Sign back in to your messaging apps", text: "Do it when the new SIM arrives. The last box in step 3 shows how." },
  police: { title: "Tell the police", text: "You may need the crime reference number for insurance." },
  insured: { title: "Is it insured?", text: "Look at home insurance and bank accounts too." },
  insurer: { title: "Call the insurer", text: "Have the police reference ready if it was stolen." },
  "check-in": { title: "Look again", text: "See step 5 for what to check." },
  finished: { title: "Nothing left to do", text: "Every step is marked complete by you, or the phone is back." },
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
