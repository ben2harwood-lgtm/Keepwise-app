/**
 * Corrections to /code-word after Astra's B35 and B36 (26 Dec 2026). Words are Astra's own proposals, or shared lines copied
 * word for word from emergency-pages/practice-fixes/chosen-words-2026-12-26.md, or lines Ben has already approved elsewhere.
 *
 * HELD. Several lines are emergency, scam and safeguarding wording. While held, /code-word shows exactly what it showed
 * before. The change that sets this to false records Ben's approvals too; tests/free-tools/code-word-fixes.test.tsx fails otherwise.
 */
import { urgentLine } from "../safety/line-fixes";

/**
 * The one switch. true: the held version shows. false: the corrected version opens, and nothing else needs changing,
 * once Ben has signed every line below (Astra Q18: the corrected version is the one that opens; the held one never does).
 */
export const codeWordFixesHeld = (): boolean => true;

/** Signed by Ben for /emergency on 22 Dec 2026 (CLM-421-001): the one signed 999 line, from lib/safety/line-fixes. */
export const SIGNED_999 = urgentLine();
/** Approved for the relative's view (CLM-3635): Ben's signed 10 to 15 minutes. */
export const LANDLINE = "Use a different phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.";
/** Approved for /first-hour (CLM-8309). Plain text, never a link. */
export const BANK = "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.";
/** Approved for the relative's view (CLM-3648). The held cards' bank line: 159 alone doesn't cover every bank (Astra R41 J01-10). */
export const HELD_BANK = "Worried about your bank? Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.";
/** Approved for /first-hour (CLM-8313): compromised-password recovery, near the top with the bank (Astra R41 J01-10). */
export const SIGN_IN_CODE = "Gave away a sign-in code? If you can still get in, change the password and sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.";

export const CODE_WORD_FIXES = {
  /** The box above step 1 (B35 J01-B1, B36 J02-B1 and B7). Its title is a label already used on other pages, so it has no row of its own. */
  NOW_TITLE: "What to do now",
  /**
   * Astra R39 J01-4 (W6.1), her words, split in two so Ben's landline line (LANDLINE) goes between hanging up and calling
   * back (R41 J01-8). `now` starts with SIGNED_999 word for word.
   */
  ON_A_CALL: {
    now: "If anyone is in immediate danger or someone is threatening violence, call 999 now. If the scammer is there with you or someone is coming to collect cash, cards or valuables, hang up on any scam call. Use a different phone line if you can. Call 999 now. Don't hand anything over. Otherwise, if a call worries you, hang up.",
    callBack: "Call the person on a number you already know.",
  },
  ALREADY: { ask: "Already sent money or shared details?", link: "Get help now" },
  /** Step 1. Replaces "Ask, never offer: if a call worries you, ask them for the word" (B35 J01-B2, B36 J02-B3). */
  HANG_UP_FIRST: { lead: "Hang up first.", rest: "Call the number you already know. You can ask for the word on that call. Never give it away." },
  /** Step 1. Replaces "Easy to remember when you're frightened" (B36 J02-B12). */
  REMEMBER: "Choose words everyone can remember and practise saying them.",
  /** Step 1. Replaces "Change it if you think someone outside the family has heard it" (B35 J01-B7). */
  PRIVATELY: "Choose it privately, only with people you trust. Different homes can use different words. Change it if someone you don't trust knows it.",
  HIDE: "Hide suggestion",
  /** Step 2, before the first box (B35 J01-B8, B36 J02-B10). */
  CARDS_SEEN: "Anyone who sees these cards can see these details. Leave them blank if that could cause trouble. You can practise without printing.",
  /** Step 2, the practice answer and both cards (B35 J01-B4, B36 J02-B5). */
  NO_ANSWER: "No answer? Try another person you trust on a number you already have. If you still can't check, don't send money or share details.",
  /** Step 3, beside a row with only a name or only a number (B35 J01-B9). */
  /** Also beside a number that can't be dialled, such as "abc" or "1" (Astra R41 J01-13). */
  CHECK_ROW: "Check this contact. Add their name and a full phone number, or leave both boxes empty.",
  /** Step 4, instead of printing while a contact needs checking (Astra R41 J01-13). */
  CHECK_FIRST: "Check the contacts marked above before you print, or leave those boxes empty.",
  /** Step 1, before the suggestion is read out by a screen reader (Astra R41 J01-12). */
  LISTENERS: "A screen reader may read the suggestion out loud. Check nobody else can hear first.",
  /** Step 3, replacing "Close the page and it's gone, so print before you leave." (Astra R41 J01-14). */
  COPIES: "Press Clear everything when you're done. Printed cards and any saved copy keep these details.",
  /** Step 4 (Astra R41 J01-16): no size promise, a check instead. */
  PREVIEW: "Check the print preview before you print, and choose actual size or 100%. Cut out the wallet card and fold it on the dotted line.",
  /** Step 4 buttons and the clear control (Astra R41 J01-12, J01-14). Labels. */
  PRINT: { wallet: "Print the wallet card", fridge: "Print the fridge card", clear: "Clear everything" },
  /** The wallet card's heading, under Ben's 999 line: hang up, check the line, and only then call back (Astra Q18 J01-1). */
  WALLET_HEAD: "Stop. Hang up. Check the line. Then call back.",
  /** The wallet card (B35 J01-B10). */
  WALLET_ASKED: "Asked for money, a password, a code or to keep something secret? Stop. Hang up.",
  /** The wallet card, after Ben's landline line: the check even when they know the word (Astra R41 J01-9, J01-8). */
  WALLET_CALL: "Then call a number you already know, even if they sound right or know our word.",
  /** Both cards, after Ben's landline line: the bank's own number as well as 159 (Astra R41 J01-10). */
  CARD_BANK: "Worried about your bank? Call the number on your bank card or statement, or dial 159 yourself.",
  /**
   * The fridge card, before any reporting: shared words item 2 (28 Dec), word for word. A live incident anywhere, Scotland
   * included, goes to 999 first (Astra Q18 J01-2).
   */
  STILL_HAPPENING: "If the scammer is there with you or someone is coming to collect cash, cards or valuables, hang up on any scam call. Use a different phone line if you can. Call 999 now. Don't hand anything over. If the scam is still happening and it isn't an emergency, call the police on 101.",
  /** The fridge card, where to report: shared words item 3, the one paragraph (28 Dec, 15:05), word for word (Astra Q18 J01-2). */
  REPORT: "Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen. For other ongoing scams, call 101. If you live in Scotland or it happened there, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call the police on 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss. For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud.police.uk or on 0300 123 2040.",
  /** The fridge card (B36 J02-B4). */
  NEVER_TELL: "Never tell anyone a password, PIN or one-time login code, even if you recognise them.",
  /**
   * The fridge card, right after the first 101 (in STILL_HAPPENING). Shared words part 4, the paper version, word for word
   * (Astra R39 J01-2). The card's Northern Ireland reporting line is the one in REPORT: shared words item 3 keeps the
   * shorter line where the 999 and "still happening" lines come first, as they do here (Astra Q18 J01-2).
   */
  NI_NETWORK: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 wherever this sheet says 101.",
  /** The practice call (B35 J01-B3, B36 J02-B1 and J02-B2: no "two-minute delay", no "call straight back"). */
  /** The right answer in the hang-up, check-the-line, call-back order, with no callback first (Astra Q18 J01-1). */
  RIGHT_LABEL: "Hang up, check the line, then ring his saved number.",
  RIGHT_WHY: "You ended the call and checked separately.",
  /** The "he knew our word" answer, without "he said it before you asked" and "someone who's with him" (B36 J02-B3, B35 J01-B4). */
  /** Split so Ben's landline line goes between hanging up and calling back (Astra R41 J01-8). */
  WORD_WHY: {
    lead: "The word can be overheard, guessed or said under pressure. A request for money is the signal to stop, whatever they know. Hang up.",
    callBack: "Then call back on his saved number.",
  },
  /** The "keep him talking" answer, split the same way (Astra R41 J01-8). */
  KEEP_TALKING: {
    lead: "Questions buy the caller time to build pressure, and a cloned voice can be convincing. Ending the call takes the pressure off.",
    callBack: "Then ring back on a number you already have.",
  },
  /** Step 2's explanation, split the same way (Astra R41 J01-8). */
  RULE_WHY: {
    lead: "A voice can be copied from a few seconds of video, and a word can be overheard or said under pressure. So the rule is the same every time: hang up.",
    callBack: "Then ring back on a number you already have saved, never the number that called you or one they give you.",
  },
  /** It works both ways (B35 J01-B5), split the same way (Astra R41 J01-8). */
  MESSAGE: {
    lead: "On a call, hang up. For a message, don't reply. Never share a sign-in code or password.",
    callBack: "Call the person using a number you already know.",
  },
  /** It works both ways (B35 J01-B6, B36 J02-B6). The second line is the shared "said to the child" line, chosen words part 4. */
  TELL: "You can tell a trusted adult, even if you already replied.",
  AFRAID: "If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of.",
  /** Shared helpline line, chosen words part 9. */
  CHILDLINE: "If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
  /** Replaces "Older relatives may be targeted most..." (B35 J01-B11, B36 J02-B11). */
  PRACTISE: "Practise with anyone who might receive a worrying call. Agree that checking is never rude.",
  /** The recovery section: the shared partner line and its "then" line, chosen words part 2, beside the bank line. */
  /** Shared words item 1, word for word (27 Dec), as the household plan uses it (CLM-422-401). */
  WATCHING: "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.",
  OTHERWISE: "Otherwise, if money or bank details may be at risk, call your bank now.",
  /**
   * After the watching question: a password or a sign-in code given away (Astra Q18 J01-3). Ben's approved sign-in code
   * line (CLM-8313, SIGN_IN_CODE), widened to a password, and the NCSC's step for a password used anywhere else.
   */
  PASSWORD_OR_CODE: "Gave away a password or a sign-in code? If you can still get in, change the password if there is one, then sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself. If you used that password anywhere else, change it there too.",
} as const;
