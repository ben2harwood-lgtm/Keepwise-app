import { searchMetadata } from "@/lib/search";
import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { PRIVACY_VERIFICATION } from "../../lib/privacy-verification";
import { legal, legalReady, noticeDetails, privacyChecked, privacyNoticeReady, retentionRunning, sharingOn, syncLive } from "../../lib/legal";

export const metadata: Metadata = { ...searchMetadata("/privacy"), title: "Privacy notice, in plain English" };
// Built on each request, to match the release, contact settings and household sharing.
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const { accounts, membership, course, email, identity, seller } = await noticeDetails();
  const checked = privacyChecked();
  return (
    <>
      <SiteHeader descriptor="Privacy" />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!privacyNoticeReady() && <p role="status">
              {accounts ? "Draft. These terms are not yet in force." : "Draft privacy notice."}
              {accounts && !legalReady() && " Contact details are still to be confirmed."}
              {!checked && " Retention periods and international transfer safeguards are provisional until we have checked them with each provider."}
            </p>}
            <h1 className="page-title">Privacy notice, in plain English</h1>
            {(identity || email || legal.icoNumber !== "to be confirmed") && <section>
              <h2>Who is responsible.</h2>
              {seller
                ? <p>The data controller is {seller}</p>
                : <p>{identity && `${identity}.`}{email && ` For anything about your information, email ${email}.`}</p>}
              {legal.icoNumber !== "to be confirmed" && <p>ICO registration in the company&apos;s name: {legal.icoNumber}.</p>}
            </section>}
            {accounts
              ? <AccountPrivacy checked={checked} membership={membership} course={course} email={email} />
              : <FreePrivacy checked={checked} email={email} />}
            {email && <section>
              <h2>If you contact us</h2>
              <p>We use your email address and message to answer your question. Our legal basis is our legitimate interest in helping people who contact us. The people answering your question and our email provider handle the correspondence. We keep it until your question and any follow-up or complaint are resolved, then delete it. Please leave out children’s personal details.</p>
            </section>}
            <section>
              <h2>Your right to object</h2>
              <p>You can object to any use of your information based on our legitimate interests. Tell us how it affects you so we can consider your circumstances.{email && ` Email ${email}.`}</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold or restrict how we use it. You can ask for a portable copy of information you gave us when we process it automatically on the basis of consent or a contract.{membership && " Your account page lets you download your email address and purchase details."}{syncLive() && " We cannot read or export a shared household plan, so download it from your browser. Deleting your account removes your browsers from our server's list and signs you out, but it does not wipe your devices: the plan and keys stay on each browser until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there. The shared plan stays for any other approved adults."} You can complain to the Information Commissioner&apos;s Office (ico.org.uk) if you are unhappy with how we handle it.{email && ` Email ${email}.`}</p>
            </section>
            <section id="children">
              <h2>For children: {course ? "the family course and the guides" : "reading the guides"}.</h2>
              <p>{accounts && (membership ? "Accounts and memberships are for adults. " : "Accounts are for adults. ")}{course ? "You can use the family course and the guides without an account." : "You can read the guides without telling us who you are."} This part is written for you.</p>
              <ul>
                {course && <>
                  <li>We don&apos;t ask for your name, school, photos or messages to play a session.</li>
                  <li>When you play a session, your answers stay on the screen. They are gone when you close the page. We don&apos;t save them or send them anywhere.</li>
                  <li>If you press &quot;Mark session finished on this device&quot;, this device remembers which sessions are done and on what day. Nothing else. &quot;Forget progress on this device&quot; wipes it.</li>
                  <li>You can leave the certificate blank. If you type names, they stay on this page. We don&apos;t keep them or send them anywhere. Anyone with access to the PDF or printer may see them.</li>
                  <li>Read aloud only uses a voice that is built into your device. If your device doesn&apos;t have one, the button is hidden.</li>
                </>}
                <li>{checked ? <>Like every website, the company that runs our site, {legal.hostingProvider}, sees your device&apos;s internet address when a page opens. It uses this to send you the page and to stop attacks. We have not switched on request logs in our site&apos;s settings.</> : "Your device sends its internet address so the page can reach you."}</li>
                <li>You have the same rights over your information as adults do.{email && ` To ask us anything about it, you or an adult you trust can email ${email}.`}</li>
                <li>If something here worries you, stop and tell an adult you trust. You can also talk to Childline for free on 0800 1111.</li>
              </ul>
            </section>
            <section>
              <h2>Changes to this notice.</h2>
              <p>If we change what we hold or why, we will update this page before the change happens.{accounts && " If we want to use your information for anything new, we will also email everyone with an account before we start."}</p>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function HostingDetails({ checked, email }: { checked: boolean; email: string | null }) {
  if (!checked) return <p>We have not yet confirmed who handles request details, how long they are kept or whether they are handled outside the UK.</p>;
  const days = PRIVACY_VERIFICATION.cloudflareRetentionDays;
  return <p>{legal.hostingProvider} runs the site. Request logs and log exports are off. The provider keeps request details for up to {days} {days === 1 ? "day" : "days"}. Processing outside the UK and safeguards: {PRIVACY_VERIFICATION.transfers.cloudflare}.{email && ` Email ${email} for details or a copy of the safeguards.`}</p>;
}

function FirstPhonePrivacy() {
  return <p>Your browser makes your first-phone plan from your answers. We do not receive your answers or plan. New answers, including those loaded from a file, disappear when you reload or close this tab unless you tick “Keep my answers on this device”. This is optional and off by default. Anyone using this browser can see saved answers. They stay until you replace them, untick the box, choose “Clear my answers from this device” on the plan or clear this site’s data. Downloads are separate.</p>;
}

function FreePrivacy({ checked, email }: { checked: boolean; email: string | null }) {
  return (
    <>
      <section>
        <h2>When you visit</h2>
        <p>You browse for free without signing in. We do not create an account or take payment details.</p>
        <p>We use your internet address, the page you request and the time of the request to deliver pages and help prevent misuse. Our legal basis is our legitimate interest in running the site and keeping it secure.</p>
        <HostingDetails checked={checked} email={email} />
      </section>
      <section>
        <h2>What stays on your device</h2>
        <FirstPhonePrivacy />
        <p>Names and numbers you type on the callback card stay on the page. We do not save or receive them. Keep any downloads and printouts private. Clearing the browser does not remove those copies.</p>
        <p>Your browser makes guide reminders as calendar files. We do not receive them. If you add one to a shared calendar, other people may see it.</p>
        <p>We do not use advertising or tracking cookies.</p>
      </section>
    </>
  );
}

function AccountPrivacy({ checked, membership, course, email }: { checked: boolean; membership: boolean; course: boolean; email: string | null }) {
  return (
    <>
      <section>
        <h2>What we hold about you (the adult).</h2>
        <ul>
          <li>Your email address, so you can sign in.</li>
          <li>When your account was made and when you last signed in.</li>
          {membership && <li>Your purchase and membership: each payment&apos;s amount and date, the payment provider&apos;s reference, whether it was refunded, your renewal date and whether renewal is switched off, and when you asked at checkout for your membership to start straight away.</li>}
          <li>That you ticked &quot;I am an adult signing in to my own account&quot;.</li>
          <li>{checked ? <>Ordinary technical details {legal.hostingProvider} handles when any page is opened, such as the time of a request and the internet address it came from. It uses them to deliver the page and to stop attacks. We have not switched on request logs or log exports in our site&apos;s configuration.</> : "When you open a page, we receive your internet address and the page address at the time of the request."}</li>
        </ul>
      </section>
      {membership && checked && <section>
        <h2>What we get from Stripe.</h2>
        <p>When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates.</p>
      </section>}
      <section>
        <h2>What stays on your device.</h2>
        <FirstPhonePrivacy />
        <p>Your progress in the library{course && ", including which family course sessions you chose to mark finished,"} and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them{syncLive() ? ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically, so check before you change something like a recovery contact (see below)" : ""}. Clearing this site&apos;s data in your browser removes what is kept there.</p>
      </section>
      {syncLive() && <section id="household-sharing">
        <h2>If you share your household plan.</h2>
        {!sharingOn() && <p><strong>Sharing is paused.</strong> Nothing new is shared and no library access comes from a household. If sharing resumes, a browser still in a household sends the changes made on it while paused, so leave first if you don&apos;t want that. We keep what is listed below until you leave (from your account page), delete your account, or we delete it.</p>}
        <p>Sharing is optional. When you turn it on, your household plan is locked on your device before it is sent, together with the keys needed to share it. We cannot read the plan, and it is padded to a fixed size so its length gives nothing away. We can see which accounts share a household, how many browsers each adult has and when each was added, when the plan was made and last changed, and how often sharing requests are made.</p>
        <p>We store:</p>
        <ul>
          <li>the locked plan, when it was made and last changed, numbers that say which version and which key it uses, how many browsers hold the current key, and a check that links each new household key to the one before it (a locked fingerprint, not the key);</li>
          <li>for each browser in the household, including the first: its public key, the household key locked so that only that browser can open it, whether it is waiting or approved, when it was added, and which account it belongs to;</li>
          <li>if you make one, a recovery copy of the household key, locked with your printed recovery code, and a check value for that code. Neither lets us unlock the key or work out your code. Both are deleted when the household key changes or the household is deleted;</li>
          <li>invitations: a scrambled form of the code, which household it is for, which account made it, when it expires (24 hours after it is made) and when it was used. An invitation is deleted when it is cancelled, when a new invitation is made after it has expired or been used, when the household key changes, or when the household is deleted. If the account that made it is deleted, the invitation no longer records who made it;</li>
          <li>a count of your recent sharing requests and when the current ten-minute count started, to stop misuse. It is overwritten as you use sharing and deleted with your account.</li>
        </ul>
        <p><strong>What other adults see.</strong> Every approved adult in a household can see and change the whole shared plan, including who can recover each person&apos;s accounts, who people check with, and dated marks and check-ins. Every approved adult can invite, approve and remove others; there is no administrator. Each approved adult sees every other adult&apos;s email address partly hidden (its first letter and the part after the @), which browsers belong to each adult, and each browser&apos;s join date and short code. When you ask to join, the approved adults see your partly hidden email, request date and short code straight away, before anyone approves you. You see none of theirs until you are approved.</p>
        <p><strong>Leaving.</strong> Leaving the household (from the sharing screen or your account page), removing a browser, removing an adult or deleting your account removes those browsers from our server&apos;s list. We send no email when someone leaves or is removed, but the other adults will see the change the next time they look. While any other approved adult remains, the locked shared plan, including any entries about you, stays on our server and on their devices. When you stop sharing on a browser, it tries to delete its keys and asks our server to remove it, and the screen tells you whether each step worked. It removes its copy of the plan only if you tick “Also remove the household plan from this browser”; otherwise the plan as it was stays readable there. Another open tab of this site can stop the browser deleting them: close other tabs and try again if it says so. If our server could not be reached, the browser stays listed there until you retry from that screen (keep it open), remove the browser from another approved browser, or use “Leave shared households” on your account page. A household with no approved browsers left is deleted, along with any browsers still waiting to join.</p>
        <p><strong>On your device.</strong> Your browser keeps its own key, the household key, reference numbers for the household and the browser, version numbers, the last copy it shared and which person on the household map you are, in this site&apos;s storage. Stopping sharing on this browser removes the keys when it reports success, and removes the plan only if you tick “Also remove the household plan from this browser” and it reports the plan as removed. Clearing this site&apos;s data removes everything. Leaving from another device or deleting your account does not: on a shared computer, clear this site&apos;s data there too.</p>
        <p><strong>Why we hold it.</strong> To share the plan between the adults who asked for it, and to check household membership so that approved adults in a member&apos;s household can use the member library while that membership lasts. They see that their access comes from a membership in the household and when it runs until, but not whose it is. For the adult whose membership it is, this is part of our contract. For the other adults, it is our legitimate interest in giving them the sharing and access they asked for, which they can end at any time by leaving. The request count is our legitimate interest in keeping sharing reliable and stopping misuse.</p>
      </section>}
      <section>
        <h2>About children.</h2>
        <p>The first-phone questions do not ask for a child&apos;s name, date of birth, school, photos, messages or account names.{course && " The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them."}</p>
      </section>
      <section>
        <h2>Emails we send.</h2>
        {membership ? <>
          <p>We email sign-in codes, membership confirmations, renewal reminders and important changes to your account, our terms or this notice. We send no marketing emails.</p>
          <p>We record whether and when you opt in to check-in reminders or the weekly scam radar. We rely on your consent for these optional emails. You can withdraw it in email settings or unsubscribe at any time.</p>
          <p>Our email provider tells us the message reference and when an email was sent, delivered or bounced. We use these records to retry failed notices and work out your legal cancellation deadline and the last day of our refund promise. We keep your email choices and delivery records until your account is deleted.</p>
        </> : <p>We email you a code to sign in.</p>}
      </section>
      <section>
        <h2>Cookies.</h2>
        <p>One cookie keeps you signed in, for up to an hour. Two more last ten minutes while you sign in; one of them holds the email address you typed, so the code from the email works. These are needed for signing in, so we do not ask before setting them. If account deletion is unfinished, a receipt cookie lets you resume it for up to one hour. No advertising or tracking cookies.</p>
      </section>
      <section>
        <h2>Why we hold it and the legal basis.</h2>
        <p>We use your details to run your account and keep the site secure (legitimate interests).{membership && " We provide your membership under our contract and keep payment and delivery records to meet our tax and consumer law obligations."}{syncLive() && " For an adult who joins a member's household without paying, the reasons are set out under household sharing above."} We send no marketing emails.</p>
      </section>
      <section>
        <h2>Who else handles it for us.</h2>
        <HostingDetails checked={checked} email={email} />
        {checked ? <p>{membership && "Stripe (payments). "}{legal.dataProvider} (holds your account{syncLive() && ", the locked household plan and the sharing details above"} and sends the sign-in email, through {legal.emailSender}). Processing outside the UK and safeguards for accounts: {PRIVACY_VERIFICATION.transfers.databaseAndSignIn}. Email: {PRIVACY_VERIFICATION.transfers.emailSender}.{membership && ` Payments: ${PRIVACY_VERIFICATION.transfers.stripe}.`}{email && ` Email ${email} for details or a copy.`}</p> :
          <p>Provisional until checked: We are checking which companies handle your information{syncLive() && ", including the locked household plan and the sharing details above"}, where they process it and what safeguards apply.</p>}
      </section>
      <section>
        <h2>How long we keep it.</h2>
        <p>{!checked && "Provisional until checked: "}Your account: until you ask us to delete it, which you can do at any time. We plan to also delete accounts automatically, but never while a membership, your own or your household&apos;s, covers you: 24 months after your membership ends or after your last sign-in, whichever is later, or, for an account with no membership of its own, 24 months after it was made or last signed in to, whichever is later. If a household membership covered you and that cover ends (for example you leave, are removed, or it is refunded or ends), we keep the date it ended and wait at least 24 months from then too. {retentionRunning() ? "This runs automatically once a month." : "That is not running yet, and we will update this notice when it is."}{syncLive() && " What we keep when you share your household plan, and when it is deleted, is set out above."}{membership && (checked ? " Payment records: our policy is to keep them for six years, as tax rules require, even if you delete your account." : " We are checking how long payment records are kept.")}</p>
      </section>
    </>
  );
}
