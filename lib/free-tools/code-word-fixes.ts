/**
 * Corrections to /code-word after Astra's B35 and B36 (26 Dec 2026). Words are Astra's own proposals, or shared lines copied
 * word for word from emergency-pages/practice-fixes/chosen-words-2026-12-26.md, or lines Ben has already approved elsewhere.
 *
 * HELD. Several lines are emergency, scam and safeguarding wording. While held, /code-word shows exactly what it showed
 * before. The change that sets this to false records Ben's approvals too; tests/free-tools/code-word-fixes.test.tsx fails otherwise.
 */
export const codeWordFixesHeld = (): boolean => true;

/** Signed by Ben for /emergency on 22 Dec 2026 (CLM-421-001). */
export const SIGNED_999 = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
/** Approved for the relative's view (CLM-3635): Ben's signed 10 to 15 minutes. */
export const LANDLINE = "Use a different phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.";
/** Approved for /first-hour (CLM-8309). Plain text, never a link. */
export const BANK = "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.";

export const CODE_WORD_FIXES = {
  /** The box above step 1 (B35 J01-B1, B36 J02-B1 and B7). Its title is a label already used on other pages, so it has no row of its own. */
  NOW_TITLE: "What to do now",
  ON_A_CALL: "On a worrying call now? Hang up. Call the person on a number you already know.",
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
  CHECK_ROW: "Check this contact. Add their name and number, or leave both boxes empty.",
  /** The wallet card (B35 J01-B10). */
  WALLET_ASKED: "Asked for money, a password, a code or to keep something secret? Stop. Hang up. Call a number you already know.",
  /** The fridge card (B36 J02-B4). */
  NEVER_TELL: "Never tell anyone a password, PIN or one-time login code, even if you recognise them.",
  /** The fridge card. Shared line, chosen words part 11 (B36 J02-B8). */
  NORTHERN_IRELAND: "In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could stop more money going.",
  /** The practice call (B35 J01-B3, B36 J02-B1 and J02-B2: no "two-minute delay", no "call straight back"). */
  RIGHT_LABEL: "Say you'll call back, hang up, and ring his saved number.",
  RIGHT_WHY: "You ended the call and checked separately.",
  /** The "he knew our word" answer, without "he said it before you asked" and "someone who's with him" (B36 J02-B3, B35 J01-B4). */
  WORD_WHY: "The word can be overheard, guessed or said under pressure. A request for money is the signal to stop, whatever they know. Hang up and call back on his saved number.",
  /** It works both ways (B35 J01-B5). */
  MESSAGE: "On a call, hang up. For a message, don't reply. Never share a sign-in code or password. Call the person using a number you already know.",
  /** It works both ways (B35 J01-B6, B36 J02-B6). The second line is the shared "said to the child" line, chosen words part 4. */
  TELL: "You can tell a trusted adult, even if you already replied.",
  AFRAID: "If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of.",
  /** Shared helpline line, chosen words part 9. */
  CHILDLINE: "If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
  /** Replaces "Older relatives may be targeted most..." (B35 J01-B11, B36 J02-B11). */
  PRACTISE: "Practise with anyone who might receive a worrying call. Agree that checking is never rude.",
  /** The recovery section: the shared partner line and its "then" line, chosen words part 2, beside the bank line. */
  WATCHING: "Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you're afraid of them, get domestic abuse advice first, from a device they can't check.",
  OTHERWISE: "Otherwise, if money or bank details may be at risk, call your bank now.",
} as const;
