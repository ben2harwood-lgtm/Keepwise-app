import { appleStore } from "../../lib/billing/apple/store";
import { applePaywallGatedCopy } from "../../lib/apple-iap/copy";
import { APPLE_UK_TERMS_URL } from "../../lib/apple-iap/paths";
import { addition } from "../../lib/privacy-app-words";
import { claimSignedOff } from "../../lib/trust/claims";
import { searchMetadata } from "@/lib/search";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { inStoreApp } from "../../lib/billing/offers";
import { SiteFooter } from "../../components/SiteFooter";
import { brand } from "../../lib/brand";
import { KEEP_ANSWERS } from "../../lib/first-phone/keep-switch";
import { icoRegistration } from "../../components/TrustNotes";
import { deletionRuns } from "../../lib/billing/retention-run";
import { companyIntro, legal, noticesReady, libraryRequirements, noticeDetails, paymentMethod, sharingOn, supplyLimits, syncLive } from "../../lib/legal";
import { CANCEL_NOTICE, firstRenewalDate, MINIMUM_COMMITMENT, PRICE_CHANGES, SUBSCRIPTION_BILLING_READY } from "../../lib/checkout";
import { foundingDisclosed, foundingTerms } from "../../lib/billing/founding";
import { giftRefunds, GIFT_TERMS } from "../../lib/billing/gift";
import { monthlyReminders, yearlyReminders } from "../../lib/notices/schedule";
import { membershipStart, planPrices, MONTHLY_BILLING } from "../../lib/offer";
import { isOfferedPlan } from "../../lib/pricing";

// Built on each request, to match the release, contact settings and household sharing.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...searchMetadata("/terms"), title: "Terms, in plain English" };

export default async function TermsPage() {
  const { accounts, membershipProposed, membership, identity, seller, email } = await noticeDetails();
  const running = accounts && await deletionRuns();
  const storeApp = await inStoreApp();
  return (
    <>
      <SiteHeader descriptor="Terms" storeApp={storeApp} />
      <main>
        <section className="section">
          <div className="container legal-content">
            {/* The same test as the privacy notice, so the terms never leave Draft alone. */}
            {!noticesReady(membership ? "payments" : accounts ? "accounts" : "site", email, !!icoRegistration(legal.icoNumber, legal.name), running, true)
              && <p role="status">Draft. These terms are not yet in force.</p>}
            <h1 className="page-title">Terms, in plain English</h1>
            {membership && appleStore() !== null && <AppleTerms />}
            {membership && <DirectOnly />}
            {membership && <dl className="card" aria-label="Membership at a glance">
              <dt><strong>Who can buy</strong></dt>
              <dd>{supplyLimits}</dd>
              <dt><strong>What you need</strong></dt>
              <dd>{libraryRequirements}</dd>
              <dt><strong>Payment and commitment</strong></dt>
              <dd>{paymentMethod} {MINIMUM_COMMITMENT} {membershipStart}</dd>
              <dt><strong>Renewal</strong></dt>
              <dd>{PRICE_CHANGES} {CANCEL_NOTICE}</dd>
              <dt><strong>Your rights in full</strong></dt>
              <dd><Link href="#cancelling">Cancelling and refunds</Link> and <Link href="#consumer-rights">your consumer rights</Link></dd>
            </dl>}
            {(identity || email) && <section>
              <h2>{membership && "1. "}Who we are.</h2>
              {seller
                ? <p>{companyIntro(email)}</p>
                : <p>{identity && `${brand.name} is provided by ${identity}.`}{email && ` Contact: ${email}.`}</p>}
            </section>}
            {membership ? <MembershipTerms identity={identity} email={email} storeApp={storeApp} /> : <FreeTerms accounts={accounts} membershipProposed={membershipProposed} email={email} />}
          </div>
        </section>
      </main>
      <SiteFooter companySurface="/terms" />
    </>
  );
}

/** Says that a part is only for people who pay us directly, while memberships can also be bought through Apple. */
const DirectOnly = () => <>{appleStore() !== null && addition("termsDirect").map(line => <p key={line}>{line}</p>)}</>;

/** Everything somebody who pays Apple needs, in one place and first on the page. The iPhone app's purchase screen links here. */
function AppleTerms() {
  const words = addition("termsApple");
  if (!words.length) return null;
  const { renewal, reminders, priceChanges, prePurchase } = applePaywallGatedCopy();
  return <section id="apple">
    {[...words, renewal, reminders, priceChanges, prePurchase].map(line => line && <p key={line}>{line}</p>)}
    <p><a href={APPLE_UK_TERMS_URL}>Apple’s terms</a></p>
  </section>;
}

function FreeTerms({ accounts, membershipProposed, email }: { accounts: boolean; membershipProposed: boolean; email: string | null }) {
  return (
    <>
      <section>
        <h2>Using the free site</h2>
        {accounts
          ? <p>Parents and carers aged 18 or over can sign in with an emailed code. Keep your sign-in private.</p>
          : <p>You can use the guides, checklists and family tools for free. There is no sign-in and we take no payments.</p>}
        {/* Pages that show prices link here before checkout opens. */}
        {membershipProposed && <p id="cancelling">Checkout is closed. We plan to offer membership, but you cannot buy it here yet.</p>}
        {accounts && <DeviceTerms />}
        <p>Parents and carers can use the guides with children. Talk through the steps together before changing a device setting.</p>
      </section>
      <section>
        <h2>Using and sharing the materials</h2>
        <p>You may print or download the materials for your household and share them with people who look after your child. Please do not sell or republish them, disrupt the site or use it to harm anyone.</p>
        <p>We may update the guides as devices and apps change. If a step differs from the maker’s instructions, follow the maker’s instructions. See our <Link href="/privacy">privacy notice</Link> for what stays on your device.</p>
      </section>
      {/* Red-team 18 Dec 2026 (payments D1): checkout and emails link here, so the anchor exists before membership goes on sale.
          The anchor is the "Checkout is closed" line above, so the page has only one. This section is true only while nobody
          can have paid, so it goes when live buying is built (SUBSCRIPTION_BILLING_READY). */}
      {membershipProposed && !SUBSCRIPTION_BILLING_READY && <section>
        <h2>Cancelling and refunds</h2>
        <p>Paid membership is not on sale yet. We will publish the cancellation and refund terms before selling membership.</p>
      </section>}
      {accounts && foundingDisclosed() && <section id="founding-families">
        <h2>If you join as a Founding Family</h2>
        <ul>{foundingTerms(sharingOn()).map(line => <li key={line}>{line}</li>)}</ul>
      </section>}
      {accounts && <section>
        <h2>Closing your account</h2>
        <p>You can delete your account at any time from your account page. We may close an account that is used to attack the site or harm anyone. Unless it could put someone at risk, we will explain why we closed the account and how you can ask us to reconsider.</p>
      </section>}
      <section>
        <h2>What {brand.name} is not</h2>
        <NotAdvice />
      </section>
      <section>
        <h2>If you need help now</h2>
        <p>We cannot respond to emergencies. If a child is in immediate danger, call 999. For other urgent worries, see <Link href="/emergency">where to get help</Link>.</p>
      </section>
      <section>
        <h2>Complaints</h2>
        <Complaints email={email} />
        <p>{NO_LIMIT}</p>
      </section>
      <section>
        <h2>Changes and your legal rights</h2>
        <p>We may change these terms to keep the service accurate, safe or lawful. We will explain important changes before they apply.{accounts && foundingDisclosed() && " We will honour the free year we promised when you joined, unless we reasonably need to suspend or close the account to prevent serious misuse or protect someone."}</p>
        <LegalRights />
      </section>
    </>
  );
}

// The free and membership terms share these.
const NO_LIMIT = "Nothing in these terms limits our responsibility where the law does not allow it, such as for fraud or for death or personal injury caused by our negligence.";
const NotAdvice = () => <p>{brand.name} provides general information. It cannot monitor a device, respond to emergencies or guarantee anyone’s safety. It does not replace professional legal, medical or safeguarding advice. Phones and apps change. We include sources and checking dates where available. If a device instruction differs from the maker’s current guidance, follow the maker’s guidance.</p>;
const Complaints = ({ email }: { email: string | null }) => <p>If something is wrong, {email ? `email ${email}` : "contact us"} and tell us what happened. We will look into it and reply.</p>;
const LegalRights = () => <p>Nothing in these terms takes away rights you have under UK consumer law. The law of England and Wales applies to these terms. You still have the consumer protections that apply where you live. Nothing here prevents you from bringing a claim in a court available to you under the law.</p>;

function DeviceTerms() {
  return <p>{KEEP_ANSWERS && "You can choose to keep your first-phone answers for later. "}Your answers, plan and progress are held in your browser on the device you used, not on our servers{syncLive() ? ", unless you choose to share your household plan with other adults in your household: then it is locked on your device and shared through our servers, as our privacy notice explains, and later changes to the household map are sent automatically while sharing is on" : ""}. {syncLive() ? "Otherwise they" : "They"} do not move to your other devices and we cannot recover them. Clearing this site’s data in your browser removes anything saved there. Close any open KeepWise tabs too, and delete any copies you downloaded. {!KEEP_ANSWERS && claimSignedOff("CLM-400-099") && "Reloading or closing this tab can clear your first-phone answers from the page. It won’t delete any file you downloaded or loaded. "}For your first-phone plan, choose “Download my answers” on its page. That file makes the plan again, but not your ticks. Print the plan if you want to keep a copy of it. Signing out here, or signing in with a different account, normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here.{KEEP_ANSWERS && " Answers you load from a file stay in this tab and do not replace the answers saved here. To save them instead, choose “Save these answers instead” on your plan. Check for any message before leaving."}</p>;
}

function MembershipTerms({ identity, email, storeApp }: { identity: string; email: string | null; storeApp: boolean }) {
  const contact = [email && `by email to ${email}`, identity && `by post to ${identity}`].filter(Boolean).join(" or ");
  return (
    <>
      <section>
        <h2>2. What you are buying.</h2>
        <p>One membership for your household. It opens the member library: a first-phone plan made from your answers, with set-up steps for iPhone and Android that link to Apple&apos;s and Google&apos;s own instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a household planner; guides to common risks; and dated updates on what has changed. Updates to your plan are included while you are a member.</p>
      </section>
      <section>
        <h2>3. Who it is for.</h2>
        <p>Accounts and memberships are for parents and carers aged 18 or over. Children can use the guides with an adult. We do not create child accounts.</p>
      </section>
      <section>
        <h2>4. Price and payment.</h2>
        <DirectOnly />
        <p>{!storeApp && <><span data-kw-buy>{planPrices()}</span>{" "}</>}{legal.vatLine} If we ever change the renewal price, we will tell you before your next renewal, in time for you to cancel before you are charged.</p>
      </section>
      <section>
        <h2>5. How long it lasts and renewal.</h2>
        <DirectOnly />
        {SUBSCRIPTION_BILLING_READY && <p><strong>Gift membership.</strong> {GIFT_TERMS}</p>}
        <p>{SUBSCRIPTION_BILLING_READY && <strong>Family and Family Plus. </strong>}{membershipStart} Your membership then renews automatically for another year or month on your chosen plan unless you cancel before the renewal date. The renewal price becomes due on that date. We charge your card on or after that date.</p>
        <p>For example, if you pay yearly on 18 December 2026, your first renewal is on {firstRenewalDate(new Date("2026-12-18T12:00:00Z"))}. If you pay on 8 January 2027, it is on {firstRenewalDate(new Date("2027-01-08T12:00:00Z"))}.</p>
        <p>{yearlyReminders()} On the monthly plan, {monthlyReminders().replace("We", "we")} You can cancel at any time from your account page in one step. Your membership then runs to the end of the period you have paid for and is not renewed.</p>
      </section>
      <section id="cancelling">
        <h2>6. Cancelling and refunds.</h2>
        <DirectOnly />
        {SUBSCRIPTION_BILLING_READY && <p><strong>Gift refunds.</strong> {giftRefunds()}</p>}
        <p>{SUBSCRIPTION_BILLING_READY && <strong>Family and Family Plus. </strong>}You can cancel within 14 days without giving any reason. The 14 days end at the end of the 14th day after the day you pay, UK time, or at the end of the next working day if that day is a weekend or a bank holiday anywhere in the UK: if you pay on 3 December 2026, you can cancel until the end of 17 December; if you pay on 11 December 2026, until the end of 29 December; if you pay on 18 December 2026, until the end of 5 January 2027. At checkout you ask us to start your membership straight away, so it opens when we record delivery of your confirmation email or you confirm that you have saved your copy. If you buy before 1 January 2027, you also acknowledge that once the library and downloads open, the law&apos;s right to cancel does not apply to that digital content. If you buy on or after 1 January 2027, you keep your legal right to cancel within the 14 days for the whole membership. Either way, our own promise applies: if you cancel in time, we refund the whole payment, with nothing taken off for the days you have used it, and your membership ends straight away. To cancel, choose &quot;Refund this payment&quot; next to the payment on your account page, or tell us clearly that you want to cancel{contact && `, ${contact}`}. You can use the model cancellation form below, but you don&apos;t have to. You only need to send your message before the 14 days end. We promise the same for every monthly or yearly renewal payment: cancel by the end of the 14th day after the day it is taken and we refund that renewal in full, and your membership ends. If you bought your membership on or after 1 January 2027, the law also gives you a right to cancel within 14 days after each yearly renewal (to the end of the 14th day after the renewal day) without giving a reason; under that right a refund can be reduced for the days you have used, but our promise gives you the whole renewal payment back. If we are late sending you the cancellation details for a payment, you have longer to cancel it, as the law says. These are on top of your legal rights in section 13.</p>
        <p id="cancellation-form">Model cancellation form. To {[identity, email].filter(Boolean).join(", ") || "______"}: I hereby give notice that I cancel my contract for the supply of the following service: {brand.name} membership. Ordered on: ______. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.</p>
      </section>
      <section>
        <h2>7. Your account.</h2>
        <p>{sharingOn() ? "While sharing is on, approved adults in your household can use the library with their own sign-ins while the membership lasts." : addition("termsHolder")[0] ?? "While household sharing is off or paused, only the adult who holds the membership can use it to sign in to the library. For a gift, that’s the adult who redeems the code. Other adults need their own access."}</p>
        <p>You sign in with a code we email to you, so keep access to that email address. The membership is for your household&apos;s use. Each adult keeps their own sign-in private, and children use the material with an adult. We email you to sign you in, confirm purchases, remind you before renewals as described in section 5 (with the date, the price and how to cancel), explain your 14 days to change your mind when your membership renews, confirm cancellations and refunds, tell you about failed payments and, rarely, tell you about an important change to your account, these terms or our privacy notice. These emails are part of your membership, so they can&apos;t be turned off while it renews. Any other email, such as a check-in reminder, comes only if you ask for it. We send no marketing emails.</p>
        {appleStore() !== null && addition("appleEmails").map(line => <p key={line}>{line}</p>)}
      </section>
      <section>
        <h2>8. Your answers and progress.</h2>
        <DeviceTerms />
      </section>
      <section>
        <h2>9. What {brand.name} is not.</h2>
        <NotAdvice />
      </section>
      <section>
        <h2>10. If something is happening now.</h2>
        <p>Do not wait for us. If a child is in immediate danger call 999. For other urgent worries use the free page at /emergency, which points to the NSPCC, CEOP and Childline. We cannot advise on a live situation.</p>
      </section>
      <section>
        <h2>11. Fair use.</h2>
        <p>Your membership is for your household. You may use, print and download the content for your household&apos;s own use, including giving your printed plan or family agreement to the people who look after your child. Please do not resell or republish the content, share your sign-in with anyone, try to break or overload the site, or use it to harm anyone. If something you do breaks this, we will tell you what is wrong and give you 14 days to put it right. Only if it carries on, or if it is serious (such as reselling the content or attacking the site), may we close your membership. If we do, we will refund the unused part.</p>
      </section>
      <section>
        <h2>12. Changes.</h2>
        <p>We may improve or correct the content. If we ever stop the service during the period you have paid for we will refund the unused part. If we change these terms, the terms you agreed to when you paid still apply until that membership ends.</p>
      </section>
      <section id="consumer-rights">
        <h2>13. Our responsibility to you.</h2>
        <p>We are responsible for our own content, including our instructions. If the service is not as described, or our content is wrong or does not work properly, tell us and we will put it right. If we cannot, or it would take too long or cause you real inconvenience, you can have some or all of your money back, as UK consumer law provides. We are not responsible for changes a phone, app or game maker makes after the date we last checked a step, or for losses we could not have foreseen. {NO_LIMIT}</p>
      </section>
      <section>
        <h2>14. Complaints.</h2>
        <Complaints email={email} />
      </section>
      <section>
        <h2>15. Your legal rights.</h2>
        <LegalRights />
      </section>
      <aside aria-label="Billing dates">
        <h3>Billing dates at a glance</h3>
        <DirectOnly />
        <dl>
          <dt>Family monthly</dt>
          <dd>{MONTHLY_BILLING}</dd>
          {isOfferedPlan("plus-year") && <><dt>Family Plus</dt>
          <dd>Family Plus is available yearly only.</dd></>}
        </dl>
      </aside>
    </>
  );
}
