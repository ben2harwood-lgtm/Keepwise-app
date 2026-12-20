/**
 * Shared "if it has already happened" wording (Astra advice reviews, 20 Dec 2026). Each sentence is defined once
 * and reused, so reporting advice can change in one place. Sources read 20 Dec 2026: Ofcom and NCSC (after a scam
 * message, phishing recovery, recovering a hacked account), Report Fraud, Police Scotland, Police.uk, National
 * Crime Agency (money muling), Stop Think Fraud (identity fraud), JCQ AI Use in Assessments (Nov 2026),
 * Qualifications Scotland, DfE, NSPCC, Childline, Full Fact, Report Harmful Content.
 * Claims: CLM-2934 to 2939 and CLM-2940 onwards in content/claims/register.json.
 */

/** A suspicious link was opened (8 to 11). */
export const OPENED_YOUNG = "Tapped a link? Close it and tell a grown-up now. Ask them to use another phone for the bank.";

/** A suspicious link was opened (12 to 18 and adults). Comes before any bank-app instruction. */
export const OPENED = "Opened the link on your phone? Close it, and don’t use that phone for banking until it’s been checked. Entered nothing and downloaded nothing? Watch for unusual activity. Downloaded a file? Don’t open it. If you downloaded or installed anything, get help checking the device, and run a full scan if you have antivirus software. Typed a password? Use a different trusted device to change it wherever you used it.";

/** Codes and logins (8 to 14). */
export const ACCOUNT_YOUNG = "Never share a login or sign-in code, even with a real friend. If I already shared one, I tell a grown-up I trust now. Together we get help from the game, school or app that sent the code.";

/** Codes and logins (12 to 18 and adults), split by what escaped. */
export const ACCOUNT_STEPS = "Bank code? Contact your bank now. School or work login? Tell their IT team now. Any other sign-in code or password? Open the service yourself on a trusted device and start account recovery now. Then change that password and anywhere you reused it, sign out other devices and apps, and turn on two-step verification. If someone got into your email, check filters and remove forwarding rules you didn’t set. Check for unfamiliar purchases. If messages went out as you, warn your contacts another way.";

/** Money already gone (8 to 11). */
export const PAID_YOUNG = "Already paid, or shared card details? Tell a grown-up now. They can call the bank from another phone with you.";

/** Money already gone (12 to 18). */
export const PAID = "Paid, or gave bank or card details? Call your bank now from another phone, using the number on your card, and ask it to stop any payment it can. You don’t need to wait for an adult. Gift card code or photo sent? Contact the shop or gift card company now. Keep the card, receipt and messages.";

/** Where to report: live crime first, then fraud by nation. */
export const REPORT = "If a crime is happening now, call 999. For other police help, call 101. For a fraud or account break-in that has already happened: in England, Wales or Northern Ireland, report it at reportfraud.police.uk or on 0300 123 2040. If you live in Scotland or it happened there, call Police Scotland on 101. You can ask someone you trust to help.";

/** Forwarding suspicious messages. */
export const FORWARD = "Forward suspicious texts, or text the caller’s number, free to 7726. Forward suspicious emails to report@phishing.gov.uk. In an app, report the message or profile, then block the sender. These steps don’t tell your bank.";

/**
 * Secret chats, meetings, private photos and threats. Signpost wording only: detailed harms stay on /emergency
 * under the safeguarding hold (G2) until Ben's safeguarding review. Placed before callback, tracing and correction rules.
 */
export const PRESSURE = "If someone wants a secret chat, a meeting or a private photo, or threatens me, I stop. I don’t meet them, call back, pay or send more. I tell an adult I trust now, even if I already replied. If they can’t help, I tell another. Help now has the reporting routes.";
export const SECRET = PRESSURE;

/** Correcting something I shared (ordinary news, not pictures of people). */
export const CORRECT = "For ordinary news, if I’m not sure, I ask people to pause. If I was wrong, I clearly mark the correction where I posted it, or take it down. Either way, I tell the same people: “I got the day wrong. The club says Friday. Here’s its latest notice.” For schoolwork or a poster, I give the teacher or organiser the corrected line and source.";

/** Personal details already typed into AI (8 to 11). */
export const DATA_SENT_YOUNG = "If I already typed it in, I stop and tell my grown-up straight away. We look for a delete option together. Some copies may stay.";

/** Personal details and AI (12 to 18). */
export const DATA_SENT = "Still drafting? Clear the unsent text. Already sent or uploaded it? Stop adding details and tell a trusted adult. For school, work or someone else’s records, tell the teacher, manager or data team straight away what went where and when. Don’t send it again, and follow their instructions. For your own chat, look for a delete option and ask the service what it can remove. Copies may remain. If a login went in, follow the account steps now.";

/** Putting schoolwork right (all ages). */
export const COURSEWORK_REPAIR = "Already used help you’re unsure about? Stop. Keep your own draft and the record of help. Tell the teacher now, even if you handed it in, and ask how to put it right.";

/** Answer keys and exam leaks (12 to 18, England). */
export const EXAM_LEAK = "Don’t share an answer key. If you think exam questions have leaked, don’t forward them. Tell your exams officer or the exam board straight away.";

/** ID already given (12 to 18). */
export const ID_SENT = "Sent ID to someone suspicious? Stop contact. Note the account details and report it in the app. Tell someone you trust and ask the ID issuer for advice. Tell your bank now if your account may be at risk. Check for unfamiliar accounts or credit applications, and challenge any you didn’t make with the lender and the credit reference agency. Ask an adult to help if you’re under 18. If you live in Scotland or the fraud happened there, call Police Scotland on 101. For fraud in England, Wales or Northern Ireland, use reportfraud.police.uk or 0300 123 2040.";

/** Timetable or address exposed. */
export const LOCATION = "If someone has your timetable or address and you’re worried, tell home and school now. If you’re worried about telling someone at home, go to another adult you trust, such as a teacher.";

/** A change to who collects me. */
export const COLLECTION = "If who collects me changes, I stay with my teacher or group leader and show them. They use the contact details they hold. I only go when staff confirm who is allowed to collect me. If nobody answers, I stay with staff while they follow the collection plan.";

/** Someone at the door. */
export const DOOR = "At home, keep the door locked and let your grown-up check. If someone is trying to get in, use the emergency help in Help now.";

/** Money muling (National Crime Agency). The course makes no finding about anyone's liability. */
export const MULE_PLAN = "If someone wants to pass money through my account, I stop contact and don’t agree to receive money. If money arrives, I don’t spend, withdraw or send it on, even “back”. If I agreed, gave details, or received or moved money, I tell my bank now, including any pressure, and let the bank investigate. I tell someone I trust.";
export const MULE_REPORT = "Asked to move money for someone? Report it in the app and to police on 101. If someone is in danger, call 999.";

/** Wages, cash and posted items. */
export const WAGES = "Entered bank details on a payroll message? Contact payroll through work’s usual number now and ask which account your pay is going to. If it changed, ask them to stop the payment, or to contact their bank straight away if it has gone. Tell your bank too. Cash handed over? Tell the manager now and keep any receipt. Item posted? Ask the marketplace and the delivery company now whether they can stop it.";

/** A fake profile that stays up. */
export const FAKE_PROFILE = "For a fake profile, keep the username, profile address and the date you reported it. If the platform hasn’t resolved it after at least 48 hours, you can ask Report Harmful Content for a review. Under 13? Ask a parent or guardian to submit it. A reply isn’t certain. Don’t wait to report danger or abuse.";

/** A source check beyond matching words (Full Fact toolkit). */
export const SOURCE_CHECK = "Who wrote it? How do they know? Is it up to date for our question? Point to the words we can use. If it really matters, look for a separate reliable check.";

/** Before any real AI tool (DfE). */
export const TOOL_CHECK = "We’re pretending. Before using a real tool, check its age rules, the permissions it needs and what your teacher allows for this task. A grown-up leads it for younger children. You can always work without it.";

/** Permission to use a picture or film. */
export const PERMISSION = "Ask the teacher or organiser to check permission for this use, including the original photo or film. Check how to credit the maker. Make sure everyone shown agrees, and follow the school or club’s photo rules. If unsure, leave it out.";

/** Who can agree to sharing a picture of a young person (NSPCC). Adult note. */
export const PERMISSION_ADULT = "For the adult: for under-16s, check parent or carer agreement too. For 16 and 17 year olds, consider the circumstances and the organisation’s policy.";
