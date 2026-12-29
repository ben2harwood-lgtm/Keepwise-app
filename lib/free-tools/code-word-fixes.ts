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
/**
 * The landline line: shared words A, SETTLED 29 Dec (rolling/shared-words.md), word for word after its first sentence,
 * "Hang up.", which every place that shows this line has just said. It covers every call except 999, not only the bank.
 * Before that, shared words items 5 and 19 (astra-batches/rolling/SAME-FAULT-landline.md, 28 Dec).
 * Astra failed Ben's signed line (CLM-3635) site-wide: "a different phone" can be a second handset on the same landline,
 * and "someone whose voice you know" can be the caller. Used by the household plan (CLM-422-964) and, as LINE_CHECK, by
 * /code-word (CLM-422-488). Needs Ben's signature again. Only this file's importers use it: lib/household/plan.ts and /code-word.
 */
export const LANDLINE = "Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.";
/**
 * The household plan's landline line (CLM-422-964): shared words block A, SETTLED round 2 (29 Dec), the short line, word
 * for word. The plan uses only this one, never LANDLINE, so the full and short versions never share a screen.
 */
export const PLAN_LANDLINE = "If they rang your landline, use a different phone line. If you can't, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999.";
/**
 * The bank's number, after LANDLINE: Ben's /first-hour line (CLM-8309) without its "Use a different phone if you can",
 * which LANDLINE now says the safe way. Plain text, never a link. Listed under the household plan's CLM-422-964 and
 * /code-word's CLM-422-488 (a row of its own would also match /first-hour, which keeps Ben's full CLM-8309).
 */
export const BANK = "Call your bank on the number on your card or statement, or dial 159 yourself.";
/**
 * The held cards' bank line (159 alone doesn't cover every bank, Astra R41 J01-10): the relative's view line (CLM-3648)
 * with "a different phone line", the short form of the shared words (SAME-FAULT-landline.md). The cards' own landline
 * line comes before it. CLM-422-965, needs Ben's signature again.
 */
export const HELD_BANK = "Worried about your bank? Use a different phone line if you can. Call your bank on the number on your card or statement, or dial 159 yourself.";
/** Approved for /first-hour (CLM-8313): compromised-password recovery, near the top with the bank (Astra R41 J01-10). */
export const SIGN_IN_CODE = "Gave away a sign-in code? If you can still get in, change the password and sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.";

export const CODE_WORD_FIXES = {
  /** The box above step 1 (B35 J01-B1, B36 J02-B1 and B7). Its title is a label already used on other pages, so it has no row of its own. */
  NOW_TITLE: "What to do now",
  /**
   * The first thing on the page and on both cards (Astra Q03 J01-1, J01-2): shared words item 0's 999 sentence, word for
   * word, so a crime happening now goes to 999 at the point of action. Then someone coming to collect: shared words item 2's
   * first four sentences, word for word, so the scam call is ended and another line used before dialling 999. Its 101
   * sentence is left out: 101 comes only after the line check.
   */
  EMERGENCY: {
    /** Astra roll-39 Q01 J01-1 (W1.1), her words: a suspect still at the scene too. The emergency thread is settling it site-wide. */
    now: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.",
    /**
     * The page and both cards: shared words item 2's first four sentences, word for word (Astra roll-39 Q01 J01-2). Its
     * 101 sentence is left out: on the page, REPORT (shared words item 3, with its Scotland exception) gives 101 after the
     * line check (Astra Q03 J01-1).
     */
    collect: "If the scammer is there with you or someone is coming to collect cash, cards or valuables, hang up on any scam call. Use a different phone line if you can. Call 999 now. Don't hand anything over.",
  },
  /**
   * Astra R39 J01-4 (W6.1), her words, the part after the 999 lines: hang up, then Ben's landline line (LANDLINE), then
   * the bank, and only then the callback (Astra R41 J01-8, Q03 J01-3).
   */
  ON_A_CALL: {
    now: "Otherwise, if a call worries you, hang up.",
    /** Astra roll-39 Q01 J01-3 (W1.4), her words: the callback only once the line is clear. */
    callBack: "Use a different phone line if you can. On the same landline, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes after hanging up. Call the person on their usual number.",
  },
  /**
   * Everywhere the corrected page and cards used Ben's signed landline line (CLM-3635): Astra roll-41 Q01 J01-1
   * (W1.7), so the line is checked by ringing someone else, not the person whose voice may have been copied. Since 28 Dec,
   * shared words items 5 and 19, word for word (SAME-FAULT-landline.md), in place of Astra's roll-41 words. The held
   * version shows it too: its old landline lines failed the same check.
   */
  LINE_CHECK: LANDLINE,
  /**
   * Both cards, after the line check and before the callback (Astra Q03 J01-3). Astra roll-39 Q01 J01-4 (W1.5), her words,
   * except "as soon as you can do so safely", which is shared words item 9's "as soon as you can do that without risk".
   */
  PAID: "Sent money or shared bank details? If you're afraid of someone who watches your accounts or phone, get domestic abuse advice first from a device they can't check. Call your bank on the number on your card or statement as soon as you can do that without risk. Use another line or check the landline is clear first.",
  /** Both cards, after the bank: Astra roll-39 Q01 J01-5 (W1.9), her words. The number they had before, not a new one. */
  ORIGINAL: "Call their original number, even if they know our word. If they rang your landline, use another line or check it's clear first.",
  /** Step 3, before the boxes: the cards take complete UK numbers only (Astra roll-39 Q02 J01-4: no numbering data for other countries here). */
  UK_ONLY: "Use UK numbers only, starting 01, 02, 03 or 07, or +44. A number from another country can't be checked here, so leave it off the card.",
  /**
   * Before the suggestion and before the boxes (Astra Q03 J01-4): scoped to KeepWise, because a keyboard or screen reader
   * can keep what it reads or learns. Replaces every "nothing saved or sent" in the corrected version.
   */
  PRIVACY: "KeepWise doesn't save or send what you type here. Your keyboard or screen reader might keep it.",
  /** Under a suggested word, without "It isn't saved or sent anywhere" (Astra Q03 J01-4). */
  SUGGESTED: "Picked at random on this device. It won't appear on your card. Use it, change it, or pick your own.",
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
  /** Three folded faces on the wallet card now, so two dotted lines (fresh reader on e264201c8: no type below 7.5pt). */
  PREVIEW: "Check the print preview before you print, and choose actual size or 100%. Cut out the wallet card and fold it on the dotted lines.",
  /** Step 4 buttons and the clear control (Astra R41 J01-12, J01-14). Labels. */
  PRINT: { wallet: "Print the wallet card", fridge: "Print the fridge card", clear: "Clear everything" },
  /** Both cards, straight after the 999 lines and before Ben's landline line: hang up, then check the line (B35 J01-B10, Astra Q03 J01-1). */
  WALLET_ASKED: "Asked for money, a password, a code or to keep something secret? Stop. Hang up.",
  /**
   * The page only, after the line check, the bank and the callback: where to report, shared words item 3, the one paragraph
   * (28 Dec, 15:05), word for word, with its Scotland exception (29 Dec). It replaces the separate still-happening 101 line
   * (CLM-422-489, withdrawn), which had none. Never on the cards (Astra Q03 J01-1: no 101 before the line check).
   */
  REPORT: "Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen. In Scotland, also call 999 if the scam is happening right now. Elsewhere, for other ongoing scams, call 101. If you live in Scotland or it happened there, and it isn't happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call the police on 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss. For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud.police.uk or on 0300 123 2040.",
  /** Both cards, last (B36 J02-B4). */
  NEVER_TELL: "Never tell anyone a password, PIN or one-time login code, even if you recognise them.",
  /** The page, right after each 101: shared words item 4, the page version, word for word (Astra Q03 J01-2). */
  NI_NETWORK: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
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
    callBack: "Then ring their usual number from your own contacts. Don’t use the incoming call record or a number they give you.",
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

/** The corrected /code-word's landline line (CLM-422-488): the shared words, the same as LANDLINE since 28 Dec. */
export const CODE_WORD_LANDLINE = CODE_WORD_FIXES.LINE_CHECK;
