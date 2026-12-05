import { brand } from "../brand";
import { gbp } from "../pricing";
import { endDateWords } from "../membership";
import { eventHash, parseBillingEvent, type BillingEvent } from "./fulfilment";

export interface ConfirmationMessage {
  key: string;
  to: string;
  subject: string;
  text: string;
}
/** Explicit injection only. This leaf supplies no production transport. */
export interface ConfirmationSender {
  send(message: ConfirmationMessage): Promise<"recorded" | "duplicate">;
}
/** Trusted harness reads these facts AFTER billing application commits. Never populate from webhook metadata. */
export interface ConfirmationContext {
  adult: { id: string; authSubject: string; email: string };
  intent: { id: string; userId: string; authSubject: string; sessionId: string; paymentId: string;
    tier: string; amountPence: number; currency: string; paidAt: string | null; refunded: boolean };
  receipt: { id: string; intentId: string; kind: string; digest: string };
  purchase: { intentId: string; userId: string; status: string; amountPence: number; paidAt: string };
  membership: { endsAt: string | null; closed: boolean };
}
export interface ConfirmationIo {
  /** Private committed records, including the adult account's recipient and calculated membership state. */
  load(event: BillingEvent): Promise<ConfirmationContext | null>;
  sender: ConfirmationSender;
}
const validDate = (value: string | null): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

/** Offline preparation only: no callers in routes/webhooks. Sender errors propagate after the billing outcome. */
export async function confirmBilling(input: unknown, io: ConfirmationIo): Promise<"recorded" | "duplicate" | "ignored"> {
  const event = parseBillingEvent(input);
  if (event.kind !== "paid" && event.kind !== "refunded") return "ignored";
  const context = await io.load(event);
  if (!context) throw new Error("confirmation_context");
  const { adult, intent, receipt, purchase, membership } = context;
  if (!adult.id || !adult.authSubject || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(adult.email) ||
      intent.id !== event.intentId || intent.userId !== adult.id || intent.authSubject !== adult.authSubject ||
      intent.sessionId !== event.sessionId || intent.paymentId !== event.paymentId || intent.tier !== event.tier ||
      intent.tier !== "system" || intent.amountPence !== event.amountPence || intent.currency !== event.currency ||
      !validDate(intent.paidAt) || Date.parse(intent.paidAt) !== Date.parse(event.capturedAt!) ||
      receipt.id !== event.id || receipt.intentId !== intent.id || receipt.kind !== event.kind || receipt.digest !== eventHash(event) ||
      purchase.intentId !== intent.id || purchase.userId !== adult.id || purchase.amountPence !== intent.amountPence ||
      !validDate(purchase.paidAt) || Date.parse(purchase.paidAt) !== Date.parse(intent.paidAt)) {
    throw new Error("confirmation_binding");
  }
  const refund = event.kind === "refunded";
  if (refund ? !intent.refunded || purchase.status !== "refunded" || membership.closed !== true
    : intent.refunded !== false || purchase.status !== "paid" || membership.closed !== false ||
      !validDate(membership.endsAt) || Date.parse(membership.endsAt) <= Date.parse(intent.paidAt)) {
    throw new Error("confirmation_state");
  }
  // Draft wording: terms sections 2, 5 and 6 / KW-D2. D2 approval and final wording check remain gates.
  const detail = refund
    ? `Your refund is complete.\nAmount refunded: ${gbp(intent.amountPence / 100)} ${intent.currency}\nRefund date: ${endDateWords(event.occurredAt)}\nYour household membership is closed.`
    : `Your purchase is complete.\nAmount paid: ${gbp(intent.amountPence / 100)} ${intent.currency}\nPurchase date: ${endDateWords(intent.paidAt!)}\nYour household membership ends on ${endDateWords(membership.endsAt!)}.\nIt does not renew by itself and we will not charge you again. If you want another year you can choose to renew at the price shown then.`;
  return io.sender.send({ key: `${intent.id}:${refund ? "refund" : "purchase"}`, to: adult.email,
    subject: `${brand.name}: ${refund ? "refund" : "purchase"} confirmation`,
    text: `${brand.name}\nPurchase reference: ${intent.id}\n${detail}` });
}
