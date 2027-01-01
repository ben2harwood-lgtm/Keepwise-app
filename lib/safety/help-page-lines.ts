/**
 * Corrections from Astra's answers of 26 December 2026 that the rebuilt /emergency and /first-hour (help-pages.ts), the member tools
 * (tool-lines.ts) or Something's happened still use. Reasons: emergency-pages/after-astra-26-dec/. The others were for the old pages,
 * which are deleted when the rebuilt ones go on, so they were cut on 29 December.
 *
 * HELD, together with the four other help switches (lib/opening-holds.ts).
 */
export const helpPageLinesHeld = (): boolean => true;

const NI_101 = "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";

/** Who each domestic abuse line is for matters: a man or a child sent to the wrong one may be turned away. */
const ABUSE_LINES = "England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you're under 19: Childline, 0800 1111.";
/** Before anything an abuser could notice: disconnecting a device, removing an app, changing a password, calling the bank. */
const WATCHED = "Could someone who hurts or controls you be watching this device or your accounts? If you're afraid of them, don't change anything yet. Use a device they can't check and get domestic abuse advice first.";

export const EMERGENCY_LINES = {
  NI_101,
  MISSING: "Think your child is missing? Call 999 now if they're a young child, may be in danger, or you're not sure. Otherwise call 101 now. You don't have to wait 24 hours. Then read the missing child help.",
  GROOMING_NOW: "Is the abuse happening now, or is your child going to meet them, already with them, or missing? Call 999 now. Don't confront the person, and don't arrange a meeting yourself.",
  GROOMING_POLICE: "If you suspect abuse, call the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  ABUSE_LINES,
  NIGHT: "If a child may be unsafe, don't wait for a helpline to open. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now, or contact children's social services where the child lives. In Northern Ireland, that's the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
} as const;

/** A situation the page had no card for. It opens with the lines above. */
export const HURT_CHILD_HELP = {
  TITLE: "Your child has been hurt or sexually assaulted",
  /** GOV.UK, report a rape or sexual assault: call 999 as soon as possible after the crime. */
  EMERGENCY: "Call 999 now if they're seriously hurt, anyone is in danger, the person who did it is still there, or a sexual assault or another serious crime is happening now or has just happened.",
} as const;

export const FIRST_HOUR_LINES = {
  PAID_BY_CARD: "Paid by card or shared card details? Call your card provider now using the number on your card or statement, even if no money has been taken.",
  WATCHED,
  ABUSE_LINES,
  OUTCOME: "We can't tell you whether you'll get money back. Your bank has to look at your claim, and you can challenge its answer.",
  TRANSFER: "Since 7 October 2024, UK banks and payment firms have had to reimburse many victims of these scams when the money went by Faster Payments or CHAPS to someone else's UK account, up to £85,000 per claim. Report it straight away. For these reimbursement rules, the deadline is 13 months after the last payment in the claim. They can take off up to £100, and they can refuse in a few cases, such as gross negligence, which is a high bar. Tell your bank if your circumstances made you vulnerable. For eligible UK bank transfers through Faster Payments or CHAPS, if that made it significantly harder to protect yourself from this scam when you paid, your bank can't deduct any excess (up to £100) or refuse your claim for gross negligence. An ordinary dispute over goods or services without fraud isn't covered. If you were tricked into paying, report it even if the business is real.",
  CARD: "Ask your card provider about a chargeback straight away, because there are time limits. If you paid at least part of it on a credit card and the item's cash price was more than £100 and no more than £30,000, Section 75 of the Consumer Credit Act may also help if what you bought never came or wasn't as described.",
  NOT_AGREED: "Different rules apply. Tell your bank straight away that the payment was taken without your permission. Normally you must report it within 13 months of the money leaving your account. If your bank didn't make the required payment information available, tell them even if it's later. It usually has to refund you.",
  OTHER_MONEY: "The rules above usually don't cover these, but report it anyway, and act fast. Contact your bank straight away. If you used a genuine cryptocurrency exchange, contact it through its official website or app. Don't contact the suspected scammer again. For a gift card, contact the card company, using its official details, and ask if it can freeze what's left.",
  DISAGREE: "You normally have six months from the bank's final answer.",
  TELL_TITLE: "Tell someone you trust",
  LOW: "If you may hurt yourself, or can't keep yourself safe, call 999 now.",
  HACKED: "On a device you trust, start recovery in the service's own app or type its website address yourself. Don't use links from unexpected messages. If the service sends a reset link you just requested, check it's genuine before using it. Start with your email account. Change the password if there is one, sign out all other devices, turn on 2-step verification, and check the recovery phone and email. In your email settings, remove any forwarding rules or filters you didn't set up. Then tell your contacts not to trust messages from that account for now.",
  IMAGE_WARNING: "Never open, screenshot, record, save or share a nude or sexual image or video of anyone who may have been under 18 when it was taken, even as evidence. That includes fakes.",
  ORDINARY_IMAGE: "If there's nothing nude, sexual or intimate in it, ask the app or website to take it down.",
  ADULT_IMAGE: "If it's nude, sexual or intimate and was shared without your permission, you're 18 or over and everyone in it was 18 or over when it was taken, report it to police on 101 and contact the Revenge Porn Helpline (0345 6000 459); if the person pictured already has a copy, they can also use StopNCII to help stop it spreading on platforms that take part.",
  THEFT: "Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.",
  LOCK: "From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost.",
  SIM: "Call your mobile network to block the SIM even if you couldn't lock the phone. Then change your email and banking passwords.",
  THEFT_REPORT: "For a theft that isn't an emergency, call 101 or report it on your police force's website. Don't go to a place shown on the map yourself.",
  // The easy-read version.
  EASY_LOW: "Might you hurt yourself? Phone 999 now.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HELP_PAGE_LINES: readonly string[] = [
  ...new Set([...Object.values(EMERGENCY_LINES), ...Object.values(HURT_CHILD_HELP), ...Object.values(FIRST_HOUR_LINES)]),
];
