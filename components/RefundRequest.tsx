import React from "react";
import { legal } from "../lib/legal";
import { refundMailto, type RefundablePurchase } from "../lib/billing/refund";
import { RefundedHelp } from "./StandingNote";

/**
 * KW-REFUND-REQ: shown on the member's home only during the promised refund window.
 * With no support email set, the same calm line as RefundedHelp, pointing to the terms.
 */
export function RefundRequest({ purchase, email = legal.supportEmail }: { purchase: RefundablePurchase | null; email?: string }) {
  if (!purchase) return null;
  return (
    <div data-refund-request>
      <p>You can still ask for a full refund.</p>
      {email !== "to be confirmed"
        ? <p><a href={refundMailto(email, purchase)}>Ask for a refund</a></p>
        : <RefundedHelp email={email} />}
    </div>
  );
}
