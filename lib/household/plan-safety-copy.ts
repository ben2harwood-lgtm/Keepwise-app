/**
 * The household plan's scam, landline and account-recovery lines after Astra B37 and B38 (26 Dec). They show only once
 * Ben approves every row of KW-352/plan-safety; closed, the plan reads exactly as before (lib/household/plan.ts).
 * Words are Astra's own proposals, or the existing plan sentence with the unsafe part taken out. The landline line
 * (CLM-3635), the bank line (CLM-8309), the 999 line (CLM-421-001) and the callback rule come from their shared
 * sources, not copies: lib/free-tools/code-word-fixes.ts and components/free-tools/CallbackCard.tsx.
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
  replaceFirst: "Add and verify a replacement before removing an old method.",
  notAdded: "If you find details you didn’t add, follow the provider’s compromised-account instructions.",
  /** The bank-call rule's first words, before the landline and bank lines (B38 J04-B4). */
  bankHangUp: "If a call says it’s your bank, hang up.",
  /** Astra B38 J04-I7, in place of "makes a fake / a copied voice easy to check". */
  pause: "Scammers may rush you. Practise pausing and checking independently.",
  /** Astra B38 J04-B5, after the signed 999 line, in place of "you'll know the order: bank, accounts, evidence, report". */
  firstHour: "Money taken? Contact your bank immediately. Secure affected accounts. Report what happened. You don’t need to collect evidence first.",
} as const;
