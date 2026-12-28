/**
 * Shared "if it has already happened" wording (Astra advice reviews, 20 Dec 2026). Each sentence is defined once
 * and reused, so reporting advice can change in one place. Sources read 20 Dec 2026: Ofcom and NCSC (after a scam
 * message, phishing recovery, recovering a hacked account), Report Fraud, Police Scotland, Police.uk, National
 * Crime Agency (money muling), Stop Think Fraud (identity fraud), JCQ AI Use in Assessments (Nov 2026),
 * Qualifications Scotland, DfE, NSPCC, Childline, Full Fact, Report Harmful Content.
 * Claims: CLM-2934 to 2939 and CLM-2940 onwards in content/claims/register.json.
 */

/** A suspicious link was opened (8 to 11). */
export const OPENED_YOUNG = "If anyone is in immediate danger or someone is threatening violence, call 999 now. If someone watching or controlling your screen makes you feel afraid, tell a grown-up you trust in private before changing anything. Use a phone they can’t check or speak in person. Otherwise, if someone is using your screen from somewhere else, get a grown-up you trust to disconnect it from the internet now. Tapped a link? Close the page. Tell a grown-up you trust now. If the grown-up with you is part of the worry, tell another, such as a teacher. Use another phone for help. Show them which app or service sent any code. Don’t read the code out. Bank code, bank login, card details or payment made or agreed? Could someone see the bank screen? Ask your grown-up to call the bank now. If it started with a call, they hang up and use another phone. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t use the banking app on this device. Game or app code? Get help from that service on another device you trust. School login? Tell school now.";

/** A suspicious link was opened (12 to 18 and adults). Comes before any bank-app instruction. */
export const OPENED = "If anyone is in immediate danger or someone is threatening violence, call 999 now. Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now. Turn off Wi-Fi and mobile data and unplug any network cable. Then use a different phone if you can. Tell an adult you trust now. Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away. Don’t wait for a scan. School or work login? Tell their IT team now. Another account? If someone may have access to your email, secure that first. Use another device you trust. Open the app or website yourself. If you can sign in, change the password. If you can’t, use its account recovery, even if you see no alert. Remove forwarding rules and filters you didn’t set. Change any reused passwords, using different ones. Only opened a link? Close it. If you entered nothing, downloaded nothing and installed nothing, watch for unusual activity. Already opened a download, or installed something someone asked you to? Stop using it. Keep that device offline if you can do that without risk, and don’t bank on it until it’s checked. Get help from someone you trust, not from the sender. On a work or school device, tell IT now.";

/** Codes and logins (8 to 14). */
export const ACCOUNT_YOUNG = "Never share a login or sign-in code, even with a real friend. If I already shared one, I tell a grown-up I trust now and show them which game, school or app sent it. If the grown-up with me is part of the worry, I tell another, such as a teacher. Bank code or bank login? They call the bank now. Game or app code? We get help from that service on another device we trust. School login? We tell school now.";

/** Codes and logins (12 to 18 and adults), split by what escaped. */
export const ACCOUNT_STEPS = "If anyone is in immediate danger or someone is threatening violence, call 999 now. Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now. Turn off Wi-Fi and mobile data and unplug any network cable. Then use a different phone if you can. Tell an adult you trust now. Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away. Don’t wait for a scan. School or work login? Tell their IT team now. Another account? If someone may have access to your email, secure that first. Use another device you trust. Open the app or website yourself. If you can sign in, change the password. If you can’t, use its account recovery, even if you see no alert. Remove forwarding rules and filters you didn’t set. Change any reused passwords, using different ones. Sign out other sessions and turn on two-step verification. Check purchases and bank activity, and tell your bank about anything unfamiliar. Warn contacts another way. Gift card photo or code sent? Contact the shop or service that sold the gift card straight away, and the card brand if it’s different. Ask whether the card can be stopped. Tell a trusted adult. Keep the card and receipt. Don’t save or forward private pictures or videos.";

/** Money already gone (8 to 11). */
export const PAID_YOUNG = "If anyone is in immediate danger or someone is threatening violence, call 999 now. If someone watching or controlling your screen makes you feel afraid, tell a grown-up you trust in private before changing anything. Use a phone they can’t check or speak in person. Otherwise, if someone is using your screen from somewhere else, get a grown-up you trust to disconnect it from the internet now. Bank code, bank login, card details or payment made or agreed? Could someone see the bank screen? Tell a grown-up you trust now. If the grown-up with you is part of the worry, tell another, such as a teacher. Ask them to call the bank now. If it started with a call, they hang up and use another phone. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t use the banking app on this device.";

/** Money already gone (12 to 18). */
export const PAID = "If anyone is in immediate danger or someone is threatening violence, call 999 now. Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now. Turn off Wi-Fi and mobile data and unplug any network cable. Then use a different phone if you can. Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away. Don’t wait for a scan. Gift card photo or code sent? Contact the shop or service that sold the gift card straight away, and the card brand if it’s different. Ask whether the card can be stopped. Tell a trusted adult. Keep the card and receipt. Don’t save or forward private pictures or videos.";

/** Where to report: live crime first, then fraud by nation. */
export const REPORT = "If anyone is in immediate danger or someone is threatening violence, call 999 now. For police help that isn’t an emergency, call 101. Don’t wait for an online report. If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud or cyber crime in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040. In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could preserve evidence or prevent a loss. You can ask someone you trust to help.";

/** Forwarding suspicious messages. */
export const FORWARD = "Only forward a scam text or email if it has no pictures or videos, passwords or sign-in codes. Never forward a private picture or video, even to report it. If you’re unsure, ask a trusted adult. These don’t replace contacting your bank or the police. Scam text message? Forward it free to 7726. A suspicious call to your mobile? Text the word “Call” and their number to 7726. Scam email? Forward it to report@phishing.gov.uk. Scam website? Use “Report a suspicious website” at ncsc.gov.uk. Don’t open the suspect link. App message? Report it in the app, then block the sender.";

/**
 * Secret chats, meetings, private photos and threats. Signpost wording only: detailed harms stay on /emergency
 * under the safeguarding hold (G2) until Ben's safeguarding review. Placed before callback, tracing and correction rules.
 */
export const PRESSURE = "If someone wants a secret chat, a meeting or a private photo, or threatens me, I stop. I don’t meet them, call back, pay or send more. I tell an adult I trust now, even if I already replied. If they can’t help, or the worry is about the adult with me, I tell someone else, such as a teacher, or call Childline on 0800 1111. Get help with pressure or threats at keepwise.uk/emergency.";
export const SECRET = PRESSURE;

/** Correcting something I shared (ordinary news, not pictures of people). */
export const CORRECT = "For ordinary news, if I’m not sure, I ask people to pause. If I was wrong, I clearly mark the correction where I posted it, or take it down. Either way, I tell the same people: “I got the day wrong. The club says Friday. Here’s its latest notice.” For schoolwork or a poster, I give the teacher or organiser the corrected line and source.";

/** Personal details already typed into AI (8 to 11). */
export const DATA_SENT_YOUNG = "If I already typed it in, I stop and tell a grown-up I trust straight away. We ask the service what it can delete. Copies may remain.";

/** Personal details and AI (12 to 18). */
export const DATA_SENT = "Still drafting? Clear the unsent text. Already sent or uploaded it? Stop adding details. If a login or code went in: Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise: bank login or code? Call your bank now on the number on your card or statement. Don’t wait for an adult or a reply from the app. School or work login? Tell their IT team now. Another password or code? Use a different device you trust to change the password, or start account recovery if you can’t sign in. Tell a trusted adult. For school, work or someone else’s records, tell the teacher, manager or data team straight away what went where and when. Don’t send it again, and follow their instructions. For your own chat, ask the service what it can delete after those steps. Copies may remain.";

/** Putting schoolwork right (all ages). */
export const COURSEWORK_REPAIR = "Already used help you’re unsure about? Stop. Keep your own draft and the record of help. Tell your teacher now, even if you handed it in. Don’t change a submitted assessment yourself.";

/** Answer keys and exam leaks (12 to 18, England). */
export const EXAM_LEAK = "Don’t share an answer key. If you think exam questions have leaked, don’t pass them on. Tell the exams officer immediately, or the exam board if quicker.";

/** ID already given (12 to 18). */
export const ID_SENT = "Sent ID to someone suspicious? Stop contact. If your bank account could be at risk, call the bank now. For a timetable or school ID, tell a trusted adult and school now. If home is the worry, go straight to a teacher or another trusted adult. Report the account and ask whoever issued the ID what to do next. Under 18? Ask a trusted adult to help you contact the organisation that issued the ID and the credit reference agencies. If you’re 18 or over, check your credit reports and challenge any applications you didn’t make. If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040.";

/** Timetable or address exposed. */
export const LOCATION = "If someone has your timetable or address and you’re worried, tell a trusted adult and school now. If home is the worry, go straight to a teacher or another trusted adult.";

/** A change to who collects me. */
export const COLLECTION = "If who collects me changes, I show my teacher or group leader and stay with them. They use the contact details they hold. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff while they follow the collection plan. If I feel uncomfortable, I tell another adult. I don’t have to go alone.";

/** Someone at the door. */
export const DOOR = "At home, keep the door locked and let your grown-up check. If someone is trying to get in, call 999 now.";

/** Money muling (National Crime Agency). The course makes no finding about anyone's liability. */
export const MULE_PLAN = "If someone wants to pass money through my account, I stop contact and don’t agree to receive money. If money arrives, I don’t spend, withdraw or send it on, even “back”. If I agreed, gave details, or received or moved money, I tell my bank now, including any pressure, and let the bank investigate. I tell someone I trust. I report anyone recruiting me to the police on 101 and to the platform.";
export const MULE_REPORT = "If someone is in danger, call 999. Asked to receive money and pass it on for someone? Tell police on 101 and report the account where it contacted you.";

/** Wages, cash and posted items. */
export const WAGES = "Entered bank details on a payroll message? Call your bank now on the number on your card or statement. Then call payroll on the usual work number and ask where your wages are going. If the destination changed without your agreement, ask payroll to stop the payment or contact its bank immediately if it has gone. Cash handed over? If the collector is still there or nearby, or anyone is in danger, call 999 now. If it happened at work, tell a manager you trust. Keep any receipt. If you live in Scotland or it happened there, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. In Northern Ireland, call police directly if the fraud is still happening, it happened in the last 24 hours, you know who did it and they live in Northern Ireland, the person targeted is vulnerable, or police could preserve evidence or prevent a loss. Call 101, or 028 9065 0222 from Tesco Mobile or giffgaff in Northern Ireland. For other cases, use Report Fraud. Item posted? Ask the delivery company now whether it can stop the parcel.";

/** A fake profile that stays up. */
export const FAKE_PROFILE = "If there’s abuse, threats or danger, get help now. Don’t wait for the app. If someone got into your real account: Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, change the password if you can still sign in, or use the service’s account recovery if you can’t. For a separate profile pretending to be you, report impersonation on the platform, then block it. If you can do it without opening any pictures or videos, note the username, link and date. Warn friends another way. In the UK, Report Harmful Content, run by SWGfL, offers advice about non-criminal harmful content. If the problem continues, check its reporting page for how long to wait before asking for a review. Anyone aged 13 or over can report for themselves. For a child under 13, a parent or guardian can fill in the form for them. If asking a parent or guardian could put you at risk, tell another adult you trust, such as a teacher, or contact Childline. The service may not reply.";

/** A source check beyond matching words (Full Fact toolkit). */
export const SOURCE_CHECK = "Who wrote it? How do they know? Is it up to date for our question? Point to the words we can use. If it really matters, look for a separate reliable check.";

/** Before any real AI tool (DfE). */
export const TOOL_CHECK = "Pretend only. Keep the tool closed. For real work, check the age rule and permission with your adult. Ask your teacher about this exact task. You can use paper instead.";

/** Permission to use a picture or film. */
export const PERMISSION = "Ask the teacher or organiser to check permission for this use, including the original photo or film. Check how to credit the maker. Make sure everyone shown agrees, and follow the school or club’s photo rules. If unsure, leave it out.";

/** Who can agree to sharing a picture of a young person (NSPCC). Adult note. */
export const PERMISSION_ADULT = "For the adult: for under-16s, also check agreement from someone with parental responsibility. At 16 and 17, consider the young person’s circumstances, the activity and the organisation’s rules.";

/** A schoolwork seller (JCQ coursework instructions). */
export const PAID_OFFER = "Paid or shared payment details? Call your bank or payment provider now. Haven’t paid? Don’t reply or buy it. Report the offer in the app or forward an ordinary scam text to 7726. If you used the work, keep your draft and tell your teacher now, even after submission.";

/** Personal details given to someone unknown. */
export const SHARED_DETAILS = "If home is the worry, tell a teacher or another trusted adult. Shared a team list, school name, birthday, address or timetable with anyone who might misuse it? Stop replying. Tell a trusted adult and the school or organiser now. Report the account in the app.";

/** A stranger let into a private game or room. */
export const ROOM_ACCESS = "Already let someone in? Stop chatting. Ask a trusted adult and the host to remove them, check access and report any pressure.";

/** An ordinary group picture shared without agreement (NSPCC). */
export const GROUP_PHOTO = "Shared an ordinary group picture without agreement? Take down your copy. Ask the organiser, or someone else you trust if the organiser is involved, to help report other copies and ask recipients not to pass it on. Copies may remain.";

/** A key photo or gate code shared. */
export const KEY_SHARED = "Shared a key photo or gate code? Tell a grown-up you trust straight away so they can check who can get in.";

/** A number supplied by the message. */
export const CALLBACK = "We don’t know who would answer. Don’t reply or use redial. Hang up. For a call, use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Use a trusted number you found separately. No answer, or someone else might have that phone? Check face to face or ask another trusted person. Keep the code private either way.";

/** A live call (NatWest, Ofcom). */
export const CALL_LINE = "Hang up. Use another phone if possible. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them.";

/** Replying is never required. */
export const REPLY_RULE = "You never have to reply. If money, a login or private details have gone, get help now.";

/** Invoice or records sent to the wrong place at work. */
export const WORK_DATA = "Already uploaded it? Tell your manager or data lead immediately what went where and when. If your bank details might be misused, call your bank now too.";

/** Immediate repairs shown first on a risky choice (Astra advice review round 7, findings 3 and 4). */
export const LOGIN_REPAIR = "Close it. Entered a bank login or code? Call your bank now on the number on your card or statement. School login? Tell school IT now. Another password or code? Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, open the service yourself on a different device you trust. Change the password if you can still sign in, or start account recovery if you can’t.";
/** A code or login already shared, with nothing opened (12 to 18). NCSC: change the password if you can sign in, recover if locked out. */
export const CODE_REPAIR = "Already shared it? If it was a bank code or bank login, follow the Money steps in Help now straight away. For any other login: Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, use a device you trust. If someone may have access to your email, secure that first. Then open that app or site yourself. Change the password if you can still sign in, or start account recovery if you can’t. Sign out other sessions. For a school or college login, tell their IT team now.";
/** Money or a bank code already sent (8 to 11). */
export const MONEY_YOUNG = "Already sent real money? Stop the practice and use the Money steps in Help now straight away. If you’re 12 or over and can call the bank yourself, do it now on the number on your card or statement. Don’t wait for a grown-up. If you’re younger, or the bank needs the adult who manages the account, tell a grown-up you trust now so they can help you call. If they’re part of the worry, tell another.";
/** Money or a bank code already sent, or a transfer made (12 to 18). */
export const MONEY_REPAIR = "Already sent the code or moved money? Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Then call your bank now on the number on your card or statement, even if nothing has left the account. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away. Your bank will never call and ask you to move your money to a new account.";
/** Money received and already sent on (National Crime Agency). */
export const MULE_SENT = "Already sent it on? Tell your bank now on the number on your card or in your banking app, and tell them everything, including any pressure. Don’t send anything else, even “back”.";
/** Personal details already sent to someone you don't know. */
export const DETAILS_REPAIR = "Already sent it? Stop replying. Tell an adult you trust now. If home is the worry, tell a teacher or another trusted adult. Tell the school or club if the message is about them.";
/** Personal details typed into a game form. */
export const GAME_DETAILS_REPAIR = "If you really sent those details, stop and tell a trusted adult now. Ask them to help contact the game about removing them. If you shared your school or someone could find you, tell a trusted teacher too.";
/** A list with other people's details already uploaded (8 to 11). */
export const LIST_REPAIR = "Already sent the list? Tell a grown-up you trust and the parade leader now. If the grown-up with you is part of the worry, tell another, such as a teacher.";
/** A bank "confirm your details" form already filled in. */
export const BANK_FORM_REPAIR = "Already filled it in? Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Then call the bank now on the number on the card or statement, even if nothing has left the account. Ask them to block any card at risk.";
/** A key or door code already given away. */
export const KEY_REPAIR = "Already left it? Tell the owner straight away so they can check the door. Don’t go back for it alone.";
export const LOGIN_YOUNG = "Tell a grown-up you trust now. If the grown-up with you is part of the worry, tell another, such as a teacher. Show them which service it was. If someone you’re afraid of might check your device or accounts, tell a grown-up you trust in private before changing anything. On a device you trust, they change the password if they can still sign in, or start account recovery if they can’t. For a school login, tell school now.";
export const MUM_CODE_REPAIR = "Already read it out? Tell Mum now, or another grown-up you trust. Say which service sent it without repeating the code. A bank code means calling the bank now on the number on the card or statement. For school or work, tell their IT team now. For another account, Mum uses a different device she trusts to change the password or start that service’s recovery.";
export const CARD_REPAIR = "If you think anyone is in immediate danger, hang up and call 999 now. Don’t wait. Deal with the payment after that. Already paid, approved it or entered card details? Still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Then call your bank or card provider now on the number on your card or statement. Ask them to stop the payment and block the card.";
export const PAYROLL_REPAIR = "Already gave bank details? Call your bank now. Contact payroll on the usual work number straight away too. Ask where your wages are going. If that changed without your agreement, ask payroll to stop payment or contact its bank immediately if sent.";
export const TILL_REPAIR = "Tell your manager now and keep the receipt.";
export const ESSAY_REPAIR = "Paid or shared payment details? Call your bank or payment provider now. Then report the offer and tell your teacher, even if you handed the work in.";

/**
 * The first action for each Help now section, for the end of a session (Astra round 7, finding 21). One line per
 * heading; the complete steps stay one step away in Help now and on the paper help sheet.
 */
export const FIRST_STEPS = [
  "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
  "Already happened? Do the first step now. Help now has the rest.",
  "If someone you’re afraid of might be watching or controlling your device, get help first in person or on a phone they can’t check. Don’t disconnect or change passwords until you have that help. Otherwise, if someone is controlling your device without your permission, disconnect it from the internet now.",
  "Money: still on a suspicious call? Hang up. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Then call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away.",
  "My account: for a bank code or bank login, use the money step. For any other login: Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, use a device you trust. If someone may have access to your email, secure that first. Then change the password, or recover the account if you can’t sign in.",
  "A link: close it. Entered details? Use the money or account step. Leave any download closed.",
  "My photo or ID: tell a trusted adult now. Someone pressuring or threatening you? Stop replying and don’t send anything else.",
  "Report it: tell an adult you trust. If they can’t help, or they’re part of the worry, tell another.",
] as const;

/** The same first actions for 8 to 11. */
export const FIRST_STEPS_YOUNG = [
  "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
  "Already happened? Do this now. Help now has the rest.",
  "If someone watching or controlling your screen makes you feel afraid, tell a grown-up you trust in private before changing anything. Use a phone they can’t check or speak in person. Otherwise, if someone is using your screen from somewhere else, get a grown-up you trust to disconnect it from the internet now.",
  "Money, a bank code or card details? Tell a grown-up you trust now. They call the bank.",
  "A game, school or app login? Tell a grown-up you trust now. If someone you’re afraid of might check your device or accounts, tell a grown-up you trust in private before changing anything. On a device you trust, they change the password if they can still sign in, or start account recovery if they can’t. For a school login, tell school now.",
  "Tapped a link? Close the page and tell a grown-up you trust.",
  "A photo or ID? Tell a trusted adult now. If the grown-up with you is part of the worry, tell another, such as a teacher.",
  "Want to tell someone? Tell a grown-up you trust. If they can’t help, or they’re part of the worry, tell another.",
] as const;
