/**
 * The household plan's scam, landline and account-recovery lines after Astra B37 and B38 (26 Dec). They show only once
 * Ben approves every row of KW-352/plan-safety; closed, the plan reads exactly as before (lib/household/plan.ts).
 * Words are Astra's own proposals, or the existing plan sentence with the unsafe part taken out. The landline line
 * and the bank line after it (both CLM-422-964, the shared words items 5 and 19 since 28 Dec), the 999 line (CLM-421-001)
 * and the callback rule come from their shared sources, not copies: lib/free-tools/code-word-fixes.ts and
 * components/free-tools/CallbackCard.tsx.
 */
export const PLAN_SAFETY = {
  /** "Choose who you check with": Astra B38 J04-I7, then the plan's existing second sentence. */
  checksWhy: "Scammers may rush you. Knowing who to call first gives everyone a reason to slow down.",
  /** The old rule without "codes or passwords", which implied they could be given once someone was asked (B38 J04-B3). */
  checksRule: "Agree the rule: an urgent request for money waits until you have spoken to them.",
  /** Astra B38 J04-B3. */
  neverCodes: "Never give a caller or sender your password, PIN or one-time security code. Check requests for money independently, even if the caller knows your family code word.",
  /** Astra B38 J04-B15, in place of "Windows uses a Microsoft account." (Windows also has local accounts). */
  whichAccount: "Check which account and controls this device actually uses.",
  /** Astra B38 J04-B6: recovery details. */
  privately: "The account owner should check this privately.",
  /**
   * Astra R40 J01-12 (28 Dec), word for word: not every account recovers by phone and email, and removing a method before
   * a replacement works can lock the owner out (CLM-422-356, reworded).
   */
  replaceFirst: "Check which account this device uses. Make sure you have a way to get back in without this phone. Add and verify a replacement before removing an old recovery method.",
  /** Astra R40 J01-12: where Apple lists trusted numbers, and Google's current section name (CLM-422-402, 403). */
  appleWhere: "On the iPhone or iPad, open Settings, tap the name at the top, then Sign-In & Security, then Two-Factor Authentication.",
  googleWhere: "Sign in at myaccount.google.com and choose Security & sign-in.",
  /** Why the recovery check matters, without saying a phone and email recover every account (R40 J01-12; CLM-422-404). */
  recoveryWhy: "If a phone is lost or an account is taken over, you’ll need another way to get back in.",
  notAdded: "If you find details you didn’t add, follow the provider’s compromised-account instructions.",
  /** The bank-call rule's first words, before the landline and bank lines (B38 J04-B4). */
  bankHangUp: "If a call says it’s your bank, hang up.",
  /** Astra B38 J04-I7, in place of "makes a fake / a copied voice easy to check". */
  pause: "Scammers may rush you. Practise pausing and checking independently.",
  /**
   * Astra R39 J01-1 (W2.11), word for word: the bank line's continuation after the abuse question (CLM-422-360, reworded).
   * It follows the signed 999 line and WATCHED, in place of "you'll know the order: bank, accounts, evidence, report".
   * Astra final-29-dec F107: shared words A's short form (SETTLED 29 Dec) before the bank, since this recap covers texts too.
   */
  firstHour: "Otherwise, if money or bank details may be at risk, act now. If they rang your landline, use a different phone line. If you can't, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Then call your bank on the number on your card or statement. Secure affected accounts. Report what happened. You don’t need to collect evidence first.",
  /**
   * The shared abuse question, word for word (shared-words.md item 1, 27 Dec; Astra R39 J01-1, W2.7 and W2.11): after any
   * 999 line, before the recovery check and the bank line (CLM-422-401). Emergency wording.
   */
  watched: "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.",
  /** Astra R40 J01-14, word for word, then the router line's existing second half (CLM-422-405). */
  router: "Many providers offer filters for devices using your home broadband. Check mobile data separately. The router’s admin password is often left as it came.",
} as const;
