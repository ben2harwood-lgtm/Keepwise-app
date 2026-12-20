/**
 * Shared "if it has already happened" wording (Astra advice review, 20 Dec 2026, findings 3 to 7, 10, 14, 15, 17, 22
 * and 28). Each sentence is defined once and reused, so reporting advice can change in one place.
 * Sources read 20 Dec 2026: NCSC (phishing recovery, recovering a hacked account), Ofcom (scam calls and texts),
 * Report Fraud, Police Scotland, National Crime Agency (money muling), JCQ AI Use in Assessments (Nov 2026),
 * NSPCC and Childline. Claims: CLM-2940 onwards in content/claims/register.json.
 */

/** Codes and logins (8 to 14). */
export const ACCOUNT_YOUNG = "Never share a login or sign-in code, even with a real friend. If I already shared one, I tell someone I trust now. We open the usual app ourselves, even if there’s no warning.";

/** Codes and logins (12 to 18 and adults). */
export const ACCOUNT_STEPS = "If a code or password got out: for a bank, call the bank now. For school or work, tell their IT team now. Change that password and anywhere you reused it, sign out other devices and turn on two-step verification. If you’re locked out, use the service’s account recovery. If messages went out as you, warn your contacts another way.";

/** Money already gone (8 to 11). */
export const PAID_YOUNG = "Already paid, or shared card details? Tell a grown-up now. They can call the bank with you.";

/** Money already gone (12 to 18). */
export const PAID = "Already paid, or shared bank or card details? Contact the bank or card provider now through its usual app or the number on the card, and ask them to stop any payment they can. You don’t need to wait for an adult to do this. For a gift card, contact the shop or the card company now. Keep the receipt and the messages.";

/** Where to report fraud. */
export const REPORT = "Then, with an adult, report it. In England, Wales or Northern Ireland, report fraud at reportfraud.police.uk or on 0300 123 2040. In Scotland, call Police Scotland on 101. Forward scam texts free to 7726. For a message in an app, use Report, then Block.";

/** Matched recovery: what was actually done. */
export const OPENED = "Only opened it? Close it. If you typed nothing and downloaded nothing, watch for anything unusual. Installed something? Stop using that device for payments, get help checking it and contact the bank from another device. Typed a password or card details? Act now.";

/** Pressure or threats (signpost only: detailed harms stay with /emergency under the safeguarding hold G2). */
export const PRESSURE = "If someone pressures me, threatens me or asks for a photo of me, I stop. I don’t call them back, pay or send more. I tell an adult now, even if I already sent something. The person pressuring me is responsible, not me.";

/** Secret chats and requests to meet. */
export const SECRET = "If someone online asks me to keep a secret or to meet, I don’t reply and I don’t go. I tell an adult now, even if I already replied or sent something. Together we use Report, then Block.";

/** Correcting something I shared. */
export const CORRECT = "If I’m not sure, I ask people to pause. If it’s wrong, I correct it where I posted it, or take it down and tell the same people what’s right and where that came from. If it’s on a poster or in homework, I tell the organiser or teacher.";

/** Personal details already typed into AI (8 to 11). */
export const DATA_SENT_YOUNG = "If I already typed it in, I stop and tell my grown-up straight away. We can look at the app’s settings together to delete it. Some copies may stay.";

/** Personal details already typed into AI (12 to 18). */
export const DATA_SENT = "If you already typed it in, stop adding details and tell a trusted adult. Use the app’s privacy settings to delete the chat, and ask the service what else it can remove. Some copies may remain. If it was school, work or someone else’s records, tell the teacher, manager or data team now: what was sent, where and when, without sending it again. If a login was in it, change the password now.";

/** Putting coursework right. */
export const COURSEWORK_REPAIR = "If you’ve already used help you’re unsure about, stop. Keep your drafts and your record of the help. Tell your teacher or exams officer now, even if you’ve handed it in, and ask how to put it right. Don’t share an answer key.";

/** ID or location already given. */
export const ID_SENT = "If you already sent ID, stop contact, tell someone you trust and report the account. Ask the organisation that issued the ID what to do. If you think someone may use it, report it to Report Fraud and keep an eye on your accounts. If someone has your timetable or address and you’re worried, tell home and school now.";

/** A change to who collects me. */
export const COLLECTION = "If who collects me changes, I stay with my teacher or group leader and show them. They check with my parent or carer. I don’t go off with anyone until they have.";

/** Money muling (National Crime Agency; CPS guidance means the course does not decide anyone's liability). */
export const MULE_PLAN = "If someone offers me a cut to pass money through my account, I stop contact and don’t move any money, even “back”. If I agreed, gave details or money arrived, I contact my bank now and tell someone I trust.";
export const MULE_REPORT = "Asked to move money for someone? Report the recruiter in the app, and to police on 101. In an emergency, call 999.";

/** A source check beyond matching words (Full Fact toolkit). */
export const SOURCE_CHECK = "Who wrote it? How do they know? Is it up to date for our question? Point to the words we can use. If it really matters, look for a separate reliable check.";
