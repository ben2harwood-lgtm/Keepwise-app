import type { SupabaseClient } from "@supabase/supabase-js";
import { brand } from "../brand";
import { gbpPence } from "../pricing";
import { cancelDeadlines } from "./subscription";

export const GIFT_TERMS = "After payment, save your confirmation on the gift page. A late save can delay release. You can’t download or use the code until the 14-day refund window and any longer cancellation period have ended. While it’s locked, you can cancel on the gift page for a full refund. The 365 days start when the recipient redeems the code, even if they already have access. The gift doesn’t renew. Any existing subscription continues separately.";
export const GIFT_REFUNDS = "While your account stays open, an unused gift stays locked and refundable until you save the confirmation and both deadlines pass. You have at least until the end of the 14th day after payment, UK time, extended to the next working day if that falls on a weekend or UK bank holiday. Your confirmation shows both deadlines and the release date. If you delete your account, you lose access to the download and refund buttons for this gift. Cancellation or a refund voids an unused code. A later refund leaves an already redeemed gift running. Your legal rights are unaffected.";

/** The intent tier and the UK start-now version together identify the words shown.
 * Only the recipient asks for immediate access. */
export function giftWording(action: "buy" | "redeem", digitalAcknowledgement: boolean): string {
  if (action === "buy") return "I understand that the gift stays locked until I save my confirmation and my refund window closes.";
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
}

export async function buyerGifts(db: SupabaseClient, buyer: string, mode: "test" | "live"): Promise<Gift[]> {
  const { data, error } = await db.rpc("kws_gifts_for", { buyer, mode });
  if (error || !Array.isArray(data)) throw new Error("gift_unavailable");
  return data;
}

// One-off supplies continue to use receipt-based correction after the subscription change.
export function giftDeadlines(paidAt: Date, savedAt: Date) {
  return cancelDeadlines({ paidAt, cancelInfoAt: savedAt, oneOffGift: true });
}

const day = (date: Date) => date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });
const lastDay = (end: Date) => day(new Date(end.getTime() - 1));

export async function giftConfirmation(db: SupabaseClient, buyer: string, intent: string,
  mode: "test" | "live", origin: string, seller: string | null, details: { service: string; complaints: string }) {
  const gift = (await buyerGifts(db, buyer, mode)).find(row => row.intent === intent);
  if (!gift) throw new Error("gift_unavailable");
  const paid = new Date(gift.paid_at);
  const saved = new Date();
  const { statutory, promised, extended } = giftDeadlines(paid, saved);
  if (!statutory) throw new Error("gift_unavailable");
  const purchase = `${brand.name} gift membership\n${seller ? seller + "\n" : ""}Reference ${intent}\nPaid ${gbpPence(gift.amount_pence)} once on ${day(paid)}.`;
  const availability = promised <= saved
    ? `when you save this confirmation on ${day(saved)}`
    : `from the start of ${day(promised)}`;
  // A gift redeemed before confirmations existed keeps its dates and its redeemed state. Its record is a
  // purchase record only: no refund promise and no code release, because neither can be given any more.
  const redeemedRecord = gift.redeemed
    ? [purchase, `Confirmation saved on ${day(saved)}. All dates are UK dates.`,
       "This gift has already been redeemed. This is a record of your purchase only."].join("\n\n")
    : null;
  const receipt = redeemedRecord ? redeemedRecord : seller ? [
    purchase, details.service, GIFT_TERMS, GIFT_REFUNDS,
    `Confirmation saved on ${day(saved)}. All dates are UK dates.`,
    `Your legal cancellation period${extended ? " has been extended and" : ""} ends at the end of ${lastDay(statutory)}. Our full refund promise runs through ${lastDay(promised)}.`,
    `Unless cancelled or refunded, the code is available ${availability} at ${origin}/gift. Give it privately to an adult parent or carer. They sign in there to start access. Neither of you is charged again for this gift.`,
    `To cancel without giving a reason, choose "Refund this unused gift" at ${origin}/gift or send us a clear message by email or post using the details above before the deadline. You can use this optional form.`,
    `To ${seller}\nI hereby give notice that I cancel my contract for the ${brand.name} gift membership above. Name ______ Address ______ Date ______ Signature (paper only) ______`,
    `${details.complaints} Our full terms are at ${origin}/terms.`,
  ].join("\n\n") : null;
  const { data, error } = await db.rpc("kws_save_gift_confirmation", {
    buyer, intent, mode, saved_at: saved.toISOString(), release_at: promised.toISOString(), receipt,
  });
  if (error || !data) throw new Error("gift_unavailable");
  const status = [
    data.cancelled_at && `We received your gift cancellation on ${day(new Date(data.cancelled_at))}. The code cannot be used.`,
    data.refunded && "The payment has been refunded.",
  ].filter(Boolean).join("\n");
  if (!data.copy && !status) throw new Error("gift_unavailable");
  return [data.copy ?? purchase, status].filter(Boolean).join("\n\n");
}
