import React from "react";
import Link from "next/link";
import { legal } from "../lib/legal";
import { hasLibraryAccess, type AccessUser } from "../lib/access";
import { refundMessage } from "../lib/billing/membership-state";
import { ukDay } from "../lib/billing/membership-account";
import { lockedMembership, STANDING_WORDS, type Standing, type StandingDetails } from "../lib/billing/standing";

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

/** A payment date and its refund deadline always refer to the same invoice. */
export function StandingNote({ standing, state, payment }: StandingDetails) {
  if (standing === "none") return null;
  const dated = state?.kind === "waiting" || state?.kind === "expired";
  const paidAt = typeof payment === "string" ? payment : payment?.paidAt;
  return (
    <div data-standing={standing} data-membership-state={state?.kind ?? (standing === "waiting" ? "waiting" : undefined)}>
      <p role="status">{dated ? state.message : STANDING_WORDS[standing]}</p>
      {dated && paidAt && <p>Paid: {ukDay(paidAt)}.</p>}
      {dated && payment && <p>{refundMessage(payment)}</p>}
      {standing === "refunded" && <RefundedHelp />}
      <Link className="button button-primary" href="/account">Go to your account</Link>
    </div>
  );
}

/** For /plan: show the purchase already under way instead of a second buy box. */
export async function planNotice(user: AccessUser | null, standing?: (u: AccessUser) => Promise<Standing>): Promise<React.ReactNode> {
  if (!user || hasLibraryAccess(user)) return null;
  const found = standing ? { standing: await standing(user) } : await lockedMembership(user);
  return found.standing === "none" ? null : <StandingNote {...found} />;
}
