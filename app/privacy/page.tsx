import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { legal, legalReady, privacyChecked, privacyNoticeReady, retentionRunning, sharingOn, syncLive } from "../../lib/legal";

export const metadata: Metadata = { title: "Privacy notice, in plain English" };
// Built on each request, so what it says about household sharing always matches what the running site serves.
export const dynamic = "force-dynamic";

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
                <li>Your purchase and membership: each payment's amount and date, the payment provider's reference, whether it was refunded, your renewal date and whether renewal is switched off, and when you asked at checkout for your membership to start straight away.</li>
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
              <p>Your answers to the questions (age band, phones and apps), your first-phone plan, your progress in the library, which family course sessions you chose to mark finished, and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them{syncLive() ? ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically, so check before you change something like a recovery contact (see below)" : ""}. Clearing this site's data in your browser removes what is kept there.</p>
            </section>
            {syncLive() && <section id="household-sharing">
              <h2>If you share your household plan.</h2>
              {!sharingOn() && <p><strong>Sharing is paused.</strong> Nothing new is shared and no library access comes from a household. If sharing resumes, a browser still in a household sends the changes made on it while paused, so leave first if you don't want that. We keep what is listed below until you leave (from your account page), delete your account, or we delete it.</p>}
              <p>Sharing is optional. When you turn it on, your household plan is locked on your device before it is sent, together with the keys needed to share it. We cannot read the plan, and it is padded to a fixed size so its length gives nothing away. We can see which accounts share a household, how many browsers each adult has and when each was added, when the plan was made and last changed, and how often sharing requests are made.</p>
              <p>We store:</p>
              <ul>
                <li>the locked plan, when it was made and last changed, numbers that say which version and which key it uses, how many browsers hold the current key, and a check that links each new household key to the one before it (a locked fingerprint, not the key);</li>
                <li>for each browser in the household, including the first: its public key, the household key locked so that only that browser can open it, whether it is waiting or approved, when it was added, and which account it belongs to;</li>
                <li>if you make one, a recovery copy of the household key, locked with your printed recovery code, and a check value for that code. Neither lets us unlock the key or work out your code. Both are deleted when the household key changes or the household is deleted;</li>
                <li>invitations: a scrambled form of the code, which household it is for, which account made it, when it expires (24 hours after it is made) and when it was used. An invitation is deleted when it is cancelled, when a new invitation is made after it has expired or been used, when the household key changes, or when the household is deleted. If the account that made it is deleted, the invitation no longer records who made it;</li>
                <li>a count of your recent sharing requests and when the current ten-minute count started, to stop misuse. It is overwritten as you use sharing and deleted with your account.</li>
              </ul>
              <p><strong>What other adults see.</strong> Every approved adult in a household can see and change the whole shared plan, including who can recover each person's accounts, who people check with, and dated marks and check-ins. Every approved adult can invite, approve and remove others; there is no administrator. Each approved adult sees every other adult's email address partly hidden (its first letter and the part after the @), which browsers belong to each adult, and each browser's join date and short code. When you ask to join, the approved adults see your partly hidden email, request date and short code straight away, before anyone approves you. You see none of theirs until you are approved.</p>
              <p><strong>Leaving.</strong> Leaving the household (from the sharing screen or your account page), removing a browser, removing an adult or deleting your account removes those browsers from our server's list. We send no email when someone leaves or is removed, but the other adults will see the change the next time they look. While any other approved adult remains, the locked shared plan, including any entries about you, stays on our server and on their devices. When you stop sharing on a browser, it tries to delete its keys and asks our server to remove it, and the screen tells you whether each step worked. It removes its copy of the plan only if you tick “Also remove the household plan from this browser”; otherwise the plan as it was stays readable there. Another open tab of this site can stop the browser deleting them: close other tabs and try again if it says so. If our server could not be reached, the browser stays listed there until you retry from that screen (keep it open), remove the browser from another approved browser, or use “Leave shared households” on your account page. A household with no approved browsers left is deleted, along with any browsers still waiting to join.</p>
              <p><strong>On your device.</strong> Your browser keeps its own key, the household key, reference numbers for the household and the browser, version numbers, the last copy it shared and which person on the household map you are, in this site's storage. Stopping sharing on this browser removes the keys when it reports success, and removes the plan only if you tick “Also remove the household plan from this browser” and it reports the plan as removed. Clearing this site's data removes everything. Leaving from another device or deleting your account does not: on a shared computer, clear this site's data there too.</p>
              <p><strong>Why we hold it.</strong> To share the plan between the adults who asked for it, and to check household membership so that approved adults in a member's household can use the member library while that membership lasts. They see that their access comes from a membership in the household and when it runs until, but not whose it is. For the adult whose membership it is, this is part of our contract. For the other adults, it is our legitimate interest in giving them the sharing and access they asked for, which they can end at any time by leaving. The request count is our legitimate interest in keeping sharing reliable and stopping misuse.</p>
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
              <p>To give you the membership you paid for (contract). To keep payment records the tax rules require (legal obligation). To keep the site secure (legitimate interests).{syncLive() && " For an adult who joins a member's household without paying, the reasons are set out under household sharing above."} We send no marketing emails.</p>
            </section>
            <section>
              <h2>Who else handles it for us.</h2>
              <p>Stripe (payments). {legal.hostingProvider} (runs the site). {legal.dataProvider} (holds your account{syncLive() && ", the locked household plan and the sharing details above"} and sends the sign-in email, through {legal.emailSender}). Some of these companies process data outside the UK, including in the United States. {!privacyChecked() && "Provisional until checked: "}Where they do, we rely on UK adequacy regulations (for example the UK Extension to the EU-US Data Privacy Framework, for companies signed up to it) or on the UK International Data Transfer Addendum to the standard contractual clauses. Email {legal.supportEmail} for details or a copy.</p>
            </section>
            <section>
              <h2>How long we keep it.</h2>
              <p>{!privacyChecked() && "Provisional until checked: "}Your account: until you ask us to delete it, which you can do at any time. We plan to also delete accounts automatically, but never while a membership, your own or your household's, covers you: 24 months after your membership ends or after your last sign-in, whichever is later, or, for an account with no membership of its own, 24 months after it was made or last signed in to, whichever is later. If a household membership covered you and that cover ends (for example you leave, are removed, or it is refunded or ends), we keep the date it ended and wait at least 24 months from then too. {retentionRunning() ? "This runs automatically once a month." : "That is not running yet, and we will update this notice when it is."}{syncLive() && " What we keep when you share your household plan, and when it is deleted, is set out above."} Payment records: our policy is to keep them for six years, as tax rules require, even if you delete your account. Technical details of a request: {legal.hostingProvider} keeps them for as long as it needs them to deliver pages and stop attacks. If we ever switch on request logs, we will update this notice first and keep them for no more than 7 days.</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold, to restrict or object to how we use it, and to get a copy to take elsewhere. Your account page lets you download your email address and purchase details.{syncLive() && " We cannot read or export a shared household plan, so download it from your browser. Deleting your account removes your browsers from our server's list and signs you out, but it does not wipe your devices: the plan and keys stay on each browser until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there. The shared plan stays for any other approved adults."} You can complain to the Information Commissioner's Office (ico.org.uk) if you are unhappy with how we handle it. Email {legal.supportEmail}.</p>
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
