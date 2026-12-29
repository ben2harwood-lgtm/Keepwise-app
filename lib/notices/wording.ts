import { claimSignedOff } from "../trust/claims";

/** The separate email about paying a declined renewal. Not sent until Ben has approved these lines. */
export const PAYMENT_FAILED_CLAIMS = ["CLM-400-136", "CLM-400-137", "CLM-400-139", "CLM-400-142", "CLM-400-059", "CLM-400-222", "CLM-400-230"];

/** Reminders, cancellation periods and end dates as corrected on 28 December 2026: CLM-400-215 to 233. 230 is only in the email about a declined payment. */
const RENEWAL_WORDS = Array.from({ length: 19 }, (_, i) => `CLM-400-${215 + i}`).filter(id => id !== "CLM-400-230");

/** Required membership emails: the confirmation, reminders, the renewal's 14 days (s266) and the end notice (s261(3)(a)). */
export const REQUIRED_EMAIL_CLAIMS = ["CLM-160", ...["047", "048", "063", "064",
  "123", "130", "131", "132", "133", "135", "143", "280", "353"].map(n => `CLM-400-${n}`), ...RENEWAL_WORDS];
/** What the account and the library say about refunds and payments we can't check. */
const ACCOUNT = ["100", "101", "102", "103", "191", "192", "194"].map(n => `CLM-400-${n}`);
/**
 * Until Ben approves every line above no real money is taken (lib/billing/available.ts), so nobody real gets one of these
 * emails with a line he hasn't read. An email is never sent with some of its lines left out. tests/notices/required-wording.test.ts finds any line missing here.
 */
export const requiredEmailWordingReady = () => [...REQUIRED_EMAIL_CLAIMS, ...ACCOUNT].every(claimSignedOff);

/** The corrected lines a gift buyer reads. They read as one, so until all are approved the earlier words show. */
export const GIFT = [...Array.from({ length: 13 }, (_, i) => 160 + i), 205, 206, 207, 208, 209, 210, 213].map(n => `CLM-400-${n}`);
export const giftWordingReady = () => GIFT.every(claimSignedOff);
/** Gift lines already in use that Ben has not approved yet. With those above, no gift is sold for real money until he has. */
export const GIFT_SALE = ["024", "036", "037", "038", "039", "040", "041", "042", "043", "044", "045", "060", "061", "173", "174", "211", "212", "320", "322", "323", "352", "355", "396"].map(n => `CLM-400-${n}`);
export const giftSaleWordingReady = () => giftWordingReady() && GIFT_SALE.every(claimSignedOff);
