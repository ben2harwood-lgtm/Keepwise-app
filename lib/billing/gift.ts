import type { SupabaseClient } from "@supabase/supabase-js";
import { brand } from "../brand";
import { syncLive } from "../sync/switch";
import { gbpPence } from "../pricing";
import { giftWordingReady } from "../notices/wording";
import { claimSignedOff } from "../trust/claims";
import { cancelDeadlines, commercialRefundEnds, endOfUkDay, ukDate } from "./subscription";

export const GIFT_TERMS = "After payment, save your confirmation on the gift page. A late save can delay release. You can’t download or use the code until the 14-day refund window and any longer cancellation period have ended. While it’s locked, you can cancel on the gift page for a full refund. The 365 days start when the recipient redeems the code, even if they already have access. The gift doesn’t renew. Any existing subscription continues separately.";
export const GIFT_REFUNDS = "While your account stays open, an unused gift stays locked and refundable until you save the confirmation and both deadlines pass. You have at least until the end of the 14th day after payment, UK time, extended to the next working day if that falls on a weekend or UK bank holiday. Your confirmation shows both deadlines and the release date. If you delete your account, you lose access to the download and refund buttons for this gift. Cancellation or a refund voids an unused code. A later refund leaves an already redeemed gift running. Your legal rights are unaffected.";

/** These refund terms name "your confirmation", which the email is also called, but only the file has the dates. */
export const giftRefunds = () => giftWordingReady() ? GIFT_REFUNDS.replace("Your confirmation shows both deadlines and the release date.",
  "The confirmation file shows our full refund deadline and when the code becomes available.") : GIFT_REFUNDS;
/** A cancelled gift's record has no such file to point to. */
const giftRefundsRecord = GIFT_REFUNDS.replace(" Your confirmation shows both deadlines and the release date.", "");
const GIFT_ARRIVED = "The code stays locked until you tell us on your gift page that this file has arrived.";
/** For the email and the file: the legal period apart from our longer promise, and what counts as cancelling in time. */
export const GIFT_CANCEL_LAW = "You normally have until the end of the 14th day after the day you enter into this contract to cancel. If we failed to give you the required cancellation information, the law can give you longer. Our full refund promise also covers the whole time your gift is locked.";
export const GIFT_CANCEL_SENT = "You only need to send your cancellation before the deadline. It still counts if we receive it later. We will refund your original payment method without charging a fee.";

/** Before the buyer orders (Consumer Contracts Regulations 2013 regs 13 and 14): what the gift is, what it needs, how to pay. */
const GIFT_OFFER = "One payment gives the recipient 365 days of access from redemption, for use with their household. Other adults cannot currently access this membership through their own accounts. The membership includes a personalised first-phone plan, printable family resources, guides to apps, games and devices, short parent courses, practice conversations, household planning tools and updates. The recipient needs an up-to-date web browser, internet access and email for sign-in codes. The gift does not renew automatically.";
/** The limit on other adults is said only while household sharing is closed. */
export const giftOffer = () => syncLive() ? GIFT_OFFER.replace(" Other adults cannot currently access this membership through their own accounts.", "") : GIFT_OFFER;
export const GIFT_DELIVERY = "Your gift code is delivered online through your gift page once it unlocks.";
/** For the account deletion page: a gift without a code, or with one the buyer hasn't said they received (kws_r106_fixes.sql). */
export const GIFT_DELETED = "If a gift is unused and you haven’t told us on your gift page that its code file has arrived, deleting your account cancels that gift, and we refund it in full to your original card. Its code then stops working, even if you have already passed it on.";
/** The other kind: the buyer said the code file arrived. Nobody can ask for it again once the account has gone. */
export const GIFT_CODE_CHECK = "You told us that the code file for a gift you bought has arrived, so deleting your account does not cancel or refund that gift. Check that you, or the person you gave it to, still have the file. We cannot send it again after your account is deleted. If nobody has it, replace the code on your gift page first.";
/** On the gift page, once a code has been made. */
export const GIFT_CODE_ARRIVED = "Once the code file has arrived, refresh this page and choose “I have the gift code”. If you delete your KeepWise account without telling us and the gift is still unused, we cancel the gift and refund it.";
export const GIFT_UNCHECKED = "We couldn’t check whether you have bought a gift that hasn’t been used. If you have, use your gift page before you delete your account.";
const howToCancel = (where: string) => `To cancel without giving a reason, choose "Refund this unused gift" ${where} or send us a clear message by email or post using the details above before the deadline. You can use this optional form.`;
const cancelForm = (seller: string, ordered?: string) => `To ${seller}\nI hereby give notice that I cancel my contract for the ${brand.name} gift membership above. ${!giftWordingReady() ? "" : ordered ? `Ordered on ${ordered}. ` : "Ordered on ______. "}Name ______ Address ______ Date ______ Signature (paper only) ______`;

/** The whole contract, for someone who cancelled before they had a copy of it. Used by the saved record and the email. */
export const giftContractRecord = (f: { seller: string; service: string; complaints: string; ordered?: string; until?: string; origin?: string | null }): string[] => [
  "The contract as it stood when you paid, for your records:", f.seller, ...f.service.split("\n\n"), GIFT_TERMS, giftRefundsRecord,
  ...(giftWordingReady() ? [...(f.until ? [`You could cancel until at least the end of ${f.until} (UK time).`] : []), GIFT_CANCEL_LAW, GIFT_CANCEL_SENT] : []),
  howToCancel("on your gift page"), cancelForm(f.seller, f.ordered),
  `${f.complaints}${f.origin ? ` Our full terms are at ${f.origin}/terms.` : ""}`,
];

/** The two dates in that record. */
export const giftRecordDates = (orderedAt: Date | null | undefined, paidAt: Date) => ({ ordered: orderedAt ? day(orderedAt) : undefined, until: lastDay(commercialRefundEnds(paidAt)) });

/** The intent tier and the UK start-now version together identify the words shown.
 * Only the recipient asks for immediate access. */
export function giftWording(action: "buy" | "redeem", digitalAcknowledgement: boolean): string {
  if (action === "buy") return "I understand that the gift stays locked until I save my confirmation, confirm that I have received it, and my refund window closes.";
  return "Please start my membership straight away." + (digitalAcknowledgement
    ? " I understand that once the library and downloads open, the legal right to cancel does not apply to that digital content."
    : " This does not affect legal cancellation rights.");
}

export interface Gift {
  intent: string;
  paid_at: string;
  refund_until: string | null;
  amount_pence: number;
  issued: boolean;
  redeemed: boolean;
  refunded: boolean;
  pending: boolean;
  refundable: boolean;
  /** When the emailed contract was delivered, if it was. */
  emailed_at?: string | null;
  /** When the buyer placed the order. It can be the day before the money was taken. */
  ordered_at?: string | null;
  /** The UK days (YYYY-MM-DD) of the files downloaded and not confirmed yet. */
  copy_days?: string[];
  /** Names the current code. A replacement must name the one it replaces. */
  code_version?: number;
  /** The buyer has said that the file with the current code arrived. */
  code_kept?: boolean;
}

export async function buyerGifts(db: SupabaseClient, buyer: string, mode: "test" | "live"): Promise<Gift[]> {
  const { data, error } = await db.rpc("kws_gifts_for", { buyer, mode });
  if (error || !Array.isArray(data)) throw new Error("gift_unavailable");
  return data;
}

/** Before an account goes: which gifts does this adult hold that nobody has used? Deleting the account refunds one whose code
 * they haven't said they received, and keeps one whose code they have. A list that can't be read is "unknown", never "no". */
export async function unusedGift(db: SupabaseClient, buyer: string, mode: "test" | "live"): Promise<"refunded" | "kept" | "both" | "no" | "unknown"> {
  try {
    const unused = (await buyerGifts(db, buyer, mode)).filter(gift => !gift.redeemed && !gift.refunded && !gift.pending);
    const kept = unused.filter(gift => gift.code_kept).length;
    return !unused.length ? "no" : !kept ? "refunded" : kept === unused.length ? "kept" : "both";
  } catch { return "unknown"; }
}

// One-off supplies continue to use receipt-based correction after the subscription change.
// Our promise counts from the saved file, however old the purchase is (Astra roll-80 Q05 J01-2). The law counts from the first time the buyer got the cancellation details, usually by email.
export function giftDeadlines(paidAt: Date, savedAt: Date, emailedAt: Date | null = null) {
  const file = cancelDeadlines({ paidAt, cancelInfoAt: savedAt, oneOffGift: true });
  const fromFile = commercialRefundEnds(savedAt);
  const saved = { ...file, promised: file.promised > fromFile ? file.promised : fromFile };
  if (!emailedAt || emailedAt >= savedAt) return saved;
  const { statutory, extended } = cancelDeadlines({ paidAt, cancelInfoAt: emailedAt, oneOffGift: true });
  return { ...saved, statutory, extended };
}

/** A file asked for in the last hour of a day can finish arriving after midnight, so it is the next day's file and carries
 * that day's date throughout. It never replaces one downloaded earlier (roll-106 Q04 J01-1). The database counts the same hour. */
const ARRIVES_WITHIN_MS = 60 * 60_000;
const fileDate = (at: Date) => new Date(at.getTime() + ARRIVES_WITHIN_MS);
const day = (date: Date) => date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });
const lastDay = (end: Date) => day(new Date(end.getTime() - 1));

export async function giftConfirmation(db: SupabaseClient, buyer: string, intent: string,
  mode: "test" | "live", origin: string, seller: string | null, details: { service: string; complaints: string }) {
  const gift = (await buyerGifts(db, buyer, mode)).find(row => row.intent === intent);
  if (!gift) throw new Error("gift_unavailable");
  const paid = new Date(gift.paid_at);
  const saved = new Date();
  const { statutory, promised, extended } = giftDeadlines(paid, fileDate(saved), gift.emailed_at ? new Date(gift.emailed_at) : null);
  if (!statutory) throw new Error("gift_unavailable");
  const ordered = gift.ordered_at ? day(new Date(gift.ordered_at)) : undefined;
  const purchase = `${brand.name} gift membership\n${seller ? seller + "\n" : ""}Reference ${intent}\nPaid ${gbpPence(gift.amount_pence)} once on ${day(paid)}.`;
  // A gift redeemed before confirmations existed keeps its dates and its redeemed state. Its record is a
  // purchase record only: no refund promise and no code release, because neither can be given any more.
  const redeemedRecord = gift.redeemed
    ? [purchase, `Confirmation saved on ${day(saved)}. All dates are UK dates.`,
       "This gift has already been redeemed. This is a record of your purchase only."].join("\n\n")
    : null;
  const receipt = redeemedRecord ? redeemedRecord : seller ? [
    purchase, details.service, GIFT_TERMS, giftRefunds(),
    `Confirmation saved on ${day(fileDate(saved))}. All dates are UK dates.`,
    // We can't show when the law's own period began, so the file gives our deadline and says when the law can give longer (Q07 J01-2).
    giftWordingReady() ? `You can cancel and get all your money back until the end of ${lastDay(promised)} (UK time). Our refund promise gives you at least 14 days after the date shown on this confirmation.`
      : `Your legal cancellation period${extended ? " has been extended and" : ""} ${statutory <= saved ? "ended" : "ends"} at the end of ${lastDay(statutory)}. Our full refund promise runs through ${lastDay(promised)}.`,
    ...(giftWordingReady() ? [GIFT_CANCEL_LAW, GIFT_CANCEL_SENT, GIFT_ARRIVED] : []),
    `Once you confirm receipt of this file, and unless cancelled or refunded, the code becomes available no earlier than the start of ${day(promised)} at ${origin}/gift. Give it privately to an adult parent or carer. They sign in there to start access. Neither of you is charged again for this gift.`,
    howToCancel(`at ${origin}/gift`), cancelForm(seller, ordered),
    `${details.complaints} Our full terms are at ${origin}/terms.`,
  ].join("\n\n") : null;
  const { data, error } = await db.rpc("kws_gift_confirmation_downloaded", {
    buyer, intent, mode, saved_at: saved.toISOString(), release_at: promised.toISOString(), receipt,
  });
  if (error || !data) throw new Error("gift_unavailable");
  const status = [
    data.cancelled_at && `You asked us to cancel this gift on ${day(new Date(data.cancelled_at))}. The code cannot be used.`,
    data.refunded && "The payment has been refunded.",
  ].filter(Boolean).join("\n");
  if (!data.copy && !status) throw new Error("gift_unavailable");
  if (data.copy) return [data.copy, status].filter(Boolean).join("\n\n");
  // Cancelled before any copy was saved: the outcome first, then the whole contract they made (reg 16).
  return [purchase, status, ...(seller ? giftContractRecord({ seller, ...details, ordered, until: lastDay(commercialRefundEnds(paid)), origin }) : [])].join("\n\n");
}

/** The files the buyer can say they have: the ones downloaded, and today's, in case it was downloaded from this very page. */
export const giftCopyDays = (gift: Pick<Gift, "copy_days">, now = new Date()): string[] => [...new Set([...gift.copy_days ?? [], ukDate(fileDate(now))])];
export const giftCopyDay = (isoDay: string) => lastDay(endOfUkDay(isoDay));

/** Added to the kept copy when its dates moved. */
export const giftLateNote = (release: Date) => `You told us on a later day that this file had arrived, so we have moved your dates. You can now cancel and get all your money back until the end of ${lastDay(release)} (UK time). The gift code becomes available no earlier than the start of ${day(release)}.`;

/**
 * The buyer says which file arrived. Only now do its dates count. If they say so on a later UK day, the file may have finished
 * arriving after midnight, so the database takes the next day's dates (kwn_r113_notices.sql). They only ever move later.
 * One day at most, on purpose: the file comes in one answer when they ask for it, so it can finish after midnight but not days later.
 * Counting from the day of the press would lock the gift for 14 more days when somebody only presses late.
 * False when no file was downloaded that day.
 */
export async function giftConfirmationSaved(db: SupabaseClient, buyer: string, intent: string, mode: "test" | "live", copyDay: string): Promise<boolean> {
  const gift = (await buyerGifts(db, buyer, mode)).find(row => row.intent === intent);
  if (!gift) throw new Error("gift_unavailable");
  const next = new Date(Date.parse(`${copyDay}T12:00:00Z`) + 86_400_000);
  const late = giftDeadlines(new Date(gift.paid_at), next, gift.emailed_at ? new Date(gift.emailed_at) : null).promised;
  const { data, error } = await db.rpc("kws_gift_confirmation_saved", { buyer, intent, mode, day: copyDay,
    late_release: late.toISOString(), late_note: claimSignedOff("CLM-400-396") ? giftLateNote(late) : null });
  if (error) throw new Error("gift_unavailable");
  return data === true;
}

/** The buyer says the file with this code arrived. False when the code has been replaced since the page was opened. */
export async function giftCodeSaved(db: SupabaseClient, buyer: string, intent: string, mode: "test" | "live", version: number): Promise<boolean> {
  const { data, error } = await db.rpc("kws_gift_code_saved", { buyer, intent, mode, version });
  if (error) throw new Error("gift_unavailable");
  return data === true;
}
