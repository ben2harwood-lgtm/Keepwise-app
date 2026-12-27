import React from "react";
import { KeepAnswersNote, PurchaseNotes } from "../../components/TrustNotes";
import styles from "../member.module.css";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { FirstPhonePlan } from "../../components/FirstPhonePlan";
import { PLAN_TITLE } from "../../lib/first-phone/assemble";
import { publicFacts } from "../../lib/first-phone/plan";
import { canAccessLibrary } from "../../lib/guard";
import { getCurrentUser } from "../../lib/access";
import { renewalNotice } from "../../components/RenewalNotice";
import { planNotice } from "../../components/StandingNote";
import { isFreeSiteOnly } from "../../lib/release";
import { claimSignedOff } from "../../lib/trust/claims";
import { salesOpen } from "../../lib/sales-open";

// Per request: membership is read from the signed-in adult's session, never baked in when the site is built.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your first-phone plan",
  description: "Your first-phone plan, in order, made on your own device from your four answers.",
};

/**
 * /plan (free). The plan is put together in the browser from the answers kept on the device, so this
 * page never receives them. It hands the browser the public facts only: a step's how, limit and check
 * are for members and are not sent here. A member gets a button to the set-up steps instead of the buy box;
 * a refunded, pending or confirming purchase gets the checkout page's plain words instead (KW-STAGE-END N1).
 */
export default async function PlanPage() {
  // R0 (lib/release.ts): no accounts, so no member button, standing note or buy link.
  const freeOnly = isFreeSiteOnly();
  const sales = await salesOpen();
  const isMember = !freeOnly && await canAccessLibrary();
  const user = freeOnly ? null : await getCurrentUser();
  const notice = isMember || freeOnly ? null : await planNotice(user);
  return (
    <>
      <SiteHeader descriptor="First-phone plan" />
      <main className={`kw-backdrop ${styles.screen}`}>
        <section className="container narrow">
          <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
            <p className="eyebrow">Your first-phone plan</p>
            <h1 className="fp-title">{PLAN_TITLE}</h1>
          </div>
        </section>
        <section className="container narrow">
          <div className="kw-glass">
            {isMember && await renewalNotice(user)}
            <FirstPhonePlan facts={publicFacts} isMember={isMember} notice={notice} sales={sales} keepNote={<KeepAnswersNote />}
              removeProblem={claimSignedOff("CLM-400-089") ? "We couldn’t confirm that your saved answers have gone from this browser. Before anyone else uses it, clear this site’s data in your browser settings." : null}
              storedNote={claimSignedOff("CLM-400-068") && <p className="fine">The answers from your file are only in this tab. The answers saved on this device are the ones you kept before. To save these instead, untick the box, then tick it again.</p>}>
              {sales && !isMember && !notice && <PurchaseNotes surface="/plan" />}
            </FirstPhonePlan>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
