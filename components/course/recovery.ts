/**
 * Shared "if it has already happened" wording (Astra advice reviews, 20 Dec 2026). Each sentence is defined once
 * and reused, so reporting advice can change in one place. Sources read 20 Dec 2026: Ofcom and NCSC (after a scam
 * message, phishing recovery, recovering a hacked account), Report Fraud, Police Scotland, Police.uk, National
 * Crime Agency (money muling), Stop Think Fraud (identity fraud), JCQ AI Use in Assessments (Nov 2026),
 * Qualifications Scotland, DfE, NSPCC, Childline, Full Fact, Report Harmful Content.
 * Claims: CLM-2934 to 2939 and CLM-2940 onwards in content/claims/register.json.
 */

/** A suspicious link was opened (8 to 11). */
export const OPENED_YOUNG = "Tapped a link? Close it and tell a grown-up now. If you paid or gave card details, ask them to call the bank now. Don’t open the bank app on that phone.";

/** A suspicious link was opened (12 to 18 and adults). Comes before any bank-app instruction. */
export const OPENED = "Opened the link on your phone? Close it. Don’t use banking apps on that phone until it’s been checked. Money sent, payment approved, bank login, code or card details given? Call your bank or payment provider now using the number on your card or statement. Use another phone if you can. Ask it to stop the payment and block any card at risk. Don’t wait for a scan or for an adult. If someone else may be controlling the phone, disconnect it and borrow a phone or get help in person. Then contact your mobile provider if you tapped a link or installed anything on your phone. On any device, leave downloaded files closed. Get help checking the device and run a full scan if you have antivirus. If you entered nothing and nothing downloaded or installed, watch for unusual activity. For a password, use a different trusted device and follow the account steps.";

/** Codes and logins (8 to 14). */
export const ACCOUNT_YOUNG = "Never share a login or sign-in code, even with a real friend. If I already shared one, I tell a grown-up I trust now. I show them which game, school or app sent the code, and we get help from that service together.";

/** Codes and logins (12 to 18 and adults), split by what escaped. */
export const ACCOUNT_STEPS = "Tell someone you trust now. Bank details, bank code or money sent? Call your bank now. Gift card photo or code? Contact the seller now, and the card brand too if different. Keep the card, receipt and messages. School or work login? Tell their IT team now. Other password or sign-in code? On a trusted device, open the service yourself and use its account recovery now, even if there’s no alert. Locked out? Use the service’s recovery page. If your email may be compromised, secure it first: check filters and remove forwarding rules you didn’t set before resetting other accounts. Choose a new, unique password and change it anywhere you used it again. Sign out other devices and apps. Turn on two-step verification. Update your devices. Check purchases and bank activity, and tell the bank now about anything you don’t recognise. Warn contacts another way.";

/** Money already gone (8 to 11). */
export const PAID_YOUNG = "Already paid, or shared card details? Tell a grown-up now. Ask them to call the bank now, not on the phone that got the message.";

/** Money already gone (12 to 18). */
export const PAID = "Paid, or gave bank or card details? Call your bank or payment provider now using the number on your card or statement. Use another phone if you can. Ask it to stop the payment and block any card at risk. You don’t need to wait for an adult. Gift card code or photo sent? Contact the seller now, and the card brand too if different. Keep the card, receipt and messages.";

/** Where to report: live crime first, then fraud by nation. */
export const REPORT = "If someone is in immediate danger, or a serious crime is happening or has just happened, call 999 now. For non-emergency police help, call 101. For an ongoing incident, contact local police straight away. Don’t wait for an online fraud report. If you live in Scotland or the fraud happened there, call Police Scotland on 101. Otherwise, for fraud or cyber crime in England, Wales or Northern Ireland, use Report Fraud at reportfraud.police.uk or call 0300 123 2040. You can ask someone you trust to help.";

/** Forwarding suspicious messages. */
export const FORWARD = "Forward only ordinary scam messages. Never forward a private picture of someone, even to report it. Forward a suspicious SMS, or text a suspicious mobile caller’s number, to 7726 free. Forward a scam email to report@phishing.gov.uk. For a scam website, use “Report a suspicious website” at ncsc.gov.uk. Don’t open the suspect link. For an app message, report it there and block the sender. These steps don’t tell your bank.";

/**
 * Secret chats, meetings, private photos and threats. Signpost wording only: detailed harms stay on /emergency
 * under the safeguarding hold (G2) until Ben's safeguarding review. Placed before callback, tracing and correction rules.
 */
export const PRESSURE = "If someone wants a secret chat, a meeting or a private photo, or threatens me, I stop. I don’t meet them, call back, pay or send more. I tell an adult I trust now, even if I already replied. If they can’t help, I tell another. Get help with pressure or threats at keepwise.uk/emergency.";
export const SECRET = PRESSURE;

/** Correcting something I shared (ordinary news, not pictures of people). */
export const CORRECT = "For ordinary news, if I’m not sure, I ask people to pause. If I was wrong, I clearly mark the correction where I posted it, or take it down. Either way, I tell the same people: “I got the day wrong. The club says Friday. Here’s its latest notice.” For schoolwork or a poster, I give the teacher or organiser the corrected line and source.";

/** Personal details already typed into AI (8 to 11). */
export const DATA_SENT_YOUNG = "If I already typed it in, I stop and tell my grown-up straight away. We look for a delete option together. Some copies may stay.";

/** Personal details and AI (12 to 18). */
export const DATA_SENT = "Still drafting? Clear the unsent text. Already sent or uploaded it? Stop adding details and tell a trusted adult. For school, work or someone else’s records, tell the teacher, manager or data team straight away what went where and when. Don’t send it again, and follow their instructions. For your own chat, look for a delete option and ask the service what it can remove. Copies may remain. If a login went in, open that service yourself on a trusted device and start its account recovery now.";

/** Putting schoolwork right (all ages). */
export const COURSEWORK_REPAIR = "Already used help you’re unsure about? Stop. Keep your own draft and the record of help. Tell the teacher now, even if you handed it in, and ask how to put it right.";

/** Answer keys and exam leaks (12 to 18, England). */
export const EXAM_LEAK = "Don’t share an answer key. If you think exam questions have leaked, don’t pass them on. Tell the exams officer immediately, or the exam board if quicker.";

/** ID already given (12 to 18). */
export const ID_SENT = "Sent ID to someone suspicious? Stop contact. Note the account details and report it in the app. Tell someone you trust and ask the ID issuer for advice. Tell your bank now if your account may be at risk. Check for unfamiliar accounts or credit applications, and challenge any you didn’t make with the lender and the credit reference agency. Ask an adult to help if you’re under 18. If you live in Scotland or the fraud happened there, call Police Scotland on 101. Otherwise, for fraud or cyber crime in England, Wales or Northern Ireland, use Report Fraud at reportfraud.police.uk or call 0300 123 2040.";

/** Timetable or address exposed. */
export const LOCATION = "If someone has your timetable or address and you’re worried, tell home and school now. If you’re worried about telling someone at home, go to another adult you trust, such as a teacher.";

/** A change to who collects me. */
export const COLLECTION = "If who collects me changes, I show my teacher or group leader and stay with them. They use the contact details they hold. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff while they follow the collection plan. If I feel uncomfortable, I tell another adult. I don’t have to go alone.";

/** Someone at the door. */
export const DOOR = "At home, keep the door locked and let your grown-up check. If someone is trying to get in, use the emergency help in Help now.";

/** Money muling (National Crime Agency). The course makes no finding about anyone's liability. */
export const MULE_PLAN = "If someone wants to pass money through my account, I stop contact and don’t agree to receive money. If money arrives, I don’t spend, withdraw or send it on, even “back”. If I agreed, gave details, or received or moved money, I tell my bank now, including any pressure, and let the bank investigate. I tell someone I trust.";
export const MULE_REPORT = "If someone is in danger, call 999. Asked to move money for someone? Tell police on 101 and report the account where it contacted you.";

/** Wages, cash and posted items. */
export const WAGES = "Entered bank details on a payroll message? Contact payroll through work’s usual number now and ask which account your pay is going to. If it changed, ask them to stop the payment, or to contact their bank straight away if it has gone. Tell your bank too. Cash handed over? Tell the manager now and keep any receipt. Item posted? Ask the marketplace and the delivery company now whether they can stop it.";

/** A fake profile that stays up. */
export const FAKE_PROFILE = "Someone using your real account? Start the service’s account recovery now. A separate profile pretending to be you? Note its username and address. Report impersonation on the platform, keep the date and reply, then block it. Warn friends privately another way. If it’s unresolved at least 48 hours after reporting, check whether Report Harmful Content covers that platform at reportharmfulcontent.com. Under 13? Ask a parent or guardian to submit it. Include what happened and any reply. You may not get a response. Don’t wait to report abuse or danger.";

/** A source check beyond matching words (Full Fact toolkit). */
export const SOURCE_CHECK = "Who wrote it? How do they know? Is it up to date for our question? Point to the words we can use. If it really matters, look for a separate reliable check.";

/** Before any real AI tool (DfE). */
export const TOOL_CHECK = "Pretend only. Don’t open a tool. In real life, check its age rules and permissions first. For schoolwork, check this exact use with your teacher. Younger children work with a grown-up. You can work on paper.";

/** Permission to use a picture or film. */
export const PERMISSION = "Ask the teacher or organiser to check permission for this use, including the original photo or film. Check how to credit the maker. Make sure everyone shown agrees, and follow the school or club’s photo rules. If unsure, leave it out.";

/** Who can agree to sharing a picture of a young person (NSPCC). Adult note. */
export const PERMISSION_ADULT = "For the adult: for under-16s, also check agreement from someone with parental responsibility. At 16 and 17, consider the young person’s circumstances, the activity and the organisation’s rules.";

/** A schoolwork seller (JCQ coursework instructions). */
export const PAID_OFFER = "Don’t buy or submit someone else’s work. Stop contact and report the offer in the app. Paid or shared payment details? Use Help now. Tell your teacher what happened, even if you handed it in.";

/** Personal details given to someone unknown. */
export const SHARED_DETAILS = "Shared a team list, school name, birthday, address or timetable with someone you don’t know? Stop replying. Tell a trusted adult and the school or organiser now. Report the account in the app. If home is the worry, tell a teacher or another trusted adult.";

/** A stranger let into a private game or room. */
export const ROOM_ACCESS = "Already let someone into a private room? Stop chatting. Ask a trusted adult and the host to remove them, check access and report any pressure.";

/** An ordinary group picture shared without agreement (NSPCC). */
export const GROUP_PHOTO = "Shared an ordinary group picture without agreement? Ask the organiser to help take it down and ask the people you sent it to not to pass it on. Copies may remain.";

/** A key photo or gate code shared. */
export const KEY_SHARED = "Shared a key photo or gate code? Tell the person responsible for the door or gate straight away so they can check access.";

/** A number supplied by the message. */
export const CALLBACK = "We don’t know who would answer. Don’t reply or use redial. Use a trusted number you found separately. If someone else may have their phone, check face to face or ask another trusted person.";

/** A live call (NatWest, Ofcom). */
export const CALL_LINE = "Hang up. Use another phone if possible. If you only have this one, ring someone you know first to check the line is clear.";

/** Replying is never required. */
export const REPLY_RULE = "You never have to reply. If money, a login or private details have gone, get help now.";

/** Invoice or records sent to the wrong place at work. */
export const WORK_DATA = "Tell your manager or data lead now what went where and when. If your bank details went to someone suspicious, call your bank now.";
