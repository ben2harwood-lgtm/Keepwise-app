/**
 * Shared "if it has already happened" wording (Astra advice reviews, 20 Dec 2026). Each sentence is defined once
 * and reused, so reporting advice can change in one place. Sources read 20 Dec 2026: Ofcom and NCSC (after a scam
 * message, phishing recovery, recovering a hacked account), Report Fraud, Police Scotland, Police.uk, National
 * Crime Agency (money muling), Stop Think Fraud (identity fraud), JCQ AI Use in Assessments (Nov 2026),
 * Qualifications Scotland, DfE, NSPCC, Childline, Full Fact, Report Harmful Content.
 * Claims: CLM-2934 to 2939 and CLM-2940 onwards in content/claims/register.json.
 */

/** A suspicious link was opened (8 to 11). */
export const OPENED_YOUNG = "If someone can use your screen, stop and get a grown-up to disconnect it. Tapped a link? Close the page. Tell a grown-up you trust now. Use another phone for help. Show them which app or service sent any code. Don’t read the code out. Bank code, bank login, card details or payment made or agreed? Could someone see the bank screen? Ask your grown-up to call the bank now from another phone. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t use the banking app on this device. Game or app code? Get help from that service on another device you trust. School login? Tell school now.";

/** A suspicious link was opened (12 to 18 and adults). Comes before any bank-app instruction. */
export const OPENED = "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person. Tell an adult you trust now. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t wait for a scan. School or work login? Tell their IT team now. Another password or sign-in code? On a different device you trust, change the password now if you can still sign in, or start the service’s own account recovery if you can’t, even if you see no alert. Secure your email first if it’s at risk. Remove forwarding rules and filters you didn’t set. Change affected and reused passwords, using different ones. Only opened a link? Close it. If you entered nothing, downloaded nothing and installed nothing, watch for unusual activity. Downloaded a file? Leave it closed. Installed something someone asked you to, or think someone has access? Keep that device offline and don’t bank on it until it’s checked. Get help removing the app. Get help checking the device and run a full scan if you have antivirus. On a phone, contact your mobile provider. On a work device, tell IT now.";

/** Codes and logins (8 to 14). */
export const ACCOUNT_YOUNG = "Never share a login or sign-in code, even with a real friend. If I already shared one, I tell a grown-up I trust now and show them which game, school or app sent it. Bank code or bank login? They call the bank now. Game or app code? We get help from that service on another device we trust. School login? We tell school now.";

/** Codes and logins (12 to 18 and adults), split by what escaped. */
export const ACCOUNT_STEPS = "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person. Tell an adult you trust now. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t wait for a scan. School or work login? Tell their IT team now. Another password or sign-in code? On a different device you trust, change the password now if you can still sign in, or start the service’s own account recovery if you can’t, even if you see no alert. Secure your email first if it’s at risk. Remove forwarding rules and filters you didn’t set. Change affected and reused passwords, using different ones. Sign out other sessions and turn on two-step verification. Check purchases and bank activity, and tell your bank about anything unfamiliar. Warn contacts another way. Gift card photo or code sent? Tell a trusted adult now. Contact the card brand straight away, then the shop where you bought it. Keep the card, receipt and messages.";

/** Money already gone (8 to 11). */
export const PAID_YOUNG = "If someone can use your screen, stop and get a grown-up to disconnect it. Bank code, bank login, card details or payment made or agreed? Could someone see the bank screen? Tell a grown-up you trust now. Ask them to call the bank now from another phone. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t use the banking app on this device.";

/** Money already gone (12 to 18). */
export const PAID = "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person. Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t wait for a scan. Gift card photo or code sent? Tell a trusted adult now. Contact the card brand straight away, then the shop where you bought it. Keep the card, receipt and messages.";

/** Where to report: live crime first, then fraud by nation. */
export const REPORT = "If someone is in immediate danger, or a serious crime is happening or has just happened, call 999 now. For a crime happening now, call 999. If it isn’t an emergency, call 101. Don’t wait for an online report. If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud or cyber crime in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.";

/** Forwarding suspicious messages. */
export const FORWARD = "Forward only ordinary scam messages. Never forward a private picture or video of someone, even to report it. These don’t replace contacting your bank or the police. SMS? Forward it free to 7726. A suspicious call to your mobile? Text the word “Call” and their number to 7726. Scam email? Forward it to report@phishing.gov.uk. Scam website? Use “Report a suspicious website” at ncsc.gov.uk. Don’t open the suspect link. App message? Report it in the app, then block the sender.";

/**
 * Secret chats, meetings, private photos and threats. Signpost wording only: detailed harms stay on /emergency
 * under the safeguarding hold (G2) until Ben's safeguarding review. Placed before callback, tracing and correction rules.
 */
export const PRESSURE = "If someone wants a secret chat, a meeting or a private photo, or threatens me, I stop. I don’t meet them, call back, pay or send more. I tell an adult I trust now, even if I already replied. If they can’t help, I tell another. Get help with pressure or threats at keepwise.uk/emergency.";
export const SECRET = PRESSURE;

/** Correcting something I shared (ordinary news, not pictures of people). */
export const CORRECT = "For ordinary news, if I’m not sure, I ask people to pause. If I was wrong, I clearly mark the correction where I posted it, or take it down. Either way, I tell the same people: “I got the day wrong. The club says Friday. Here’s its latest notice.” For schoolwork or a poster, I give the teacher or organiser the corrected line and source.";

/** Personal details already typed into AI (8 to 11). */
export const DATA_SENT_YOUNG = "If I already typed it in, I stop and tell my grown-up straight away. We ask the service what it can delete. Copies may remain.";

/** Personal details and AI (12 to 18). */
export const DATA_SENT = "Still drafting? Clear the unsent text. Already sent or uploaded it? Stop adding details and tell a trusted adult. For school, work or someone else’s records, tell the teacher, manager or data team straight away what went where and when. Don’t send it again, and follow their instructions. For your own chat, ask the service what it can delete. Copies may remain. If a login went in, open that service yourself on a different device you trust. Change the password if you can still sign in, or start account recovery if you can’t.";

/** Putting schoolwork right (all ages). */
export const COURSEWORK_REPAIR = "Already used help you’re unsure about? Stop. Keep your own draft and the record of help. Tell your teacher now, even if you handed it in. Don’t change a submitted assessment yourself.";

/** Answer keys and exam leaks (12 to 18, England). */
export const EXAM_LEAK = "Don’t share an answer key. If you think exam questions have leaked, don’t pass them on. Tell the exams officer immediately, or the exam board if quicker.";

/** ID already given (12 to 18). */
export const ID_SENT = "Sent ID to someone suspicious? Stop contact. If your bank account could be at risk, call the bank now. For a timetable or school ID, tell a trusted adult and school now. If home is the worry, go straight to a teacher or another trusted adult. Report the account and ask whoever issued the ID what to do next. Check for unfamiliar accounts or credit applications, and challenge any you didn’t make with the lender and the credit reference agency. Ask an adult to help if you’re under 18. If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040.";

/** Timetable or address exposed. */
export const LOCATION = "If someone has your timetable or address and you’re worried, tell a trusted adult and school now. If home is the worry, go straight to a teacher or another trusted adult.";

/** A change to who collects me. */
export const COLLECTION = "If who collects me changes, I show my teacher or group leader and stay with them. They use the contact details they hold. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff while they follow the collection plan. If I feel uncomfortable, I tell another adult. I don’t have to go alone.";

/** Someone at the door. */
export const DOOR = "At home, keep the door locked and let your grown-up check. If someone is trying to get in, call 999 now.";

/** Money muling (National Crime Agency). The course makes no finding about anyone's liability. */
export const MULE_PLAN = "If someone wants to pass money through my account, I stop contact and don’t agree to receive money. If money arrives, I don’t spend, withdraw or send it on, even “back”. If I agreed, gave details, or received or moved money, I tell my bank now, including any pressure, and let the bank investigate. I tell someone I trust.";
export const MULE_REPORT = "If someone is in danger, call 999. Asked to receive money and pass it on for someone? Tell police on 101 and report the account where it contacted you.";

/** Wages, cash and posted items. */
export const WAGES = "Entered bank details on a payroll message? Call payroll on the usual work number now and ask where your wages are going. If the destination changed without your agreement, ask payroll to stop the payment or contact its bank immediately if it has gone. If you gave bank details or money is missing, tell your bank now too. Cash handed over? Tell the manager now and keep any receipt. If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise use Report Fraud. Item posted? Ask the delivery company now whether it can stop the parcel.";

/** A fake profile that stays up. */
export const FAKE_PROFILE = "If someone got into your real account, change the password if you can still sign in, or use the service’s account recovery if you can’t. For a separate profile pretending to be you, report impersonation on the platform. Keep the profile link, username, date and the platform’s full reply if you get one. Report it there first, then block it. Warn friends another way. Still unresolved after at least 48 hours? Check whether reportharmfulcontent.com covers the platform and send the link and any reply. Under 13? Ask a parent or guardian to submit it. You may get no reply. Don’t wait for this if there’s abuse or danger.";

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
export const SHARED_DETAILS = "Shared a team list, school name, birthday, address or timetable with someone you don’t know? Stop replying. Tell a trusted adult and the school or organiser now. Report the account in the app. If home is the worry, tell a teacher or another trusted adult.";

/** A stranger let into a private game or room. */
export const ROOM_ACCESS = "Already let someone in? Stop chatting. Ask a trusted adult and the host to remove them, check access and report any pressure.";

/** An ordinary group picture shared without agreement (NSPCC). */
export const GROUP_PHOTO = "Shared an ordinary group picture without agreement? Take down your copy. Ask the organiser to help report other copies and ask recipients not to pass it on. Copies may remain.";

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
export const LOGIN_REPAIR = "Close it. If you entered a password or gave away a code, open the service yourself on a different device you trust. Change the password if you can still sign in, or start account recovery if you can’t. For a school login, tell school IT now.";
/** A code or login already shared, with nothing opened (12 to 18). NCSC: change the password if you can sign in, recover if locked out. */
export const CODE_REPAIR = "Already shared it? If it was a bank code, call your bank now on the number on your card. Otherwise, open that app or site yourself on a device you trust. Change the password if you can still sign in, or start account recovery if you can’t. Sign out other sessions. For a school or college login, tell their IT team now.";
/** Money or a bank code already sent (8 to 11). */
export const MONEY_YOUNG = "Already sent it? Tell a grown-up you trust now. They contact the bank on the number on the card or in the banking app.";
/** Money or a bank code already sent, or a transfer made (12 to 18). */
export const MONEY_REPAIR = "Already sent the code or moved money? Call your bank now on the number on your card or statement, even if nothing has left the account. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Your bank will never ask you to move money to a “safe account”.";
/** Money received and already sent on (National Crime Agency). */
export const MULE_SENT = "Already sent it on? Tell your bank now on the number on your card or in your banking app, and tell them everything, including any pressure. Don’t send anything else, even “back”.";
/** Personal details already sent to someone you don't know. */
export const DETAILS_REPAIR = "Already sent it? Stop replying. Tell a trusted adult now, and the club or school.";
/** A list with other people's details already uploaded (8 to 11). */
export const LIST_REPAIR = "Already sent the list? Tell your grown-up and the parade leader now.";
/** A bank "confirm your details" form already filled in. */
export const BANK_FORM_REPAIR = "Already filled it in? Call the bank now on the number on the card or statement, even if nothing has left the account. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Ask them to block any card at risk.";
/** A key or door code already given away. */
export const KEY_REPAIR = "Already left it? Tell the owner straight away so they can check the door. Don’t go back for it alone.";
export const LOGIN_YOUNG = "Tell a grown-up you trust now. Show them which service it was. On a device you trust, change the password if you can still sign in, or start account recovery if you can’t. For a school login, tell school now.";
export const MUM_CODE_REPAIR = "Already read it out? Tell Mum now. On a device she trusts, she changes the password if she can still sign in, or starts account recovery if she can’t.";
export const CARD_REPAIR = "Already paid, approved it or entered card details? Call your bank or card provider now on the number on your card or statement. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Ask them to stop the payment and block the card.";
export const PAYROLL_REPAIR = "Already gave bank details? Call your bank now. Contact payroll on the usual work number straight away too. Ask where your wages are going. If that changed without your agreement, ask payroll to stop payment or contact its bank immediately if sent.";
export const TILL_REPAIR = "Tell your manager now and keep the receipt.";
export const ESSAY_REPAIR = "Paid or shared payment details? Call your bank or payment provider now. Then report the offer and tell your teacher, even if you handed the work in.";

/**
 * The first action for each Help now section, for the end of a session (Astra round 7, finding 21). One line per
 * heading; the complete steps stay one step away in Help now and on the paper help sheet.
 */
export const FIRST_STEPS = [
  "Already happened? Do the first step now. Help now has the rest.",
  "Someone can see or control my screen: disconnect that device from the internet now.",
  "Money: call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them.",
  "My account: for a bank code or bank login, call the bank now, as in the money step. For any other login, use a different device you trust: change the password, or recover the account if you can’t sign in.",
  "A link: close it. Leave any download closed.",
  "My photo or ID: tell a trusted adult now.",
  "Report it: if someone is in danger now, call 999.",
] as const;

/** The same first actions for 8 to 11. */
export const FIRST_STEPS_YOUNG = [
  "Already happened? Do this now. Help now has the rest.",
  "Someone can use my screen? Stop and get a grown-up to disconnect it.",
  "Money, a bank code or card details? Tell a grown-up you trust now. They call the bank.",
  "A game, school or app login? Tell a grown-up you trust now. On a device you trust, change the password if you can still sign in, or start account recovery if you can’t. For a school login, tell school now.",
  "Tapped a link? Close the page and tell a grown-up you trust.",
  "A photo or ID? Tell a trusted adult now.",
  "Someone in danger now? Call 999.",
] as const;
