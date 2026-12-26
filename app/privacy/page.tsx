import { OFFLINE_NOTICE } from "../../lib/household/offline-copy";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { manifest as somethingHappened } from "../../features/something-happened/manifest";
import { appOfflineEnabled } from "../../lib/pwa/app-offline";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import { searchMetadata } from "@/lib/search";
import React from "react";
import type { Metadata } from "next";
import { icoRegistration, PrivacySummary } from "../../components/TrustNotes";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { foundingDisclosed } from "../../lib/billing/founding";
import { PRIVACY_VERIFICATION, VERIFIED_HOST } from "../../lib/privacy-verification";
import { PAYMENT_RETENTION } from "../../lib/payment-retention";
import { approved as groupApproved } from "../../lib/household/copy";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { manifest as somethingHappened } from "../../features/something-happened/manifest";
import { legal, legalReady, noticeDetails, privacyChecked, privacyNoticeReady, retentionRunning, sharingOn, syncLive } from "../../lib/legal";

// Publish each new notice line only after its own wording has been approved.
const approved = (id: string) => claims.some(c => c.id === id && c.status === "approved");
// The member tools' and newer child details' lines (CLM-7820..7824) show together with the tools themselves: the
// "notice" group (lib/household/approval.mjs) opens only with the first wave 3 group, and each of those only with it,
// so neither can appear first.
const toolsNotice = () => groupApproved("notice");
// Safari's seven-day rule and the cookie that remembers a saved plan (lib/household/plan-kept-cookie.ts).
const storageNotice = () => groupApproved("storage");
// What approved adults see about each child (CLM-7823): its own group, opened with the sharing screens' lines.
const sharingDetails = () => groupApproved("sharing-details");
// The records an adult chooses to keep in "Something's happened": described whenever that tool is open.
const incidentNotice = () => capabilityVisible(somethingHappened, false);

export const metadata: Metadata = { ...searchMetadata("/privacy"), title: "Privacy notice, in plain English" };
// Built on each request, to match the release, contact settings and household sharing.
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const { accounts, membership, course, email, identity, seller } = await noticeDetails();
  // Only the checks this notice needs: the free site names no database, email sender or payment company.
  const scope = membership ? "payments" : accounts ? "accounts" : "site";
  const checked = privacyChecked(scope);
  const registration = icoRegistration(legal.icoNumber);
  return (
    <>
      <SiteHeader descriptor="Privacy" />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!privacyNoticeReady(scope) && <p role="status">
              {accounts ? "Draft. This notice is not yet in force." : "Draft privacy notice."}
              {accounts && !legalReady() && " Contact details are still to be confirmed."}
              {!checked && " Retention periods and international transfer safeguards are provisional until we have checked them with each provider."}
            </p>}
            <h1 className="page-title">Privacy notice, in plain English</h1>
            <PrivacySummary accounts={accounts} membership={membership} />
            {(identity || email || registration || legal.icoNumber !== "to be confirmed") && <section>
              <h2>Who is responsible.</h2>
              {seller
                ? <p>The data controller is {seller}</p>
                : (identity || email) && <p>{identity && `${identity}.`}{email && ` For anything about your information, email ${email}.`}</p>}
              {registration ?? (legal.icoNumber !== "to be confirmed" && <p>ICO registration in the company&apos;s name: {legal.icoNumber}.</p>)}
            </section>}
            {accounts
              ? <AccountPrivacy checked={checked} membership={membership} course={course} email={email} />
              : <FreePrivacy checked={checked} />}
            {email && <section>
              <h2>If you contact us</h2>
              <p>We use your email address and message to answer your question and deal with any follow-up or complaint. Please leave out children’s personal details.</p>
              <p>Our legal basis is our legitimate interest in answering you and putting things right. {checked
                ? <>Zoho runs our inbox for us. {PRIVACY_VERIFICATION.transfers.supportInbox} We delete your messages 24 months after the last one, or sooner if you ask. We keep them for longer only while we need them for a complaint or a legal claim.{accounts && foundingDisclosed() && " Founding Family feedback has its own time limit, above."}</>
                : "We have not yet confirmed where our inbox is kept or how long messages stay in it."}</p>
            </section>}
            <section>
              <h2>Who we share it with</h2>
              <p>The companies named in this notice handle information for us, on our instructions. We don’t share it with anyone else unless the law requires it, or we need to protect someone from serious harm.{checked && email && ` We can send you a copy of the safeguards that cover information handled outside the UK. Email ${email}.`}</p>
            </section>
            <section>
              <h2>Your right to object</h2>
              <p>You can object to any use of your information based on our legitimate interests. Tell us how it affects you so we can consider your circumstances.{email && ` Email ${email}.`}</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold or restrict how we use it. You can ask for a portable copy of information you gave us when we process it automatically on the basis of consent or a contract.{accounts && foundingDisclosed() ? " Your account page lets you download your email address, any purchase details and any free-year record." : membership && " Your account page lets you download your email address and purchase details."}{syncLive() && " We cannot read or export a shared household plan, so download it from your browser. Deleting your account removes your browsers from our server’s list and signs you out. It also clears the plan and its keys from the browser you delete it in. On your other browsers, and on all of them if you schedule deletion or ask us to delete your account by email, they stay until you sign out there, stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site’s data there. The shared plan stays for any other approved adults."}{email && ` Email ${email}.`}</p>
              <p>If you are unhappy with how we use your information, you can complain to us.{email && ` Email ${email} and tell us what went wrong.`} We will confirm within 30 days that we have your complaint, look into it without delay and tell you what we found. You can also complain to the ICO, the UK’s data protection regulator, at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a>.</p>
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
                <li>{checked ? <>Like every website, the company that runs our site, {legal.hostingProvider}, sees your device&apos;s internet address when a page opens. It uses this to send you the page and to stop attacks. We can look at a list of visits, which can show these addresses, for up to {PRIVACY_VERIFICATION.cloudflareRetentionDays} days. It does not show us your name.</> : "Your device sends its internet address so the page can reach you."}</li>
                <li>You have the same rights over your information as adults do.{email && ` To ask us anything about it, you or an adult you trust can email ${email}.`} If you are unhappy with our answer, you can tell the ICO, which makes sure people’s information is looked after. Its website is ico.org.uk.</li>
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

function HostingDetails({ checked }: { checked: boolean }) {
  if (!checked) return <p>We have not yet confirmed who handles request details, how long they are kept or whether they are handled outside the UK.</p>;
  return <p>{legal.hostingProvider} runs the site for us, so it handles these details. We can see records of visits to the site, which can include internet addresses, for up to {PRIVACY_VERIFICATION.cloudflareRetentionDays} days. {legal.hostingProvider} keeps its own records for as long as it needs them to run and protect its service. {PRIVACY_VERIFICATION.transfers.cloudflare}</p>;
}

function FirstPhonePrivacy({ accounts = false }: { accounts?: boolean }) {
  return <p>Your browser makes your first-phone plan from your answers. We do not receive your answers or plan. New answers, including those loaded from a file, disappear when you reload or close this tab unless you tick “Keep my answers on this device”. This is optional and off by default. Anyone using this browser can see saved answers. They stay until you replace them, untick the box, choose “Clear my answers from this device” on the plan or clear this site’s data. Downloads are separate.{accounts && " Signing out, or another account signing in, also deletes them from this browser, so download a copy first if you want to keep them."}</p>;
}

function FreePrivacy({ checked }: { checked: boolean }) {
  return (
    <>
      <section>
        <h2>When you visit</h2>
        <p>You browse for free without signing in. We do not create an account or take payment details.</p>
        <p>We use your internet address, the page you request and the time of the request to deliver pages and help prevent misuse. Our legal basis is our legitimate interest in running the site and keeping it secure.</p>
        <HostingDetails checked={checked} />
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
          <li>{checked ? <>Ordinary technical details {legal.hostingProvider} handles when any page is opened, such as the time of a request and the internet address it came from. It uses them to deliver the page and to stop attacks.</> : "When you open a page, we receive your internet address and the page address at the time of the request."}</li>
        </ul>
        <p>When you ask for a sign-in code, you tick a box to say you are an adult signing in to your own account. We don’t send a code without it, and we don’t keep a record of the tick.</p>
        <p>You can use the free pages without giving us an email address. We can’t give you an account without one.</p>
      </section>
      {membership && checked && <section>
        <h2>What we get from Stripe.</h2>
        <p>When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates.</p>
      </section>}
      <section>
        <h2>What stays on your device.</h2>
        <FirstPhonePrivacy accounts />
        <p>Your progress in the library{course && ", including which family course sessions you chose to mark finished,"} and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them{syncLive() ? ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically, so check before you change something like a recovery contact (see below)" : ""}. Clearing this site&apos;s data in your browser removes what is kept there.</p>
        {toolsNotice() && <>
          <p>That includes your household map and what you save in the member tools: plan steps and who does them, agreements and dates, checklists, which recovery option and storage place you chose, and your format and support preferences. They are tied to the account signed in on this browser and removed when you sign out or another account signs in. That only clears the browser you sign out on. If your sign-in ends by itself, or you sign out from another device, they stay in this browser.</p>
          <p>Some tools only work on something while the tab is open: a photo or QR image you choose, a web address or text you paste, or files you pick for a backup check. Your browser does the work. Nothing is saved or sent to us, and it is gone when you clear the tool or close the tab.</p>
          <p>Downloads and printouts are yours to keep private: calendar reminders, text and JSON files, image exports, household backups and receipts, carer briefs and printed sheets. Clearing the browser does not remove those copies. If you add a calendar reminder to a shared calendar, other people may see it.</p>
        </>}
        {incidentNotice() && <p>In “Something’s happened”, you can choose to keep your dates, ticks, choices and reference numbers on your device. They are not sent to us. Your device’s own backup may include them, and anyone who can use the device may be able to see them. They are deleted when you press delete, when you sign out on that device or when someone else signs in there. They are also deleted 30 days after you finish every step, or 12 months after your last change, the next time you open your library or account on that device. If your sign-in ends by itself, or you sign out from another device, they are hidden but not deleted.</p>}
        {appOfflineEnabled() && <p>{OFFLINE_NOTICE.privacy.wording}</p>}
        {storageNotice() && <p>Safari can delete what a website keeps in the browser after seven days of using Safari without using that site, so a plan saved in Safari can disappear if you don’t open KeepWise for a while. If you download a backup, you can restore it.</p>}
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
        {sharingDetails() && <p>Every approved adult also sees what the map says about each child: their age band and when you last confirmed it, devices, apps and AI tools, what kind of main account they have, who can get them back into it, who they check with, phone times and where their phone charges, when their phone was last replaced, the school’s AI and device rules, spending rules, and whether they live across two homes.</p>}
        <p><strong>Leaving.</strong> Leaving the household (from the sharing screen or your account page), removing a browser, removing an adult or deleting your account removes those browsers from our server&apos;s list. We send no email when someone leaves or is removed, but the other adults will see the change the next time they look. While any other approved adult remains, the locked shared plan, including any entries about you, stays on our server and on their devices. When you stop sharing on a browser, it tries to delete its keys and asks our server to remove it, and the screen tells you whether each step worked. It removes its copy of the plan only if you tick “Also remove the household plan from this browser”; otherwise the plan as it was stays readable there. Another open tab of this site can stop the browser deleting them: close other tabs and try again if it says so. If our server could not be reached, the browser stays listed there until you retry from that screen (keep it open), remove the browser from another approved browser, or use “Leave shared households” on your account page. A household with no approved browsers left is deleted, along with any browsers still waiting to join.</p>
        <p><strong>On your device.</strong> Your browser keeps its own key, the household key, reference numbers for the household and the browser, version numbers, the last copy it shared and which person on the household map you are, in this site&apos;s storage. Stopping sharing on this browser removes the keys when it reports success, and removes the plan only if you tick “Also remove the household plan from this browser” and it reports the plan as removed. Clearing this site&apos;s data removes everything. Deleting your account clears the plan and its keys only from the browser you delete it in. Leaving from your account page or another device, scheduling deletion or asking us to delete your account by email clears nothing on this one, so sign out here or clear this site’s data, above all on a shared computer.</p>
        <p><strong>Why we hold it.</strong> To share the plan between the adults who asked for it, and to check household membership so that approved adults in a member&apos;s household can use the member library while that membership lasts. They see that their access comes from a membership in the household and when it runs until, but not whose it is. For the adult whose membership it is, this is part of our contract. For the other adults, it is our legitimate interest in giving them the sharing and access they asked for, which they can end at any time by leaving. The request count is our legitimate interest in keeping sharing reliable and stopping misuse.</p>
      </section>}
      {foundingDisclosed() && <section id="founding-families">
        <h2>If you join as a Founding Family.</h2>
        <p><strong>Your free year.</strong> When you use an invitation code, we record that your account used one, when you used it and when your free year ends. If we end it early, we record that date too. A code can carry a short note, such as which batch of invitations it came from. We don’t put names in it. We keep unused codes only in a scrambled form. We use this to give you the free year under our contract with you.</p>
        <p><strong>Feedback.</strong> We email you for feedback about 2, 6 and 12 weeks after you start, and to tell you before your free year ends. Replying is optional and doesn’t affect your free year. We use what you tell us to improve KeepWise, which is our legitimate interest. Please leave out children’s personal details. To stop the feedback emails, email hello@keepwise.uk.</p>
        <p><strong>Quotes.</strong> We only quote you with your consent, and we say you had a free membership. You can take your consent back at any time by emailing hello@keepwise.uk, and we will stop using the quote.</p>
        <p><strong>How long.</strong> We keep the free-year record with your account, and count your free year as a membership when we work out how long to keep the account (see below). If your account is deleted, we keep the dates and the note, with nothing that links them to you. We delete your feedback 24 months after your free year ends, or sooner if you ask.</p>
      </section>}
      <section>
        <h2>About children.</h2>
        <p>The first-phone questions do not ask for a child&apos;s name, date of birth, school, photos, messages or account names.{course && " The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them."}</p>
        {toolsNotice() && <p>The household map can hold, for each child, fixed choices you pick: an age band and when you last confirmed it, devices, apps and AI tools, phone times and where their phone charges, when their phone was last replaced, the school’s rules on AI and devices at home, spending rules, and whether they live across two homes. It has no space for names, dates of birth, schools or addresses. It stays in your browser unless you share your household plan, and then every approved adult in the household sees it. Accounts and memberships are for adults. Children do not sign in. For each child, it can also hold what kind of main account they have, such as Apple or Google, who can get them back into it and who they check with.</p>}
      </section>
      <section>
        <h2>Emails we send.</h2>
        {membership ? <>
          <p>We use your email address for sign-in codes, subscription confirmations, renewal reminders and notices about your cancellation rights. We send no marketing emails.</p>
          <p>We record your current choices and when you opted in. We send optional emails only with your consent. You can choose quarterly check-in reminders when available. Weekly scam radar sign-up is closed. To stop either email, use its unsubscribe link or your email settings.</p>
          <p>For membership notices, we record the message reference and any reports of sending, delivery or failure. We use these to retry failed notices and calculate cancellation and refund deadlines. Deleting your account removes your email choices and linked delivery history. The date we gave you cancellation information can stay on the payment record.</p>
        </> : <>
          <p>We email you a code to sign in.</p>
          <p>We record your email choices and when you opted in. We send optional emails only with your consent. You can choose quarterly check-in reminders when available. To stop them, use the unsubscribe link or your email settings. We also record whether each one was sent, delivered or failed. Deleting your account removes these records.</p>
        </>}
        {foundingDisclosed() && <p>If you join as a Founding Family, we also email you for feedback and to tell you before your free year ends.</p>}
      </section>
      <section>
        <h2>Cookies.</h2>
        <p>One cookie keeps you signed in, for up to an hour. Up to three more last ten minutes while you sign in. One checks that the sign-in finishes in the browser that asked for it, and one holds the email address you typed, so the code from the email works. These two are needed for signing in, so we do not ask before setting them. If you tick “Keep me signed in”, a third remembers that until you use the link or code, and then two more last for up to 30 days from your last emailed link or code. One renews your sign-in, and one stops an old sign-in coming back after you sign out. We set those three only if you tick the box. Signing out removes them, and “Sign out everywhere” in your account ends your sign-in on all your devices. It does not remove plans saved on your other devices. To remove those, sign out on each one. If you are already signed out there, clear this site’s data in that browser instead. If account deletion is unfinished, a receipt cookie lets you resume it for up to one hour.{approved("CLM-1000") && " After deletion, the receipt cookie stays for up to one hour so that retrying shows the result without deleting anything again."}{storageNotice() && " Once you save a plan, one more cookie remembers for up to a year that this browser holds a saved plan for your account, so we can tell you if it disappears. It holds no part of the plan. Signing out removes it, and so does clearing everything saved while you are online."} No advertising or tracking cookies.</p>
      </section>
      <section>
        <h2>Why we hold it and the legal basis.</h2>
        <p>We use your details to run your account and keep the site secure (legitimate interests).{membership && " We use your account details to provide your membership under our contract with you. We keep payment records to track charges and refunds. We use email records to check reported delivery and work out cancellation deadlines."}{syncLive() && " For an adult who joins a member's household without paying, the reasons are set out under household sharing above."} We send no marketing emails.</p>
      </section>
      <section>
        <h2>Who else handles it for us.</h2>
        <HostingDetails checked={checked} />
        {checked ? <ul>
          <li>{legal.dataProvider} holds your account{syncLive() && ", the locked household plan and the sharing details above"} and makes your sign-in codes. {PRIVACY_VERIFICATION.transfers.databaseAndSignIn} After your account is deleted, copies in its backups and logs go within {PRIVACY_VERIFICATION.databaseRetentionDays} days.</li>
          <li>{legal.emailSender} sends our sign-in codes and other automatic emails. It keeps each email, and a record of whether it arrived, for up to {PRIVACY_VERIFICATION.emailSenderRetentionDays} days. {PRIVACY_VERIFICATION.transfers.emailSender}</li>
          {membership && <li>Stripe takes payments. {PRIVACY_VERIFICATION.transfers.stripe}</li>}
        </ul> :
          <p>Provisional until checked: We are checking which companies handle your information{syncLive() && ", including the locked household plan and the sharing details above"}, where they process it and what safeguards apply.</p>}
      </section>
      <section>
        <h2>How long we keep it.</h2>
        {membership && approved("CLM-1001") && <p>When we delete your account, we also remove Plus interest requests, quiz responses and enquiries matching your account email address. If you schedule deletion, we keep your request until you cancel it or we delete your account after your membership ends and billing is settled.</p>}
        <p>{!checked && "Provisional until checked: "}Your account: until you ask us to delete it, which you can do at any time. We plan to also delete accounts automatically, but never while a membership, your own or your household&apos;s, covers you: 24 months after your membership ends or after your last sign-in, whichever is later, or, for an account with no membership of its own, 24 months after it was made or last signed in to, whichever is later. If a household membership covered you and that cover ends (for example you leave, are removed, or it is refunded or ends), we keep the date it ended and wait at least 24 months from then too. {retentionRunning() ? "This runs automatically once a month." : "That is not running yet, and we will update this notice when it is."} If you ask for a sign-in code but never use it, we still hold the email address you typed.{email && ` To have it deleted, email ${email} from that address. We’ll write back to check before we delete it.`} {retentionRunning() ? "Otherwise, it is deleted automatically after 24 months." : "We plan to delete these automatically after 24 months, but that is not running yet."}{syncLive() && " What we keep when you share your household plan, and when it is deleted, is set out above."}
          {/* The policy covers our Cloudflare deployment. A change of host needs a fresh review. */}
          {membership && (legal.hostingProvider === VERIFIED_HOST
            ? <> <strong>Payment records:</strong> {PAYMENT_RETENTION}</>
            : " We are checking how long payment records are kept.")}
        </p>
      </section>
    </>
  );
}
