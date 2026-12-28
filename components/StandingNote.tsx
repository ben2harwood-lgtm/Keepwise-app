import React from "react";
import Link from "next/link";
import { legal } from "../lib/legal";
import { hasLibraryAccess, type AccessUser } from "../lib/access";
import { refundDeadline, refundMessage } from "../lib/billing/membership-state";
import { paymentRefund, ukDay, type MemberPayment } from "../lib/billing/membership-account";
import { cancelEnds } from "../lib/billing/subscription";
import { salesOpen } from "../lib/sales-open";
import { offersAllowed } from "../lib/billing/offers";
import { lockedMembership, standingWords, type Standing, type StandingDetails } from "../lib/billing/standing";

/**
 * The next step for a parent whose membership was refunded (KW-STAGE-END N2): the support contact from
 * the seller settings when one is set, otherwise a plain line pointing at the contact details in the terms.
 */
export function RefundedHelp({ email = legal.supportEmail }: { email?: string }) {
  return email !== "to be confirmed" ? (
    <p data-refund-help>To ask about it, email <a href={`mailto:${email}`}>{email}</a>.</p>
  ) : (
    <p data-refund-help>To ask about it, use the contact details in our <Link href="/terms">terms</Link>.</p>
  );
}

/** The copy shown for saving counts as delivered today unless an earlier delivery is recorded. */
function WaitingDeadline({ payment }: { payment: MemberPayment }) {
  const paidAt = new Date(payment.paidAt);
  const today = cancelEnds({ paidAt, cancelInfoAt: new Date() });
  const extended = cancelEnds({ paidAt, cancelInfoAt: null });
  if (today.getTime() === extended.getTime()) return <p>Refund deadline: {refundDeadline(extended)}.</p>;
  return <>
    <p>If you save your confirmation today, your refund deadline is {refundDeadline(today)}.</p>
    <details>
      <summary>What if you never receive or save the cancellation information?</summary>
      <p>Refund deadline: {refundDeadline(extended)}.</p>
    </details>
  </>;
}

/** A payment date and its refund deadline always refer to the same invoice. */
export function StandingNote({ standing, state, payment, rejoin, sales }: StandingDetails & { sales: boolean }) {
  if (standing === "none") return null;
  const showMessage = state?.kind === "waiting" || state?.kind === "expired";
  const words = showMessage ? state.message : standingWords({ standing, state }, sales);
  const paidAt = typeof payment === "string" ? payment : payment?.paidAt;
  const showDeadline = showMessage || ((standing === "past_due" || state?.kind === "ended") &&
    typeof payment === "object" && paymentRefund(payment).right);
  return (
    <div data-standing={standing} data-membership-state={state?.kind ?? (standing === "waiting" ? "waiting" : undefined)}>
      {words && <p role="status">{words}</p>}
      {state?.kind === "ended" && state.endedAt && <p>Access ended on {ukDay(state.endedAt)}.</p>}
      {paidAt && <p>Paid: {ukDay(paidAt)}.</p>}
      {standing === "waiting" && typeof payment === "object" && !payment.cancelInfoAt && !payment.refunded
        ? <WaitingDeadline payment={payment} />
        : showDeadline && payment && <p>{refundMessage(payment)}</p>}
      {standing === "refunded" && <RefundedHelp />}
      {rejoin && sales && <p data-kw-buy><Link prefetch={false} href="/checkout/system">See the membership</Link></p>}
      <Link prefetch={false} className="button button-primary" href="/account">Go to your account</Link>
    </div>
  );
}

/** For /plan: show the purchase already under way instead of a second buy box. */
export async function planNotice(user: AccessUser | null, standing?: (u: AccessUser) => Promise<Standing>): Promise<React.ReactNode> {
  if (!user || hasLibraryAccess(user)) return null;
  const found = standing ? { standing: await standing(user) } : await lockedMembership(user);
  return found.standing === "none" ? null : <StandingNote {...found} sales={await salesOpen() && await offersAllowed()} />;
}
