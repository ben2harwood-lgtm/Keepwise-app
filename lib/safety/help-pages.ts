import { EMERGENCY_LINES, FIRST_HOUR_LINES, HURT_CHILD_HELP } from "./help-page-lines";
import { helpPagesHeld } from "./help-pages-held";
import { MISSING_CHILD_HELP } from "./missing-child-help";
import { BULLYING_HELP, PICTURE_HELP } from "./picture-help";

export { helpPagesHeld };

/**
 * The words of /emergency, /first-hour and the help on /topics/online-harms, rebuilt after Astra's joined safeguarding check.
 * HELD in help-pages-held.ts.
 */

/** The same help in the same words, wherever it appears on these pages. */
export const HELP = {
  THRESHOLD: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.",
  NO_VOICE: "Can't speak or hear?",
  MEDICAL: "Call 999 now for a serious injury or possible overdose, even if the person seems well. Call 999 if you can't keep yourself or someone else safe.",
  LOW: "Worried about self-harm but safe for now? Get urgent help now.",
  CHECKED: "Someone checking this device or account may see visits and calls. Use one they can't check or ask someone safe in person. Other ways to get help. Under 19? Call Childline free any time on 0800 1111.",
  PRIVATE: "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes.",
  MEET: "Pressured to meet? If you or your child are going there, already there or the child is missing, call 999 now. Don't go to the meeting.",
  TRUSTED: "Tell an adult you trust now. If they don't help, try another. Don't tell anyone you fear. You can sign or use a communication aid. Under 19? Call Childline on 0800 1111. Ask who might be told.",
  PRESSURE: "Threats or pressure for money, pictures or a meeting? Don't pay, send anything or meet. Get blackmail help now.",
  THREATS: "Threats to share a picture, video or secret, or sexual pressure? Don't pay or send anything. Get blackmail help now.",
  PICTURE_RULE: "Don't ask to see pictures. Could it be a nude or sexual picture or video of someone under 18 when it was made, even a fake? Don't open, save, screenshot, record, copy, download, show or share it. Already have it? Ask police now what to do. Follow their instructions.",
  PICTURE: "Get picture help. Don't open anything to check.",
  STAFF: "If school staff may be involved or contacting school could put someone at risk, ask police now who it's safe to tell. Don't contact school until then.",
  LEAD: "If any child may be unsafe and school staff aren't involved, tell the safeguarding lead today if safe, even without agreement. Explain why. If it can't wait, call police now.",
  COLLECTOR: "Danger, threats of violence or can't stay safe? Scammer there or someone coming for cash, cards or valuables? Get away if you can and call 999 now. Don't risk injury to protect valuables. Live in Scotland or did it happen there? Call 999 now if the scam is happening right now. Use another line if possible. Hang up on the scammer if safe. Can't get through or still connected? If safe, ask someone nearby to call 999.",
  COURIER: "Your bank or the police will never come to your home to collect money or your card. If safe, don't hand anything over.",
  HANG_UP: "If safe, hang up and stop replying. Don't send money or codes.",
  SCREEN: "Can the scammer see or control your screen, or did you install an app they suggested? Keep a way to get help. If safe, disconnect that device now. Turn off its Wi-Fi and mobile data. Unplug any network cable from that device. Don't bank on it.",
  LANDLINE: "Hang up. Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.",
  MULE: "Asked to lend your account or pass on money? Even if you agreed, don't move or spend it. Tell your bank and police now. Children, tell a trusted adult too.",
  REMOVE_APP: "If safe, remove only the scammer's app. Unsure? Get help first. Keep communication aids.",
  WARN: "If safe, warn people at risk. Skip anyone you fear.",
  NO_PHONE: "No safe phone or credit? Ask someone safe in person to help you call.",
  TELL_BANK: "Tell the bank what happened in a way that works for you. Ask for more time or another way to answer if you need it.",
  TEXT_7726: "If safe and already sure it's text only, forward a scam text to 7726 free.",
  OTHER_BULLYING: "Other bullying? If stopping contact, reporting or blocking could put you at risk, get help privately first. Otherwise stop replying and block them. Only report the account if safe without sending images. No proof needed.",
  NEXT_STEPS: "See what to say when you call, and how to stay safe tonight.",
} as const;

/** For someone who can't make a voice call. Reached from every card, and never behind the closed abuse at home card. */
export const NO_VOICE_HELP = {
  TITLE: "Need police but can't speak safely?",
  MOBILE: "Call 999 and listen. On a mobile, press 55 when asked. This connects you to police. Pressing 55 doesn't tell them where you are.",
  LANDLINE: "On a landline, stay on the line. Make a sound or give your location only if safe.",
  BSL: { lead: "British Sign Language?", rest: "Use 999bsl.co.uk or the 999 BSL app with internet access." },
  RELAY: { lead: "Relay UK set up?", rest: "Tap 999 in the app, confirm, then Join when asked." },
  TEXTPHONE: { lead: "Textphone?", rest: "Dial 18000." },
  FAILS: "If one way fails, try another now or ask someone safe to call 999.",
  TEXT: "Only if your mobile number is already registered for emergencySMS and nothing else works, text 999 with the service, emergency and location. A delivery report isn't confirmation. No reply after a couple of minutes? Try another route now.",
  NOT_EMERGENCY: "Not an emergency? In the Relay UK smartphone app, enter 101. On a textphone or separate linked phone, dial 18001 101. You can also report on your police force's website.",
  LANGUAGE: "Need another language? If safe, ask police for an interpreter.",
  CHILD: "Under 19? Childline chat needs an account. Calls and chats can leave traces.",
} as const;

/**
 * The last line of the apps' offline emergency page only. Google Play asks health apps to remind people to consult a professional
 * (Astra roll-117 Q05 J01-1). The 999 line stays first on the page.
 */
export const APP_MEDICAL_LINE = "Consult a healthcare professional, such as your GP, for medical advice, diagnosis or treatment. In an emergency, call 999 now.";

/** Where to report a scam, in one order everywhere. Each condition is its own paragraph or bullet. */
export const REPORT = {
  EMERGENCY: "Emergency? Call 999 now.",
  SCOTLAND: { lead: "Live in Scotland or did it happen there?", rest: "Call 999 if the scam is happening right now, even if the scammer isn't there with you. Otherwise call Police Scotland on 101 in Scotland or 0300 426 0101 elsewhere in the UK." },
  ONGOING: "Elsewhere call 101 for ongoing non-emergency scams.",
  ENGLAND_WALES: { lead: "England and Wales.", rest: "Also call 101 if a crime is about to happen, the suspect is known or easily identified in the UK, or someone may be vulnerable." },
  NI: { lead: "Northern Ireland.", rest: "Also call 101 if it happened in the last 24 hours, you know the suspect and they live there, someone may be vulnerable or police could preserve evidence or prevent loss." },
  NI_101: "On Tesco Mobile or giffgaff in Northern Ireland use 028 9065 0222 instead of 101.",
  OTHERWISE: "Otherwise use Report Fraud online or call 0300 123 2040.",
} as const;

/** The other lines of /emergency. */
export const EMERGENCY_PAGE = {
  TITLE: "Get help now",
  INTRO: "KeepWise can't take reports or send help.",
  SITUATIONS: "Find your situation",
  OTHER_WAYS: "Other ways to get help",
  AFRAID: "Afraid of someone who hurts or controls you? Use a device they can't check. For free domestic abuse help at any time of day:",
  CONTROLLED: "Is a carer or someone else controlling your money or care? You can ask adult safeguarding services for help for yourself.",
  BLACKMAIL: "Blackmail, sexual pressure or threats to share pictures, videos or secrets",
  BULLYING_LINK: "Bullying or hate directed at your child",
  GROOMING: "Grooming, secret chats or pressure to meet",
  DISTRESS: "Self-harm or distress for you or a child",
  SAMARITANS: "If you or your child are struggling to cope, call Samaritans free, any time, on 116 123.",
  NOT_FAULT: "It is not your fault, or your child's.",
  DONT_PAY: "Don't pay, send anything or meet. You can get help even if you paid or sent pictures.",
  TELL: "Tell an adult you trust now. If they don't help, try another. Don't tell anyone you fear. You can ask who might be told without explaining the secret.",
  REPORT_THREATS: "If it isn't an emergency, call the police on 101 now. Report threats even without a demand, picture or chat.",
  BLOCK: "If stopping contact, reporting or blocking could put you at risk, get help privately first. Otherwise stop replying and block them. Only report the account if safe without sending images. No proof needed.",
  PAID: "Paid or shared bank details? When safe, call your bank now using your card or statement.",
  REMOVAL_TITLE: "Help to take down a nude or sexual picture or video of you",
  REMOVAL: "Is it of you? Under 18 and it's online? Report Remove can help with a Childline account. Under 18 when pictured, even if older now? Take It Down may help on participating sites if it's already on the original device. Never open it or get another copy to report it. Unsure? Ask police.",
  REMOVAL_LIMIT: "Neither service removes copies from phones or encrypted chats. If you're under 19, you can still ask Childline for help.",
  ADULT_HELPLINE: "The Revenge Porn Helpline supports adults anywhere in the UK: 0345 6000 459, 10am to 4pm, Monday to Friday. It closes on bank holidays and for longer at Christmas. Check the Revenge Porn Helpline's opening times before you call. Don't wait for it to open before you call the police.",
  CEOP: "For suspected online child sexual abuse or grooming, you can also report to CEOP. If police or children's social services already know, you don't need to.",
  MISSING_CHECK: "Sure none of those risks apply? Call 101 now. Then try your child's number, check messages sent to you and contact only safe people. Any doubt about danger? Call 999 now.",
  ARE_YOU: "Is this happening to you or has it happened? It isn't your fault.",
  CARE: "Get medical help today for yourself or your child. After sexual assault, ask police or a doctor now for specialist medical care. If it isn't an emergency, call police on 101 or children's social services now. Don't wait for school or proof.",
  ADULTS: "Adults, listen, believe them and say it's not their fault. Don't promise secrecy or confront anyone. Still seek help if they take it back.",
  PICTURED: "Threats or sharing without permission aren't your fault, however often you sent it. You can ask police for help.",
  HOME: "If contacting home could put you in danger, tell someone outside your family first. Worried about forced marriage? Get help here.",
  UNSURE: "Unsure? Ask what happened without looking.",
  ORDINARY: "Already sure it's not nude or sexual? For threats or suspected abuse use the police advice below now. Otherwise, if safe, report it in the app and request removal. If pupils are involved, discuss telling a teacher only if safe. For bullying, get bullying help.",
  PICTURE_POLICE: "If there are threats, pressure or suspected abuse, or an adult asked for, received, made or shared a nude or sexual picture of a child, call police. Don't wait for school. If it isn't an emergency, call the police on 101 now.",
  NI_ADVICE: "In Northern Ireland call 101 for advice about children sharing nude or semi-nude pictures or videos, even by agreement. Elsewhere you can also call 101 for advice.",
  NI_SCHOOL: "In Northern Ireland, the school has to get safeguarding advice about a nude or semi-nude picture.",
  PUPILS: "If safe, discuss telling the safeguarding lead together about other pupils today. School may involve police or social services. Describe it. Never show or send it.",
  SAYS_NO: "Child says no? Only if nobody's at risk and no police advice applies, ask why, mention Childline and ask again soon.",
  BULLIED: "Are you the one being bullied? It isn't your fault.",
  BULLYING_POLICE: "Call the police if your child has been hurt, if there are threats, or if frightening or harassing messages keep coming. Call them too if your child is targeted because of their race, religion, disability, sexuality or being transgender, if someone is pushing them for money, pictures or a meeting, or if you suspect abuse. You don't need to collect evidence first. If it isn't an emergency, call the police on 101 now.",
  BULLYING_TEACHER: "Otherwise, discuss telling a teacher about pupils involved. If any child may be unsafe and school staff aren't involved, tell the safeguarding lead today if safe, even without agreement. Explain why. If it can't wait, call police now.",
  GROOMING_NOW: "Call 999 now if abuse is happening, you or your child are going to meet them or with them, or the child is missing. Don't go to the meeting or confront them.",
  GROOMING_WHO: "Sexual messages or pressure to keep chats secret can come from someone you like or someone your age.",
  BANK: "Payment you don't recognise, money sent, bank details or codes shared, or account at risk? Call your bank or card provider now, even if nothing's missing. Use the number on your card or statement.",
  PLATFORM_KINDS: "Fake accounts or harmful material.",
  PLATFORM_FEAR: "Could a call or report alert someone you fear? Get help privately first, using a device and account they can't check or asking someone safe in person. Make non-emergency calls or reports only when safe.",
  PLATFORM_CHANGES: "Could blocking or changes alert someone you fear? Get help privately first.",
  PLATFORM_POLICE: "If someone is threatening a child, or may be abusing one, contact the police first. If that isn't an emergency, call the police on 101 now.",
  FORCED: "Pressured to hurt yourself, someone else or an animal? Don't do it. Tell police and someone you trust now.",
  IWF: "Already know the picture's public address? Report it to the Internet Watch Foundation at www.iwf.org.uk/report/. Never search for it. No link? Tell police without a copy.",
  PLATFORM_BULLYING: "For bullying, get bullying help.",
  PLATFORM_OTHER: "For anything else, report it to the platform first if safe.",
  STAY: "If safe, stay with the child until help takes over. Alone? Ask someone safe to stay. If you're worried about self-harm but safe for now, get urgent help now from a GP, out-of-hours team or the services below. Calls and visits may show on this device.",
  SCHOOL_KINDS: "Peer-on-peer abuse or image-sharing among classmates.",
  SCHOOL_POLICE: "For suspected abuse, blackmail, sexual pressure, threats, a child at risk or staff involvement with possible nude or sexual pictures of a child, call police first. If it isn't an emergency, call the police on 101 now.",
  SCHOOL_STAFF: "Staff involved? Don't approach them. If any of these risks apply, ask police who it's safe to tell before contacting school.",
  SCHOOL_HEAD: "For other staff concerns tell the head, or follow the school's reporting procedure if the head may be involved. In Scotland you can also contact the council's education department.",
  SCHOOL_PUPILS: "Pupils sharing pictures? Get picture help. For other pupil concerns, if safe, discuss telling the safeguarding lead today.",
  SCHOOL_ELSEWHERE: "For children's social services see worried about a child. For online sexual abuse see grooming help.",
  SERVICES: "Find children's social services in England, Scotland, Wales or Northern Ireland.",
  NO_ANSWER: "Can't reach social services? Call police now.",
  WHEN_YOU_CALL: "When you call, say when the child might next see the person, including any handover. Ask what to do tonight. If another child was involved, ask how to keep both safe.",
  NSPCC: "Adults can ask the NSPCC for advice without giving their name. They can ask for an interpreter. Say if a call back could put someone at risk.",
} as const;

/** The other lines of /first-hour and its short steps. */
export const FIRST_HOUR_PAGE = {
  LOST: "Get help with a lost phone or hacked account.",
  SHORT: "Short steps after a scam. Do one at a time. It is not your fault.",
  NOT_FAULT: "This isn't your fault.",
  BANK_LINK: "Scammer has screen access or asked you to install an app? Follow step 1 first.",
  // For someone who follows a link straight to a step, past the top of the page.
  DIRECT: "Danger, threats of violence or can't stay safe? Scammer there or someone coming for cash, cards or valuables? Get away if you can and call 999 now. Don't risk injury to protect valuables. In Scotland, call 999 if the scam is happening now.",
  REPORT_FEAR: "Could a non-emergency call or report alert someone you fear? Get help privately first.",
  STOP_TITLE: "Stop contact with the scammer",
  CALLERS: "If safe, hang up on callers claiming to be police, lawyers or your bank. Don't use refund links, approve payments or share codes.",
  CALL: "From a trusted phone call the number on your card or statement. Ignore numbers callers give you. Or dial 159 yourself. It covers most UK current accounts. Charges vary by provider. If unsuccessful, use your card or statement. 159 never calls you.",
  CALL_EVEN_IF: "Call even if nothing's missing. Mention unfamiliar payments, shared details or codes.",
  ASK: "Ask the bank to try to stop or recall the payment, block your cards, and check for any other payments or new payees.",
  VULNERABLE: "Tell the bank if illness, grief, fear, pressure or anything else made it harder to protect yourself when you paid.",
  NOTE: "If private, note when, who and any reference.",
  ANOTHER_ADULT: "Worried about another adult's money? Get help here.",
  ONGOING: "Scam still happening? Call police now. See reporting numbers.",
  PASSWORDS: "On a trusted device, change exposed passwords, email first. Could they have a sign-in code?",
  SIGN_IN: "If you can still get in, change the password if there is one, then sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.",
  OTHER_PASSWORDS: "Then change banking passwords, then anything that uses the same password. Turn on 2-step verification wherever you can.",
  NO_BANKING: "Don't use online banking on a device the scammer may have reached until it has been checked.",
  DETAILS: "If private, note what happened, when, who called and where the money went. No screenshot needed.",
  EMAIL: "If safe and already sure it's text only, forward a scam email to report@phishing.gov.uk.",
  UNSURE: "Unsure? Don't check or forward. If safe, report the account without sending pictures.",
  SECOND: "Watch for a second scam. Don't trust unexpected offers to refund you or get your money back, even if there's no fee. If someone says they're from your bank, follow the safe calling advice in step 2 before calling the number on your card or statement.",
  TELL: "If safe, tell someone you trust and warn people at risk. Skip anyone you fear. A code word and callback rule are optional.",
  ROMANCE: "Worried about someone who believes the relationship is real? Listen without blaming them. Ask if you can pause the next payment and speak to their bank together. Keep in touch even if they say no.",
  LOST_PHONE: "On another trusted device mark your own phone lost in Find My or Find Hub. Don't wait for the lock. Contact every bank or other financial provider linked to the phone or its number straight away, even if it only sends you codes. Include any cards lost too. Use another phone and the number on your card or statement. Ask them to secure access, suspend wallet payments and block missing cards. Report unfamiliar payments. Ask your network to block the SIM even if locking failed. Change email and banking passwords.",
  PICTURE_TITLE: "Private picture shared or threatened?",
  PICTURE_THREATS: "Threats? Get blackmail help now. Don't pay. Don't save, screenshot or forward it.",
  PICTURE_CHILD: "Under 18 now or anyone under 18 when pictured? Get picture help.",
  // The short steps.
  PROTECT: "Ask your bank to protect your account and stop payment.",
  CHANGES: "Could changes put you at risk? Get help privately first.",
  SHORT_PASSWORDS: "Use another trusted device. Change email then bank passwords. Shared a code? Change that password. Sign out other devices. Locked out? Use official account recovery. Turn on 2-step checks.",
  SHORT_NO_PHONE: "No safe phone? Ask someone safe privately.",
  NOTES_TITLE: "Note details only if private",
  SHORT_TELL: "If safe, tell someone you trust. Children, choose a safe adult.",
  PRINT: "Print only if safe",
} as const;

/** The help on /topics/online-harms, instead of the end of its line about fake images. */
export const ONLINE_HARMS_PAGE = {
  TELL: "Tell a trusted adult. You need no proof. Get help now. Grooming, secret chats or pressure to meet.",
} as const;

/** Lines where Astra asked for a specialist, named on each. Ben reviews them himself, as the owner (27 December 2026). They are never recorded as an independent or professional review. */
export const SPECIALIST_LINES = {
  /** A Northern Ireland criminal solicitor: section 5 of the Criminal Law Act (Northern Ireland) 1967. */
  NI_REPORT: "In Northern Ireland, tell police about suspected serious crime against a child even if you've told social services.",
  /** A paediatric emergency clinician and a child mental health crisis specialist. */
  ASK_SUICIDE: "Listen calmly. You can ask, “Are you thinking about suicide now?” If they can't answer and you're worried, get help anyway.",
  EARLIER_HARM: "Even if it happened before and they say they're all right now, ask their GP for advice. Get medical help for any injury that worries you.",
  NO_REPLY: "Can't get through? Try another service here. If you can't stay safe, call 999 now.",
  /** Child exploitation and adult safeguarding specialists. */
  ADULT_AT_RISK: "Worried someone is taking another adult's money or putting them under pressure? If safe, speak to them privately and ask what help they want. Don't confront the person you're worried about or use someone else's banking details. You can tell adult safeguarding services where they live.",
  ADULT_SERVICES: "Find adult safeguarding services in England, Wales, Scotland or Northern Ireland.",
  TERRORISM: "Worried someone is drawing a child into terrorism? In an emergency call 999. Otherwise ask the police or children's social services for help.",
  /** A forced marriage specialist. */
  FORCED_MARRIAGE: "Afraid someone will force you to marry or take you abroad? Ask for help away from your family. Get help from the Forced Marriage Unit. Call 020 7008 0151, or 020 7008 5000 outside office hours.",
  /** A children's rights and immigration practitioner. */
  FAMILY_FEAR: "Worried about what might happen to your family? You can tell children's social services what you're afraid of and ask what happens next.",
  /** A payments solicitor or a regulated complaints specialist. */
  REFUND: "Tell your bank now. Some UK bank transfers must be refunded. For those rules, report within 13 months of the last payment in your claim. Even if it's been longer, still ask your bank for help. Other payments have different rules.",
  REFUND_CLAIM: "Tell your bank what made it harder to protect yourself when you paid.",
} as const;

/** A paragraph: plain, with a bold start, or all bold. */
export type Block = string | { lead: string; rest: string } | { strong: string } | { heading: string } | { id: string; text: string };
export type Card = { id: string; title: string; blocks: readonly Block[]; whole?: boolean };

const REPORT_BLOCKS: Block[] = [
  { strong: REPORT.EMERGENCY }, REPORT.SCOTLAND, REPORT.ONGOING, REPORT.ENGLAND_WALES, REPORT.NI, REPORT.NI_101, REPORT.OTHERWISE,
];
const E = EMERGENCY_PAGE;
/** Beside the first 101 in each card, because many links lead straight to a card, past the top of the page. */
const NI = EMERGENCY_LINES.NI_101;
const START: Block[] = [{ strong: HELP.THRESHOLD }, HELP.NO_VOICE, { strong: HELP.MEDICAL }, HELP.LOW];

/** The cards on /emergency, in order. The offline copy in the apps is built from the same list. */
export const EMERGENCY_CARDS = (): readonly Card[] => [
  { id: "no-voice", title: NO_VOICE_HELP.TITLE, blocks: Object.values(NO_VOICE_HELP).slice(1) },
  { id: "child-threatened", title: E.BLACKMAIL, blocks: [
    ...START, { strong: HELP.MEET }, HELP.CHECKED, { strong: E.DONT_PAY }, E.HOME, { strong: E.TELL }, E.SAMARITANS, E.NOT_FAULT,
    E.REPORT_THREATS, NI, E.BLOCK, E.PAID, { strong: HELP.PICTURE_RULE },
    { heading: "If you're under 18, or anyone pictured was under 18 when it was taken" }, { strong: E.REMOVAL_TITLE }, E.REMOVAL, E.REMOVAL_LIMIT, E.CEOP,
    { heading: "If you're 18 or over, and everyone pictured was 18 or over when it was taken" }, E.ADULT_HELPLINE,
    "StopNCII can help stop an intimate image or video of you being shared on platforms that take part, even if it is only a threat so far. You need to already have a copy (don't ask the blackmailer for one), and to have been 18 or over when it was taken. If you were under 18 when it was taken, use Take It Down instead.",
  ] },
  { id: "missing", title: MISSING_CHILD_HELP.TITLE, blocks: [
    { strong: MISSING_CHILD_HELP.EMERGENCY }, HELP.NO_VOICE, MISSING_CHILD_HELP.YOUNG, E.MISSING_CHECK, NI, MISSING_CHILD_HELP.NO_WAIT,
  ] },
  { id: "hurt", title: HURT_CHILD_HELP.TITLE, blocks: [
    { strong: HURT_CHILD_HELP.EMERGENCY }, HELP.NO_VOICE, E.ARE_YOU, HELP.TRUSTED, { strong: E.CARE }, NI, SPECIALIST_LINES.NI_REPORT, E.ADULTS, HELP.NEXT_STEPS,
  ] },
  { id: "image-shared", title: PICTURE_HELP.TITLE, blocks: [
    ...START, { strong: HELP.MEET }, HELP.PRESSURE, E.PICTURED, E.HOME, HELP.TRUSTED, { strong: HELP.PICTURE_RULE }, E.UNSURE, HELP.STAFF, E.ORDINARY,
    { strong: E.PICTURE_POLICE }, NI, PICTURE_HELP.ADVICE, E.NI_ADVICE, E.NI_SCHOOL, E.PUPILS, HELP.LEAD, E.SAYS_NO, { strong: E.REMOVAL_TITLE }, E.REMOVAL, E.REMOVAL_LIMIT,
  ] },
  { id: "bullying", title: BULLYING_HELP.TITLE, blocks: [
    ...START, { strong: HELP.MEET }, HELP.PRESSURE, E.BULLIED, HELP.TRUSTED, { strong: E.BULLYING_POLICE }, NI, BULLYING_HELP.ADULT, BULLYING_HELP.CHILD,
    { strong: HELP.PICTURE_RULE }, HELP.PICTURE, HELP.OTHER_BULLYING, HELP.STAFF, E.BULLYING_TEACHER, BULLYING_HELP.TALK, BULLYING_HELP.GUIDE,
  ] },
  { id: "grooming", title: E.GROOMING, blocks: [
    { strong: E.GROOMING_NOW }, HELP.NO_VOICE, E.GROOMING_WHO, E.ARE_YOU, HELP.TRUSTED, { strong: HELP.PICTURE_RULE }, { strong: EMERGENCY_LINES.GROOMING_POLICE }, NI,
    E.CEOP, HELP.NEXT_STEPS,
  ] },
  { id: "scam", title: "A scam, fraud, or money lost", blocks: [
    { strong: HELP.COLLECTOR }, HELP.NO_VOICE, HELP.COURIER, HELP.LOW, { strong: HELP.THREATS }, { strong: HELP.PRIVATE }, HELP.HANG_UP, HELP.SCREEN, HELP.LANDLINE, { strong: E.BANK }, HELP.MULE,
    HELP.NO_PHONE, { id: "another-adult", text: SPECIALIST_LINES.ADULT_AT_RISK }, SPECIALIST_LINES.ADULT_SERVICES, ...REPORT_BLOCKS, "What to do in the first hour after a scam",
  ] },
  { id: "platform", title: "Harmful content or abuse on a platform", blocks: [
    E.PLATFORM_KINDS, { strong: HELP.THRESHOLD }, HELP.NO_VOICE, E.PLATFORM_FEAR, E.PLATFORM_POLICE, NI, HELP.LOW, E.FORCED, SPECIALIST_LINES.TERRORISM,
    { strong: HELP.PICTURE_RULE }, HELP.PICTURE, E.IWF, E.PLATFORM_BULLYING, E.PLATFORM_OTHER,
    "If that doesn't resolve it, use Report Harmful Content for platform-reporting guidance.", E.PLATFORM_CHANGES,
    "Hacked account? Use the service's own account recovery, from a device you trust. Report Harmful Content does not review hacked accounts.",
  ] },
  { id: "distress", title: E.DISTRESS, whole: true, blocks: [
    { strong: HELP.MEDICAL }, HELP.NO_VOICE, E.STAY, SPECIALIST_LINES.ASK_SUICIDE,
    "For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
    SPECIALIST_LINES.EARLIER_HARM, "Childline (under-19s): 0800 1111", "Shout (24/7 text): text SHOUT to 85258", "Samaritans (anyone, 24/7): 116 123", SPECIALIST_LINES.NO_REPLY,
  ] },
  { id: "school", title: "A concern connected to school", blocks: [
    { strong: HELP.THRESHOLD }, HELP.NO_VOICE, E.SCHOOL_KINDS, { strong: E.SCHOOL_POLICE }, NI, { strong: E.SCHOOL_STAFF }, E.SCHOOL_HEAD, E.PLATFORM_BULLYING, E.SCHOOL_PUPILS, HELP.LEAD,
    E.SCHOOL_ELSEWHERE, HELP.NEXT_STEPS,
  ] },
  { id: "worried", title: "Worried about a child in general", blocks: [
    { strong: EMERGENCY_LINES.NIGHT }, HELP.NO_VOICE, NI, E.SERVICES, E.NO_ANSWER, SPECIALIST_LINES.NI_REPORT, { id: "when-you-call", text: E.WHEN_YOU_CALL }, SPECIALIST_LINES.FAMILY_FEAR,
    "NSPCC Helpline: 0808 800 5000 (phone Mon–Fri 10am–4pm).", E.NSPCC,
    "The NSPCC receives email at help@nspcc.org.uk from 11am to 4pm every day. Email sent outside those hours will not be received.",
  ] },
  { id: "support-options", title: E.OTHER_WAYS, blocks: [{ strong: HELP.THRESHOLD }, HELP.NO_VOICE, E.AFRAID, EMERGENCY_LINES.ABUSE_LINES, E.CONTROLLED, SPECIALIST_LINES.ADULT_SERVICES, SPECIALIST_LINES.FORCED_MARRIAGE] },
];

/** Sentences of /first-hour that the old page already had, kept as they are. */
export const FIRST_HOUR_KEPT = {
  STOP: "Don't argue or tell them you know. Just stop.",
  CARD: "If you gave card details, call the bank or card provider and ask them to block the card.",
  VERY_LOW: "If this has left you very low, talk to someone now: Samaritans, any time, on 116 123.",
  SHORT_STOP: "Do not argue.",
  SHORT_NOTE: "Write down the time and the phone number.",
  SHORT_MONEY: "We can't tell you whether you'll get money back.",
  SHORT_AGAIN: "You can ask them to look again.",
  SHORT_VERY_LOW: "Feeling very low? Samaritans, any time: 116 123.",
} as const;

/** The corrected lines of /first-hour that the rebuilt page still shows. The page takes them from here, so it can't show one that isn't checked below. */
const { ADULT_IMAGE, CARD, DISAGREE, EASY_LOW, HACKED, LOW, NOT_AGREED, ORDINARY_IMAGE, OTHER_MONEY, OUTCOME, PAID_BY_CARD, TELL_TITLE, THEFT, THEFT_REPORT, TRANSFER } = FIRST_HOUR_LINES;
export const FIRST_HOUR_REUSED = { ADULT_IMAGE, CARD, DISAGREE, EASY_LOW, HACKED, LOW, NOT_AGREED, ORDINARY_IMAGE, OTHER_MONEY, OUTCOME, PAID_BY_CARD, TELL_TITLE, THEFT, THEFT_REPORT, TRANSFER } as const;

/** The blocks of the scam reporting list, for /first-hour and its short steps. */
export const REPORT_LIST: readonly Block[] = REPORT_BLOCKS;
/** What a block reads like on the page. */
export const plain = (block: Block): string =>
  typeof block === "string" ? block : "lead" in block ? `${block.lead} ${block.rest}` : "strong" in block ? block.strong : "heading" in block ? block.heading : block.text;

/** Every line in this file that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HELP_PAGES_LINES: readonly string[] = [...new Set([HELP, NO_VOICE_HELP, REPORT, EMERGENCY_PAGE, FIRST_HOUR_PAGE, ONLINE_HARMS_PAGE, SPECIALIST_LINES]
  .flatMap((group) => Object.values(group) as Block[]).map(plain))];
/**
 * Every line on the /emergency cards, their titles, the missing child line at the top, and the kept sentences of /first-hour, wherever the words are written.
 * They need a recorded approval too, so a changed phone number or opening hour can't reach either platform unread.
 */
export const HELP_PAGES_KEPT_LINES = (): readonly string[] => [...new Set([
  ...EMERGENCY_CARDS().flatMap((card) => [card.title, ...card.blocks.map(plain)]), EMERGENCY_LINES.MISSING, ...Object.values(FIRST_HOUR_KEPT), ...Object.values(FIRST_HOUR_REUSED),
])].filter((line) => !HELP_PAGES_LINES.includes(line));
