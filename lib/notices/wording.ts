import { claimSignedOff } from "../trust/claims";

/** The separate email about paying a declined renewal. Not sent until Ben has approved these lines. */
export const PAYMENT_FAILED_CLAIMS = ["CLM-400-136", "CLM-400-137", "CLM-400-139", "CLM-400-140", "CLM-400-141", "CLM-400-142", "CLM-400-059"];

/** What happened to Family after a Plus refund that isn't confirmed yet. */
export const UPGRADE_REFUND_CLAIMS = ["CLM-400-131", "CLM-400-143", "CLM-400-144"];

/** Required membership emails: the confirmation, reminders, the renewal's 14 days (s266) and the end notice (s261(3)(a)). */
export const REQUIRED_EMAIL_CLAIMS = ["CLM-160", ...["030", "031", "032", "033", "034", "035", "047", "048", "049", "050", "055", "063", "064",
  "130", "132", "133", "134", "135"].map(n => `CLM-400-${n}`), ...UPGRADE_REFUND_CLAIMS];
/** What the account and the library say about refunds and payments we can't check. */
const ACCOUNT = ["100", "101", "102", "103"].map(n => `CLM-400-${n}`);
/**
 * Until Ben approves every line above, the earlier words are sent, never nothing, and no real money is taken
 * (lib/billing/available.ts). tests/notices/required-wording.test.ts finds any line missing here.
 */
export const requiredEmailWordingReady = () => [...REQUIRED_EMAIL_CLAIMS, ...ACCOUNT].every(claimSignedOff);

/** The corrected lines a gift buyer reads. They read as one, so until all are approved the earlier words show. */
export const GIFT = [...Array.from({ length: 13 }, (_, i) => 160 + i), 205, 206, 207, 208, 209, 210, 213].map(n => `CLM-400-${n}`);
export const giftWordingReady = () => GIFT.every(claimSignedOff);
/** Gift lines already in use that Ben has not approved yet. With those above, no gift is sold for real money until he has. */
export const GIFT_SALE = ["024", "036", "037", "038", "039", "040", "041", "042", "043", "044", "045", "060", "061", "173", "174", "211", "212"].map(n => `CLM-400-${n}`);
export const giftSaleWordingReady = () => giftWordingReady() && GIFT_SALE.every(claimSignedOff);
