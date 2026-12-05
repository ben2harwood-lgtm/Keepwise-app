import React from "react";
import Link from "next/link";
import { legal } from "../lib/legal";
import { hasLibraryAccess, type AccessUser } from "../lib/access";
import { purchaseStanding, STANDING_WORDS, type Standing } from "../lib/billing/standing";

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

/** Refunded, pending or confirming: the same plain words as the checkout page, and no buy link (KW-STAGE-END N1). */
export function StandingNote({ standing }: { standing: Exclude<Standing, "none" | "member"> }) {
  return (
    <div data-standing={standing}>
      <p role="status">{STANDING_WORDS[standing]}</p>
      {standing === "refunded" && <RefundedHelp />}
      <Link className="button button-primary" href="/account">Go to your account</Link>
    </div>
  );
}

/** For /plan: the note to show a signed-in adult who is not a member but has a purchase under way or refunded. */
export async function planNotice(user: AccessUser | null, standing: (u: AccessUser) => Promise<Standing> = purchaseStanding): Promise<React.ReactNode> {
  if (!user || hasLibraryAccess(user)) return null;
  const found = await standing(user);
  return found === "none" || found === "member" ? null : <StandingNote standing={found} />;
}
