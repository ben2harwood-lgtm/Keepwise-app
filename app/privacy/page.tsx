import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { legal, legalReady, privacyChecked, privacyNoticeReady, syncLive } from "../../lib/legal";

export const metadata: Metadata = { title: "Privacy notice, in plain English" };

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader descriptor="Privacy" />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!privacyNoticeReady() && <p role="status">Draft. These terms are not yet in force.{!privacyChecked() && " The retention periods and international transfer safeguards below are provisional until we have checked them with each provider."}</p>}
            <h1 className="page-title">Privacy notice, in plain English</h1>
            <section>
              <h2>Who is responsible.</h2>
              <p>{legal.name}, {legal.address}. ICO registration: {legal.icoNumber}. For anything about your information, email {legal.supportEmail}.</p>
            </section>
            <section>
              <h2>What we hold about you (the adult).</h2>
              <ul>
                <li>Your email address, so you can sign in.</li>
                <li>When your account was made and when you last signed in.</li>
                <li>Your purchase and membership: each payment's amount and date, the payment provider's reference, whether it was refunded, your renewal date and whether renewal is switched off.</li>
                <li>That you ticked "I am an adult signing in to my own account".</li>
                <li>Ordinary technical details {legal.hostingProvider} handles when any page is opened, such as the time of a request and the internet address it came from. It uses them to deliver the page and to stop attacks. We have not switched on request logs or log exports in our site's configuration.</li>
              </ul>
            </section>
            <section>
              <h2>What we get from Stripe.</h2>
              <p>When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates. Stripe holds your card details; we never see them.</p>
            </section>
            <section>
              <h2>What stays on your device.</h2>
              <p>Your answers to the questions (age band, phones and apps), your plan, your progress in the library, which family course sessions you chose to mark finished, and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them. Clearing this site's data in your browser removes them.</p>
            </section>
            {syncLive() && <section id="household-sharing">
              <h2>If you share your household plan.</h2>
              <p>Sharing is optional. If you share your plan with other adults in your household, only the plan, locked on your device, and the keys needed to share it are sent. Because it is locked before it is sent, we cannot read it, and it is padded to a fixed size so its length gives nothing away. We store:</p>
              <ul>
                <li>the locked household plan, numbers that say which version and which key it uses, and a check that links each new household key to the one before it (a locked fingerprint, not the key);</li>
                <li>for each browser that joins: its public key, the household key locked so that only that browser can open it, whether it is waiting or approved, the date it was added, and which account it belongs to;</li>
                <li>if you make one, a recovery copy of the household key, locked with your printed recovery code, and a check value for that code. We cannot open either;</li>
                <li>invitations, kept only as a scrambled code that stops working after 24 hours;</li>
                <li>a count of your recent sharing requests, to stop misuse.</li>
              </ul>
              <p>The other adults in your household see your email address partly hidden (its first letter and the part after the @), and each browser's join date and short code. They see these from the moment you ask to join, before anyone approves you. Your browser keeps its own key, the last copy it shared and which person on the household map you are, in this site's storage on your device. We hold this to give you the sharing you asked for (contract). Leaving the household, removing a browser, removing an adult or deleting your account removes those browsers at once. A household with no approved browsers left is deleted, along with any browsers still waiting to join. Other adults keep the copy already on their own devices.</p>
            </section>}
            <section>
              <h2>What we never collect about a child.</h2>
              <p>A child's name, date of birth, school, photos, messages or account names. The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them.</p>
            </section>
            <section>
              <h2>Emails we send.</h2>
              <p>Sign-in codes and, rarely, a message about an important change to your account, our terms or this notice. Your payment receipt is emailed by Stripe. We send no marketing emails.</p>
            </section>
            <section>
              <h2>Cookies.</h2>
              <p>One cookie keeps you signed in, for up to an hour. Two more last ten minutes while you sign in; one of them holds the email address you typed, so the code from the email works. These are needed for signing in, so we do not ask before setting them. No advertising or tracking cookies.</p>
            </section>
            <section>
              <h2>Why we hold it and the legal basis.</h2>
              <p>To give you the membership you paid for (contract). To keep payment records the tax rules require (legal obligation). To keep the site secure (legitimate interests). We send no marketing emails.</p>
            </section>
            <section>
              <h2>Who else handles it for us.</h2>
              <p>Stripe (payments). {legal.hostingProvider} (runs the site). {legal.dataProvider} (holds your account and sends the sign-in email, through {legal.emailSender}). Some of these companies process data outside the UK, including in the United States. {!privacyChecked() && "Provisional until checked: "}Where they do, we rely on UK adequacy regulations (for example the UK Extension to the EU-US Data Privacy Framework, for companies signed up to it) or on the UK International Data Transfer Addendum to the standard contractual clauses. Email {legal.supportEmail} for details or a copy.</p>
            </section>
            <section>
              <h2>How long we keep it.</h2>
              <p>{!privacyChecked() && "Provisional until checked: "}Your account: until you ask us to delete it, which you can do at any time. We plan to also delete accounts automatically 24 months after a membership ends; that is not running yet, and we will update this notice when it is. Payment records: our policy is to keep them for six years, as tax rules require, even if you delete your account. Technical details of a request: {legal.hostingProvider} keeps them for as long as it needs them to deliver pages and stop attacks. If we ever switch on request logs, we will update this notice first and keep them for no more than 7 days.</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold, to restrict or object to how we use it, and to get a copy to take elsewhere. Your account page lets you download your email address and purchase details. You can complain to the Information Commissioner's Office (ico.org.uk) if you are unhappy with how we handle it. Email {legal.supportEmail}.</p>
            </section>
            <section id="children">
              <h2>For children: the family course and the guides.</h2>
              <p>Accounts and memberships are for adults. You can use the family course and the guides without an account. This part is written for you.</p>
              <ul>
                <li>We don't ask who you are, and we never collect your name, age, school, where you live, photos or messages.</li>
                <li>When you play a session, your answers stay on the screen. They are gone when you close the page. We don't save them or send them anywhere.</li>
                <li>If you press "Mark session finished on this device", this device remembers which sessions are done and on what day. Nothing else. "Forget progress on this device" wipes it.</li>
                <li>You can leave the certificate blank. If you type names, they stay on this page. We don't keep them or send them anywhere. Anyone with access to the PDF or printer may see them.</li>
                <li>Read aloud only uses a voice that is built into your device. If your device doesn't have one, the button is hidden.</li>
                <li>Like every website, the company that runs our site, {legal.hostingProvider}, sees your device's internet address when a page opens. It uses this to send you the page and to stop attacks. We have not switched on request logs in our site's settings.</li>
                <li>You have the same rights over your information as adults do. To ask us anything about it, you or an adult you trust can email {legal.supportEmail}.</li>
                <li>If something in a session worries you, stop and tell an adult you trust. You can also talk to Childline for free on 0800 1111.</li>
              </ul>
            </section>
            <section>
              <h2>Changes to this notice.</h2>
              <p>If we change what we hold or why, we will update this page before the change happens. If we want to use your information for anything new, we will also email everyone with an account before we start.</p>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
