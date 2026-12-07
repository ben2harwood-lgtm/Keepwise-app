import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { legal, legalReady } from "../../lib/legal";

export const metadata: Metadata = { title: "Privacy notice, in plain English" };

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader descriptor="Privacy" />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!legalReady() && <p role="status">Draft. These terms are not yet in force.</p>}
            <h1 className="page-title">Privacy notice, in plain English</h1>
            <section>
              <h2>Who is responsible.</h2>
              <p>{legal.name}, {legal.address}, {legal.supportEmail}. ICO registration: {legal.icoNumber}.</p>
            </section>
            <section>
              <h2>What we hold about you (the adult).</h2>
              <ul>
                <li>Your email address, so you can sign in.</li>
                <li>When your account was made and when you last signed in.</li>
                <li>Your purchase: the amount, the date, the payment provider's reference and whether it was refunded.</li>
                <li>That you ticked "I am an adult signing in to my own account".</li>
                <li>Ordinary technical records {legal.hostingProvider} keeps for security when a page is opened, such as the time of a request and the internet address it came from. We do not keep our own copy.</li>
              </ul>
            </section>
            <section>
              <h2>What stays on your device.</h2>
              <p>Your answers to the questions (age band, phones and apps), your plan, your progress in the library, which family course sessions you chose to mark finished, and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them. Clearing this site's data in your browser removes them.</p>
            </section>
            <section>
              <h2>What we never ask for or hold.</h2>
              <p>A child's name, date of birth, school, photos, messages or account names.</p>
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
              <p>Stripe (payments). {legal.hostingProvider} (runs the site). {legal.dataProvider} (holds your account and sends the sign-in email, through {legal.emailSender}). Some of these companies process data outside the UK under the standard safeguards.</p>
            </section>
            <section>
              <h2>How long we keep it.</h2>
              <p>Your account: until you ask us to delete it, or 24 months after your membership ends. Payment records: six years, as tax rules require, even if you delete your account. Security records: {legal.hostingProvider} keeps them only as long as it needs them to run and protect the site, under its contract with us.</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold, and to object to how we use it. Your account page lets you download your email address and purchase details. You can complain to the Information Commissioner's Office (ico.org.uk) if you are unhappy with how we handle it. Email {legal.supportEmail}.</p>
            </section>
            <section id="children">
              <h2>For children: the family course and the guides.</h2>
              <p>Accounts and memberships are for adults. You can use the family course and the guides without an account. This part is written for you.</p>
              <ul>
                <li>We don't ask who you are, and we never collect your name, age, school, where you live, photos or messages.</li>
                <li>When you play a session, your answers stay on the screen. They are gone when you close the page. We don't save them or send them anywhere.</li>
                <li>If you press "Mark session finished on this device", this device remembers which sessions are done and on what day. Nothing else. "Forget progress on this device" wipes it.</li>
                <li>The certificate has an optional box for names, if your family wants them printed on it. They stay on your screen and are only used to print it. We don't keep them or send them anywhere. A printed or saved copy stays with your family.</li>
                <li>Read aloud only uses a voice that is built into your device. If your device doesn't have one, the button is hidden.</li>
                <li>Like every website, the company that runs our site, {legal.hostingProvider}, sees your device's internet address when a page opens. It uses this to keep the site running and to stop attacks. It doesn't tell us who you are.</li>
                <li>You have the same rights over your information as adults do. To ask us anything about it, you or an adult you trust can email {legal.supportEmail}.</li>
                <li>If something in a session worries you, stop and tell an adult you trust. You can also talk to Childline for free on 0800 1111.</li>
              </ul>
            </section>
            <section>
              <h2>Changes to this notice.</h2>
              <p>If we change what we hold or why, we will update this page before the change happens. If we want to use your information for anything new, we will email you before we start.</p>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
