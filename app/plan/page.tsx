import React from "react";
import { KeepAnswersNote, PurchaseNotes, TabOnlyNote } from "../../components/TrustNotes";
import styles from "../member.module.css";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { inStoreApp } from "../../lib/billing/offers";
import { SiteFooter } from "../../components/SiteFooter";
import { AdultPage } from "../../components/household/AdultPage";
import { adultTag } from "../../lib/household/adult-tag";
import { FirstPhonePlan } from "../../components/FirstPhonePlan";
import { KEEP_ANSWERS } from "../../lib/first-phone/keep-switch";
import { PLAN_TITLE } from "../../lib/first-phone/assemble";
import { publicFacts } from "../../lib/first-phone/plan";
import { canAccessLibrary } from "../../lib/guard";
import { getCurrentUser } from "../../lib/access";
import { renewalNotice } from "../../components/RenewalNotice";
import { planNotice } from "../../components/StandingNote";
import { isFreeSiteOnly } from "../../lib/release";
import { CLEARING_WARNING } from "../../lib/deletion-copies";
import { claimSignedOff } from "../../lib/trust/claims";
import { salesOpen } from "../../lib/sales-open";
import { offersAllowed } from "../../lib/billing/offers";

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
  const sales = await salesOpen() && await offersAllowed();
  const isMember = !freeOnly && await canAccessLibrary();
  const user = freeOnly ? null : await getCurrentUser();
  const notice = isMember || freeOnly ? null : await planNotice(user);
  const content = (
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
            <FirstPhonePlan facts={publicFacts} isMember={isMember} notice={notice} sales={sales} keepNote={KEEP_ANSWERS ? <KeepAnswersNote /> : <TabOnlyNote />}
              clearLabel={!KEEP_ANSWERS && claimSignedOff("CLM-400-104") ? "Clear my answers from this tab" : undefined}
              unreadFile={claimSignedOff("CLM-400-105") ? "We couldn’t read that file. Try again." : null}
              removeProblem={claimSignedOff("CLM-400-089") ? `We couldn’t confirm that your saved answers have gone from this browser. Before anyone else uses it, clear this site’s data in your browser settings.${CLEARING_WARNING}` : null}
              clearChanged={claimSignedOff("CLM-400-097") ? "Your saved answers changed in another tab, so they weren’t cleared. Check the answers saved now. To clear them, press the button again." : null}
              keepChanged={claimSignedOff("CLM-400-110") ? "The saved answers were not replaced. To replace them with the answers shown here, choose “Save these answers instead” again." : null}
              untickBeside={claimSignedOff("CLM-400-260") ? "The saved answers are still on this device. Open your plan in a new tab to check them. If you want to remove them, untick “Keep my answers on this device” there." : null}
              untickChanged={claimSignedOff("CLM-400-112") ? "Your saved answers changed in another tab, so they are still saved on this device. Check them first. To remove them, untick the box again." : null}
              unreadable={claimSignedOff("CLM-400-113") ? "We couldn’t open the answers saved in this browser. They may still be here. Try again, or open the four questions. If your saved answers appear there, changing them won’t change the copy saved on this device until you choose “Save these answers instead” on your plan." : null}
              storedNote={claimSignedOff("CLM-400-068") && <p className="fine">This tab is using a separate copy of your answers. Answers saved on this device may be the same or different. To replace the saved copy, choose “Save these answers instead”.</p>}>
              {sales && !isMember && !notice && <PurchaseNotes surface="/plan" />}
            </FirstPhonePlan>
          </div>
        </section>
      </main>
  );
  return (
    <>
      <SiteHeader descriptor="First-phone plan" storeApp={await inStoreApp()} />
      {/* The notices are about one adult's membership (R73 J01-1). */}
      {user ? <AdultPage owner={adultTag(user.id)}>{content}</AdultPage> : content}
      <SiteFooter />
    </>
  );
}
