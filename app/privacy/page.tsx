import { deletionEmailApproved } from "../../lib/billing/deletion-email";
import { appleStore } from "../../lib/billing/apple/store";
import { OFFLINE_NOTICE } from "../../lib/household/offline-copy";
import { appOfflineEnabled } from "../../lib/pwa/app-offline";
import { pwaEnabled } from "../../lib/pwa/config";
import { claims } from "../../lib/trust/claims-slim.generated.json";
import { searchMetadata } from "@/lib/search";
import React from "react";
import type { Metadata } from "next";
import { KEEP_ANSWERS } from "../../lib/first-phone/keep-switch";
import { icoRegistration, PrivacySummary } from "../../components/TrustNotes";
import { SiteHeader } from "../../components/SiteHeader";
import { inStoreApp } from "../../lib/billing/offers";
import { SiteFooter } from "../../components/SiteFooter";
import { Numbers } from "../../components/safety/Dial";
import { foundingDisclosed } from "../../lib/billing/founding";
import { INTERIM_TRANSFER_WORDS, PRIVACY_VERIFICATION, PROVIDER_WORDS, VERIFIED_HOST } from "../../lib/privacy-verification";
import { PLAN_REMINDERS } from "../../lib/household/reminders-switch";
import { APPLE_RETENTION, PAYMENT_RETENTION } from "../../lib/payment-retention";
import { approved as groupApproved } from "../../lib/household/copy";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { manifest as somethingHappened } from "../../features/something-happened/manifest";
import { deletionRuns } from "../../lib/billing/retention-run";
import { companyIntro, legal, noticeDetails, privacyChecked, noticesReady, sharingOn, syncLive } from "../../lib/legal";
import { sharingHeld } from "../../lib/sync/held";
import { claimSignedOff } from "../../lib/trust/claims";
import { CLEARING_WARNING } from "../../lib/deletion-copies";
import { addition, NOTICE_ADDITIONS } from "../../lib/privacy-app-words";
import { CHECKINS_FOR_FREE_ACCOUNTS } from "../../lib/notices/choices";
import { manifest as photoCleaner } from "../../features/photo-cleaner/manifest";

// Publish each new notice line only after its own wording has been approved.
const approved = (id: string) => claims.some(c => c.id === id && c.status === "approved");
// The member tools' and newer child details' lines (CLM-7820..7824) show together with the tools themselves: the
// "notice" group (lib/household/approval.mjs) opens once those lines are approved, and no wave 3 group opens before it.
const toolsNotice = () => groupApproved("notice");
// Safari's seven-day rule and the cookie that remembers a saved plan (lib/household/plan-kept-cookie.ts).
const storageNotice = () => groupApproved("storage");
// The ticks in the family check-in and the lines about them open together (lib/household/approval.mjs, "yearly-check-in").
const ticksNotice = () => groupApproved("yearly-check-in");
// What approved adults see about each child (CLM-7823): its own group, opened with the sharing screens' lines.
const sharingDetails = () => groupApproved("sharing-details");
// The records an adult chooses to keep in "Something's happened": described whenever that tool is open.

/** One line the outside check asked for, once its claim is approved (lib/privacy-app-words.ts). */
const Added = ({ line }: { line: keyof typeof NOTICE_ADDITIONS }) => <>{addition(line).map(words => <p key={words}>{words}</p>)}</>;
/** Whether memberships can be bought through Apple here. */
const applePays = () => appleStore() !== null && claimSignedOff("CLM-400-238");

/** The app shows this website, and keeps a few things of its own. Shown on every release, because the app has no other notice. */
function AppPrivacy({ accounts }: { accounts: boolean }) {
  const [heading, ...words] = addition("app");
  if (!heading) return null;
  return <section id="app">
    <h2>{heading}</h2>
    {words.map(line => <p key={line}>{line}</p>)}
    <Added line="appReminders" />
    <Added line="appLock" />
    <Added line="appRemoval" />
    {accounts && <Added line="appAccount" />}
  </section>;
}

/** The company the site was built for. Set to anything else, the notice names no host until that one is checked. */
const hostKnown = legal.hostingProvider === VERIFIED_HOST;

export const metadata: Metadata = { ...searchMetadata("/privacy"), title: "Privacy notice, in plain English" };
// Built on each request, to match the release, contact settings and household sharing.
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const { accounts, membership, course, email, identity, seller } = await noticeDetails();
  // Only the checks this notice needs: the free site names no database, email sender or payment company.
  const scope = membership ? "payments" : accounts ? "accounts" : "site";
  const checked = privacyChecked(scope, true);
  const running = accounts && await deletionRuns();
  const registration = icoRegistration(legal.icoNumber, legal.name);
  return (
    <>
      <SiteHeader descriptor="Privacy" storeApp={await inStoreApp()} />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!noticesReady(scope, email, !!registration, running, true) && <p role="status">Draft. We are still checking how this service handles your information.</p>}
            <h1 className="page-title">Privacy notice, in plain English</h1>
            <PrivacySummary accounts={accounts} membership={membership} />
            {(identity || email || registration) && <section>
              <h2>Who is responsible.</h2>
              {seller
                ? <><p>{legal.name} is responsible for your personal information.</p><p>{companyIntro(email)}</p></>
                : (identity || email) && <p>{identity && `${identity}.`}{email && ` For anything about your information, email ${email}.`}</p>}
              {/* No fallback: the reference shows only from lib/company.ts, in date, with its line approved (CLM-869). */}
              {registration}
            </section>}
            {accounts
              ? <AccountPrivacy running={running} checked={checked} membership={membership} course={course} email={email} />
              : <FreePrivacy checked={checked} />}
            <AppPrivacy accounts={accounts} />
            {email && <section>
              <h2>If you contact us</h2>
              <p>We use your email address and message to answer your question and deal with any follow-up or complaint. Please leave out children’s personal details.</p>
              <p>We answer ordinary questions because we have a legitimate interest in helping you and improving the service. The law also requires us to deal with data protection complaints and requests to use your rights.</p>
              {checked
                ? <p>Zoho runs our inbox for us. {PRIVACY_VERIFICATION.supportInboxWords} We remove ordinary support messages from our inbox within 12 months of the last message, or sooner if appropriate. We keep messages needed for a complaint or legal claim until that matter is settled. Zoho may keep recovery copies for another 30 days after permanent deletion. Backup copies are removed after three months. Zoho keeps email delivery logs for six months.{accounts && foundingDisclosed() && " Founding Family feedback has its own time limit, above."}</p>
                : <p>Zoho runs our inbox for us. It may handle your message outside the UK. Its support teams, including in India, may need to see information to help us. We remove ordinary support messages from our inbox within 12 months of the last message, or sooner if appropriate. We keep messages needed for a complaint or legal claim until that matter is settled. After a message leaves the bin, Zoho normally keeps it recoverable for 30 days and removes it from its standard backups after three months. It keeps delivery records for six months from delivery.</p>}
              <p>If someone tells us about you in a message, we may receive your contact details or information about their concern. We use only what we need to deal with it.</p>
            </section>}
            <section>
              <h2>Who we share it with</h2>
              {/* Until our provider checks are finished we can't say that every agreement is in place, so this says only who they are. */}
              {checked ? <><p>The companies we name, and suppliers they authorise, help us provide this service. They handle information for us under written agreements. Some also have legal duties of their own.</p><Added line="equalProtection" /></>
                : hostKnown && <p>{email ? "Cloudflare handles information for us, as described above. So does Zoho, if you email us." : "Cloudflare handles information for us, as described above."}</p>}
              {membership && applePays() && <Added line="appleItself" />}
              <p>We may give necessary information to the police, emergency services or safeguarding authorities when the law requires it or when this is necessary to protect a child or someone at risk. We share only what is needed. Our inbox is not an emergency service.</p>
              <p>How long we keep safeguarding records depends on any continuing risk, the need for follow-up, any investigation or legal claim and any legal duty to keep them. We review these records and delete them when we no longer need them for those reasons.</p>
              <p>When the law requires it, that is our legal basis. Otherwise, we may rely on a recognised legitimate interest when sharing information is necessary to safeguard a child or an adult at risk. You can object to this use. Where sharing is necessary to protect someone’s life, we may rely on a separate legal basis called vital interests.</p>
              <p>You can ask us for copies of the safeguards we use when information goes abroad.{email && ` Email ${email}.`}</p>
            </section>
            <section>
              <h2>Your right to object</h2>
              <p>You can object to any use of your information based on our legitimate interests. Tell us how it affects you so we can consider your circumstances.{email && ` Email ${email}.`}</p>
            </section>
            <section>
              <h2>Your rights.</h2>
              <p>You can ask to see, correct or delete what we hold or restrict how we use it. You can ask for a portable copy of information you gave us when we process it automatically on the basis of consent or a contract.{accounts && foundingDisclosed() ? " Your account page lets you download your email address, any purchase details and any free-year record." : membership && " Your account page lets you download your email address and purchase details."}{syncLive() && " We cannot read or export a shared household plan, so download it from your browser. Deleting your account removes your browsers from our server’s list and signs you out. It also clears the plan and its keys from the browser you delete it in. On your other browsers, and on all of them if you schedule deletion or ask us to delete your account by email, they stay until you sign out there, stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site’s data there. The shared plan stays for any other approved adults."}{email && ` Email ${email}.`}</p>
              {accounts && <p>Where we use your information with your permission, you can withdraw it at any time. This does not affect anything we lawfully did before you withdrew it.</p>}
              <p>{email ? "You can complain to us by email or post." : legal.address !== "to be confirmed" ? "You can complain to us by post, at the address at the top of this notice." : ""} We will acknowledge your complaint within 30 days, investigate without unnecessary delay, keep you informed of progress and tell you the outcome. You can also complain to the ICO, the UK’s data protection regulator, at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a>.</p>
            </section>
            <section id="children">
              <h2>For children: {course ? "the family course and the guides" : "reading the guides"}.</h2>
              <p>This part is written for you. You can {course ? "use the family course and the guides" : "read the guides"} without giving us your name.{accounts && " Accounts are for adults."}</p>
              <p>{checked ? <>When you open a page, our website gets the page address, the time and a number your internet connection uses. {legal.hostingProvider} helps us send the page and stop attacks. We can see some records for up to {PRIVACY_VERIFICATION.cloudflareRetentionDays} days. {legal.hostingProvider} may keep other records for longer and may use computers outside the UK.</> : hostKnown ? <>When you open a page, our website gets the page address, the time and a number your internet connection uses. Cloudflare helps us send the page and stop attacks. It may keep records of this and may use computers outside the UK.</> : "Your device sends its internet address so the page can reach you."}</p>
              <p>Someone using this device might see which pages you visited. An adult can also save things about your phone and apps on this device. We cannot read their saved answers.</p>
              {syncLive() && <Added line="sharingChild" />}
              <p>You can ask what we know about you. You can ask us to correct it, delete it or stop using it. You can complain to us too. You can do this yourself or ask somebody you trust to help.{" "}{email ? `If you email us, we will see your email address and message. Use an email account only you can open. Someone who can read your emails could see your message and our reply. If the law says we must, or we need to protect someone, we may tell the police, emergency services or people whose job is to look after children and adults at risk. We share only what they need to know. We cannot give emergency help by email. Our email address is ${email}.` : "If the law says we must, or we need to protect someone, we may tell the police, emergency services or people whose job is to look after children and adults at risk. We share only what they need to know. We cannot give emergency help."}</p>
              <p>You can also ask the ICO for help at ico.org.uk.</p>
              {course && <ul>
                  <li>We don&apos;t ask for your name, school, photos or messages to play a session.</li>
                  <li>When you play a session, your answers stay on the screen. They are gone when you close the page. We don&apos;t save them or send them anywhere.</li>
                  <li>If you press &quot;Mark session finished on this device&quot;, this device remembers which sessions are done and on what day. From then on, it also remembers the age route and step you reached in a session you haven&apos;t finished, so you can carry on. Nothing else. &quot;Forget progress on this device&quot; wipes it.</li>
                  <li>You can leave the certificate blank. If you type names, they stay on this page. We don&apos;t keep them or send them anywhere. Anyone with access to the PDF or printer may see them.</li>
                  <li>Read aloud only uses a voice that is built into your device. If your device doesn&apos;t have one, the button is hidden.</li>
              </ul>}
              <p><Numbers>If somebody at home worries you, you can tell a teacher or another adult you trust outside your home. You can call Childline free on 0800 1111. A call may show in your phone’s history. If someone checks your phone, use a safer phone if you can. If you are in danger now, call 999.</Numbers></p>
            </section>
            <section>
              <h2>Changes to this notice.</h2>
              <p>We will update this notice before we change how we use information. If we plan to use information we already have for a new purpose, we will tell the people affected beforehand in an appropriate way. Where we need fresh permission, we will ask for it first.</p>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function HostingDetails({ checked }: { checked: boolean }) {
  // The site runs on Cloudflare from its first day, so this is true before our own account checks are finished. It gives the length of
  // time (31 days on every plan but Enterprise, which we don't have) and the safeguards only as Cloudflare publishes them, and the notice stays marked Draft (Astra, 28 December, Q23 J01-1).
  if (!checked) return hostKnown ? <>
    <p>Cloudflare runs this website for us. It receives details such as your internet address, the page requested, the time and technical information about your browser. It uses them to deliver pages and to stop attacks. We can see security events and visit reports for up to 31 days. How long Cloudflare keeps its own records depends on what they are needed for, security risks and any legal requirements. Read <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare’s privacy policy</a>.</p>
    <Added line="hostCountry" />
    <p>{INTERIM_TRANSFER_WORDS}</p>
  </> : <p>We have not yet confirmed who handles request details, how long they are kept or whether they are handled outside the UK.</p>;
  return <>
    <p>{legal.hostingProvider} runs this website for us. It receives details such as your internet address, the page requested, the time and technical information about your browser. We can see some security and visit records for up to {PRIVACY_VERIFICATION.cloudflareRetentionDays} days. {legal.hostingProvider} keeps other records separately. How long depends on what the records are needed for, security risks, whether less information would do and any legal requirements. Its agreement with us also limits how long it can keep information it processes for us. Read <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare’s privacy policy</a>.</p>
    <Added line="hostCountry" />
    <p>{PROVIDER_WORDS.cloudflare}</p>
  </>;
}

/** lib/edge-guard.ts counts requests to /api and /auth by internet address, in the memory of each running copy of the site. */
const requestCount = "To stop misuse, we also count repeated requests to some parts of the site. We keep internet addresses and request times temporarily in the site’s working memory. We count requests made in the last minute. Older entries disappear as that memory is reused or cleared.";

/** The same in both notices, so nothing about the free tools disappears when accounts open. */
function FreeToolsPrivacy({ accounts = false }: { accounts?: boolean }) {
  return <>
    {KEEP_ANSWERS ? <>
      <p>Your browser makes your first-phone plan from your answers. We do not receive your answers or plan. New answers, including those loaded from a file, disappear when you reload or close this tab unless you tick “Keep my answers on this device”. This is optional and off by default. Anyone using this browser can see saved answers. They stay until you replace them, untick the box, choose “Clear my answers from this device” on the plan or clear this site’s data. Downloads are separate. {accounts
        ? "Saved answers can also be removed when you sign out here, another account signs in here, or your browser clears stored data."
        : "Saved answers can also be removed when your browser clears stored data."}</p>
      <p>If you change answers you have kept, your changes stay in this tab until you save them. Answers you load from a file stay in this tab and do not replace the answers saved here. To save them instead, choose “Save these answers instead” on your plan. Check for any message before leaving. An answers file holds only your four answers, not your plan or progress.</p>
    </> : <p>Your browser makes your first-phone plan from your answers. We do not receive your answers or plan. {approved("CLM-400-099") && "Reloading or closing this tab can clear your first-phone answers from the page. It won’t delete any file you downloaded or loaded. "}Downloads are separate. An answers file holds only your four answers, not your plan or progress.</p>}
    <p>Names and numbers you type on the callback card stay on the page. We do not save or receive them. Keep any downloads and printouts private. Clearing the browser does not remove those copies.</p>
    <p>Your browser makes guide reminders as calendar files. We do not receive them. If you add one to a shared calendar, other people may see it.</p>
    <p>An adult may enter information about a child or another trusted person when using these tools. The browser uses it to make the plan or card. We do not receive those entries. Only enter what you need, and tell the other person where it is safe and appropriate to do so.</p>
    {pwaEnabled() && <Added line="offlineGuides" />}
  </>;
}

function FreePrivacy({ checked }: { checked: boolean }) {
  return (
    <>
      <section>
        <h2>When you visit</h2>
        <p>You browse for free without signing in. We do not create an account or take payment details.</p>
        <p>We use your internet address, the page you request and the time of the request to deliver pages and help prevent misuse. Our legal basis is our legitimate interest in running the site and keeping it secure.</p>
        <p>{requestCount}</p>
        <HostingDetails checked={checked} />
      </section>
      <section>
        <h2>What stays on your device</h2>
        <FreeToolsPrivacy />
        <p>We do not use advertising or tracking cookies.</p>
      </section>
    </>
  );
}

function AccountPrivacy({ checked, running, membership, course, email }: { checked: boolean; running: boolean; membership: boolean; course: boolean; email: string | null }) {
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
        <p>You do not have to give us an email address to read the free pages. We need one to set up your account and send sign-in codes. Without one, we cannot give you an account.</p>
        <p>{requestCount}</p>
        <Added line="signInCounts" />
      </section>
      {membership && checked && <section>
        <h2>What we get from Stripe.</h2>
        <p>When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates.</p>
        <Added line="disputes" />
      </section>}
      {membership && applePays() && <section>
        <h2>What we get from Apple.</h2>
        <p>If you subscribe in our iPhone app, Apple tells us your plan, the price and dates of each payment, its references, and whether it was refunded or will renew. Apple doesn’t give us your card details. We give Apple a random account number, so it can tell us whose payment it is.</p>
        <Added line="applePays" />
        <Added line="appleWaiting" />
        <Added line="appleHold" />
        <p>{APPLE_RETENTION}</p>
        <Added line="appleReference" />
      </section>}
      <section>
        <h2>What stays on your device.</h2>
        <FreeToolsPrivacy accounts />
        <p>Your progress in the library{course && ", including which family course sessions you chose to mark finished,"} and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them{syncLive() ? ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically, so check before you change something like a recovery contact (see below)" : ""}. Clearing this site&apos;s data in your browser removes what is kept there.</p>
        {ticksNotice() && <p>We use this browser to remember which check-in steps you tick, whether the steps are open and the day of your first tick. If you tick the step about children’s phones, it also keeps the number or random tag your plan gives each child it covers, not their names. It keeps the date of your last check-in or, before your first, the day you made your plan. These ticks are separate from your household plan and are not sent to us. We stop using these ticks 30 days after your first tick and try to delete them the next time you open your household page. We also try to delete them when you finish or sign out here. You can clear them without deleting your plan. Someone using your signed-in browser could see them.</p>}
        {ticksNotice() && <p>This browser also keeps a random code for your last change and, if your plan has one, a random code for your plan. They help it tell old ticks from new ones.</p>}
        {toolsNotice() && <>
          <p>That includes your household map and what you save in the member tools: plan steps and who does them, agreements and dates, checklists, which recovery option and storage place you chose, and your format and support preferences.</p>
          <p>The browser can also remember spending amounts you enter in tools, practice choices, progress for each numbered child, check-in dates and recent changes to your household plan.</p>
          {capabilityVisible(photoCleaner, false) && <p>Some tools only work on something while the tab is open: a photo or QR image you choose, a web address or text you paste, or files you pick for a backup check. Your browser does the work. Nothing is saved or sent to us, and it is gone when you clear the tool or close the tab.</p>}
          <p>Files and printouts you make can contain private information. This includes saved answers, household backups and calendar reminders. A full household backup can also hold first-phone answers that are only in the open tab. Clearing KeepWise does not remove those copies. On a shared device, a download may not be safe either.</p>
        </>}
        {!syncLive() && <p>Other adults cannot open your plan through their own KeepWise accounts. Someone with access to this browser or your files may still see it.</p>}
        <p>When you first sign in on a browser with saved answers, we may ask whether they are yours. Only choose to keep them if you made them.</p>
        <p>Signing out here, deleting your account here or signing in with a different account normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here. If clearing fails, use this browser’s site-data settings.{CLEARING_WARNING}</p>
        <p>If your sign-in expires, or you sign out elsewhere, saved information can remain here. Deletion by email does not clear your devices. Files, printouts and device backups can also remain.</p>
        {/* The Something's happened thread's words (CLM-9869, 39713f90), plus the outside check's warning (A16, J01-21). */}
        {capabilityVisible(somethingHappened, false) && <p>If you choose to keep a record in Something’s happened, this browser stores which kind of problem it is, with your dates, ticks, choices and reference numbers, and a code that links it to your account. Later changes are saved automatically. We don’t receive them. For a picture of a child, we never keep what the picture shows or your answers about threats. Anyone using this browser may be able to see a record, and your dashboard may show a link to carry on, with a date but not the subject. You can delete a record at any time. We also try to delete it when you sign out here or another account signs in here. When your sign-in expires, the record is hidden but not deleted. If you choose ‘Sign out everywhere’ on another device, this browser may still show the record until its current sign-in expires, normally within an hour. An open page may still be visible. We aim to delete the record 30 days after all its plans are finished or 12 months after its last change, whichever comes first. If we couldn’t establish the date at the time, we count from the next successful date check instead. We try to delete it when someone signed in opens the library or account in this browser and profile on or after the due date. It may stay longer. Deleting it doesn’t remove printouts, calendar reminders or your device’s own backups. Avoid saving a record on a device that isn’t safe, and check that deleting it worked.</p>}
        {capabilityVisible(somethingHappened, false) && <Added line="happenedCodes" />}
        {appOfflineEnabled() && <p>{OFFLINE_NOTICE.privacy.wording}</p>}
        <p>Safari can remove saved website information after seven days of using Safari without clicking, tapping or typing on KeepWise. Simply opening the page or scrolling does not count. Other browsers can remove saved information too. A valid household backup can help you restore your choices while you can still sign in to the same account. Keep the file somewhere private.</p>
      </section>
      {syncLive() && <section id="household-sharing">
        <h2>If you share your household plan.</h2>
        {!sharingOn() && <p><strong>Sharing is paused.</strong> Nothing new is shared and no library access comes from a household. If sharing resumes, a browser still in a household sends the changes made on it while paused, so leave first if you don&apos;t want that. We keep what is listed below until you leave (from your account page), delete your account, or we delete it.</p>}
        <p>Sharing is optional. When you turn it on, your household plan is locked on your device before it is sent, together with the keys needed to share it. We cannot read the plan, and it is padded to a fixed size so its length gives nothing away. We can see which accounts share a household, how many browsers each adult has and when each was added, when the plan was made and last changed, and how often sharing requests are made.</p>
        <Added line="sharingPage" />
        <Added line="sharingLinks" />
        <p>We store:</p>
        <ul>
          <li>the locked plan, when it was made and last changed, numbers that say which version and which key it uses, how many browsers hold the current key, and a check that links each new household key to the one before it (a locked fingerprint, not the key);</li>
          <li>for each browser in the household, including the first: its public key, the household key locked so that only that browser can open it, whether it is waiting or approved, when it was added, and which account it belongs to;</li>
          <li>if you make one, a recovery copy of the household key, locked with your printed recovery code, and a check value for that code. Neither lets us unlock the key or work out your code. Both are deleted when the household key changes or the household is deleted;</li>
          <li>invitations: a scrambled form of the code, which household it is for, which account made it, when it expires (24 hours after it is made) and when it was used. An invitation is deleted when it is cancelled, when a new invitation is made after it has expired or been used, when the household key changes, or when the household is deleted. If the account that made it is deleted, the invitation no longer records who made it;</li>
          <li>a count of your recent sharing requests and when the current ten-minute count started, to stop misuse. It is overwritten as you use sharing and deleted with your account.</li>
        </ul>
        <Added line="sharingRecovery" />
        <Added line="sharingInvites" />
        <p><strong>What other adults see.</strong> Every approved adult in a household can see and change the whole shared plan, including who can recover each person&apos;s accounts, who people check with, and dated marks and check-ins. Every approved adult can invite, approve and remove others; there is no administrator. Each approved adult sees every other adult&apos;s email address partly hidden (its first letter and the part after the @), which browsers belong to each adult, and each browser&apos;s join date and short code. When you ask to join, the approved adults see your partly hidden email, request date and short code straight away, before anyone approves you. You see none of theirs until you are approved.</p>
        <Added line="sharingLater" />
        {sharingDetails() && <p>Every approved adult also sees what the map says about each child: their age band and when you last confirmed it, devices, apps and AI tools, what kind of main account they have, who can get them back into it, who they check with, phone times and where their phone stays overnight, when their phone was last replaced, the school’s AI and device rules, spending rules, and whether they live across two homes.</p>}
        <p><strong>Leaving.</strong> Leaving the household (from the sharing screen or your account page), removing a browser, removing an adult or deleting your account removes those browsers from our server&apos;s list. We send no email when someone leaves or is removed, but the other adults will see the change the next time they look. While any other approved adult remains, the locked shared plan, including any entries about you, stays on our server and on their devices. When you stop sharing on a browser, it tries to delete its keys and asks our server to remove it, and the screen tells you whether each step worked. It removes its copy of the plan only if you tick “Also remove the household plan from this browser”; otherwise the plan as it was stays readable there. Another open tab of this site can stop the browser deleting them: close other tabs and try again if it says so. If our server could not be reached, the browser stays listed there until you retry from that screen (keep it open), remove the browser from another approved browser, or use “Leave shared households” on your account page. A household with no approved browsers left is deleted, along with any browsers still waiting to join.</p>
        <p><strong>On your device.</strong> Your browser keeps its own key, the household key, reference numbers for the household and the browser, version numbers, the last copy it shared and which person on the household map you are, in this site&apos;s storage. Stopping sharing on this browser removes the keys when it reports success, and removes the plan only if you tick “Also remove the household plan from this browser” and it reports the plan as removed. Clearing this site&apos;s data removes everything. Deleting your account clears the plan and its keys only from the browser you delete it in. Leaving from your account page or another device, scheduling deletion or asking us to delete your account by email clears nothing on this one, so sign out here or clear this site’s data, above all on a shared computer.</p>
        <p><strong>Why we hold it.</strong> To share the plan between the adults who asked for it, and to check household membership so that approved adults in a member&apos;s household can use the member library while that membership lasts. They see that their access comes from a membership in the household and when it runs until, but not whose it is. For the adult whose membership it is, this is part of our contract. For the other adults, it is our legitimate interest in giving them the sharing and access they asked for, which they can end at any time by leaving. The request count is our legitimate interest in keeping sharing reliable and stopping misuse.</p>
        <Added line="sharingBasis" />
      </section>}
      {foundingDisclosed() && <section id="founding-families">
        <h2>If you join as a Founding Family.</h2>
        <p><strong>Your free year.</strong> Your invitation works once and expires 60 days after we make it. We store a coded version of an unused invitation. When you use it, we record when it was issued and used, your free year’s start and end dates, any early end and any reminder we send. We may keep a batch label without personal details. We use this to give you the free year under our agreement with you.</p>
        <p>We remove the coded version of an unused invitation within 60 days of it expiring. Deleting your account removes its link to the invitation. We remove or combine remaining details when we no longer need them to manage invitations and prevent reuse, and at the latest 24 months after the free year ends.</p>
        <p><strong>Feedback.</strong> We would like to email you for feedback about 2, 6 and 12 weeks after you join. Our legal basis for contacting you is our legitimate interest in improving KeepWise. You can decline these messages or stop them at any time without losing your free year. You never have to reply. To stop them, email hello@keepwise.uk. We will send a separate service message before your free year ends. It will not renew or charge you.</p>
        <p>We use what you tell us to improve KeepWise, which is our legitimate interest. Please leave out children’s personal details. We delete your feedback 24 months after your free year ends, or sooner if you ask.</p>
        <p><strong>Quotes.</strong> We will ask separately before publishing your words. We will show you the quote, where it will appear and how long we want to use it. We will say that you had a free membership. You can withdraw permission at any time. We will remove the quote from places we control and stop using it. We cannot recall copies other people have already made.</p>
      </section>}
      <section>
        <h2>About children.</h2>
        <p>The first-phone questions do not ask for a child&apos;s name, date of birth, school, photos, messages or account names.{course && " The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them."}</p>
        {toolsNotice() && <p>The household map can hold, for each child, fixed choices you pick: an age band and when you last confirmed it, devices, apps and AI tools, phone times and where their phone stays overnight, when their phone was last replaced, the school’s rules on AI and devices at home, spending rules, and whether they live across two homes. It has no space for names, dates of birth, schools or addresses. It stays in your browser{syncLive() ? " unless you share your household plan, and then every approved adult in the household sees it" : ""}. Accounts and memberships are for adults. Only adults may sign in. We ask you to confirm that you are 18 or over. For each child, it can also hold what kind of main account they have, such as Apple or Google, who can get them back into it and who they check with.</p>}
      </section>
      <section>
        <h2>Emails we send.</h2>
        {membership ? <>
          <p>{claimSignedOff("CLM-400-175") ? "We use your email address for sign-in codes, membership and gift purchase confirmations, cancellation records, refund notices, renewal reminders, notices about failed payments and notices about your cancellation rights."
            : "We use your email address for sign-in codes, subscription confirmations, renewal reminders and notices about your cancellation rights."} We send no marketing emails.</p>
          {applePays() && <Added line="appleEmails" />}
          <p>We record your current choices and when you opted in. We send optional emails only with your consent. You can choose quarterly check-in reminders when available. Weekly scam radar sign-up is closed. To stop either email, use its unsubscribe link or your email settings.</p>
          <p>For membership notices, we record the message reference and any reports of sending, delivery or failure. We use these to retry failed notices and calculate cancellation and refund deadlines. Deleting your account removes your email choices and linked delivery history. The date we gave you cancellation information can stay on the payment record.</p>
        </> : <>
          <p>We email you a code to sign in.</p>
          {/* Free accounts and invited families can't have them yet: kwn_due_optin() sends only to paid members (lib/notices/choices.ts). */}
          <p>{CHECKINS_FOR_FREE_ACCOUNTS ? "If you ask for quarterly reminders, we record your choice and when you opted in. We keep message references, sending attempts and delivery or failure reports so we can send reminders reliably. You can stop them in Email settings or through the link in each reminder." : "Quarterly email reminders are not available yet."}</p>
        </>}
        {/* The timer deletes free accounts too (roll-113 H05 J01-3). */}
        {deletionEmailApproved() && <Added line="deletedEmail" />}
        {foundingDisclosed() && <p>If you join as a Founding Family, we would also like to ask you for feedback, and we will send a service message before your free year ends.</p>}
      </section>
      <section>
        <h2>Cookies.</h2>
        <h3>Signing in</h3>
        <p>One cookie keeps you signed in for up to an hour.</p>
        <p>While you sign in, two more cookies last up to ten minutes. One checks that you finish signing in on the same browser. The other remembers the email address you entered so you can type the code. We need these cookies to sign you in.</p>
        <h3>Keeping you signed in</h3>
        <p>Only tick “Keep me signed in” on a device you trust.</p>
        <p>If you tick it, another cookie remembers your choice for up to ten minutes. When you use the link or code, two cookies can then last for up to 30 days from that sign-in. One renews your sign-in. The other stops an old sign-in coming back after you sign out.</p>
        <h3>Signing out</h3>
        <p>Signing out removes these sign-in cookies from this browser. “Sign out everywhere” asks our sign-in service to end your sessions on every device. Another device may retain access until its current sign-in expires, normally within an hour. A page already open there may stay visible for longer.</p>
        {claimSignedOff("CLM-400-114") && <p>Another cookie notes, for up to 30 days, which sign-in this browser used last, so an older one can’t come back when it ends. It holds the time that sign-in began and a random number, and nothing about who you are. It stays after you sign out.</p>}
        <p>Saved plans on other devices are not removed. Sign out on each device you can safely use. If you are already signed out, clear KeepWise’s site data in that browser.{CLEARING_WARNING}</p>
        <h3>Deleting your account</h3>
        <p>If deletion is interrupted, a receipt cookie lets you try again. After deletion, it lets a repeated request show the result safely. The cookie lasts up to one hour each time it is set.</p>
        <p>While account deletion is unfinished, we keep a coded receipt, the time and the account reference needed to finish it. When deletion succeeds, we remove the account reference. If your address is on our email provider’s separate list, described below, we may keep the account reference until that entry has gone. We keep the coded receipt for up to two days, so that a repeated request can show the result safely.</p>
        <h3>Keeping one adult’s choices apart from another’s</h3>
        <p>To keep one adult’s saved choices apart from another’s, this browser keeps a coded reference to the signed-in account. It is removed or replaced after you sign out here or another account signs in here. If your sign-in simply expires, it stays. When you sign out here or confirm account deletion, this browser also keeps a short record of it: what you asked for, a random code, a time limit and the same coded reference. It removes that when KeepWise next opens here and finds that the request has finished or failed. Clearing KeepWise’s site data removes both. This tab briefly keeps a copy of that record so we clear the right person’s choices. We normally remove that copy when the check finishes. It can stay until you close the tab. When you sign out here or confirm account deletion, the page address can briefly include the random code and coded account reference. Your browsing history may keep that address. Clearing site data does not clear browsing history.</p>
        <Added line="fetchedAgain" />
        {PLAN_REMINDERS && storageNotice() && <p>If you turn on plan reminders and have saved choices, a cookie called kw_plan_kept tells us that this browser previously held saved choices for your account. It holds a random value and a code linked to your account, but none of those choices. It lasts up to a year. This browser also keeps the date you turned reminders on, a marker beside your saved choices, and the date a backup was last prepared here. Both dates are kept with a coded reference to your account. Reminders stop after a year, and we try to remove these records the next time you open your library here. We use the cookie and records with your consent to show backup and recovery reminders. You can turn reminders off at any time. Turning reminders off removes the two dates. If we can’t remove the cookie, the marker may stay too. We’ll tell you if this happens when you turn reminders off or clear everything.</p>}
        <p>We do not use advertising or tracking cookies.</p>
      </section>
      <section>
        <h2>Why we hold it and the legal basis.</h2>
        <p>We use your account details to provide the account and any free membership you have requested, under our agreement with you. We use technical information to deliver pages, protect accounts and prevent misuse. These are our legitimate interests.</p>
        <p>{CHECKINS_FOR_FREE_ACCOUNTS || membership ? "We use your email choices to send reminders you ask for." : "Quarterly email reminders are switched off."}{foundingDisclosed() && " Founding Family feedback requests are an exception to the opt-in emails described above. We may send them because we have a legitimate interest in improving KeepWise. You can decline or stop them at any time without losing your free year. We send a separate message before your free year ends as part of our agreement with you."} We have a legitimate interest in delivering emails reliably and avoiding duplicate or unwanted messages. We use delivery records to check this. If your email provider permanently rejects a message or reports a spam complaint, {checked ? legal.emailSender : "the company that sends our emails"} can keep your address and the reason on a separate list. This stops further emails, including sign-in codes. The entry can remain after the delivery logs expire. You can ask us to remove it, for example so that our emails reach you again. When your account is deleted, we try to remove it too. It can stay if that doesn’t work, or if you asked us by email and removing it could put you at risk. You can still ask us to take it off later. If you need help receiving a code, {email ? `email ${email} from an address only you can open.` : "contact us."} We also use information when the law requires us to handle complaints or requests about your rights.</p>
        <p>{membership && "We use your account details to provide your membership under our contract with you. We keep payment records to track charges and refunds. We use email records to check reported delivery and work out cancellation deadlines."}{syncLive() && " For an adult who joins a member's household without paying, the reasons are set out under household sharing above."} We send no marketing emails.</p>
      </section>
      <section>
        <h2>Who else handles it for us.</h2>
        <HostingDetails checked={checked} />
        {checked ? <ul>
          <li>{PROVIDER_WORDS.databaseAndSignIn}{syncLive() && " It also holds the locked household plan and the sharing details above."} Deleting your KeepWise account removes its active records. Older copies may remain in protected backups for up to {PRIVACY_VERIFICATION.databaseBackupDays} days, and in security logs for up to {PRIVACY_VERIFICATION.databaseLogDays} days.</li>
          <li>{legal.emailSender} sends our sign-in and automatic emails. It receives your email address, the message and delivery information. It stores these in the United States. On our plan, it keeps sent emails and delivery logs for {PRIVACY_VERIFICATION.emailSenderRetentionDays} days. Backup copies can remain for a further seven days. {PROVIDER_WORDS.emailSender}</li>
          {membership && <li>Stripe takes payments. {PRIVACY_VERIFICATION.stripeWords}</li>}
          {membership && applePays() && addition("appleHandles").map(words => <li key={words}>{words}</li>)}
        </ul> :
          <p>Provisional until checked: We are checking which companies handle your information{syncLive() && ", including the locked household plan and the sharing details above"}, where they process it and what safeguards apply.</p>}
      </section>
      <section>
        <h2>How long we keep it.</h2>
        {membership && approved("CLM-1001") && <p>When we delete your account, we also remove Plus interest requests, quiz responses and enquiries matching your account email address. If you schedule deletion, we keep your request until you cancel it or we delete your account after your membership ends and billing is settled.</p>}
        <h3>Your account</h3>
        <p>You can ask us to delete your account at any time. We can also close an account under our terms.</p>
        {/* Only while the deletion page itself offers both (app/account/delete/page.tsx), and automatic deletion runs, because it promises the next clean-up (Astra roll-107 G027). It names Stripe, so it waits for the provider checks too. */}
        {membership && checked && running && ["CLM-400-120", "CLM-400-123"].every(claimSignedOff) && <Added line="deleteNow" />}
        {membership && applePays() && claimSignedOff("CLM-400-121") && <Added line="deleteApple" />}
        {!running && <p><strong>Automatic deletion is not running yet.</strong> We will update this notice when it starts.</p>}
        {/* Nobody can have been covered by another adult's membership before sharing first opens (roll-112 Q04 J01-14). */}
        <p>{running ? "We keep" : "We plan to keep"} {sharingHeld() ? "your account while your own membership covers you." : "your account while your own membership or a household membership covers you."}</p>
        <p>Once that cover ends, {running ? "we delete" : "we plan to delete"} your account 24 months after the latest of these dates:</p>
        <ul>
          <li>the end of your own membership, including a free year;</li>
          <li>your last sign-in;</li>
          {!sharingHeld() && <li>the end of any household membership that covered you.</li>}
        </ul>
        <p>If you have never had a membership of your own, we use the date you created your account or last signed in, whichever came later.{!sharingHeld() && " We still wait at least 24 months after any household cover ends."}</p>
        {!sharingHeld() && <p>We keep the date household cover ends. This includes leaving a household, being removed, or the membership ending or being refunded.</p>}
        {running && <Added line="safetyHold" />}
        <h3>If you asked for a code but never signed in</h3>
        <p>We still hold the email address you entered. {running ? "We remove these unused sign-in records automatically within 30 days of when you last asked for a code." : "We plan to remove these unused sign-in records within 30 days of when you last asked for a code. That automatic deletion is not running yet."}</p>
        <p>To ask us to remove your address sooner{email && `, email ${email} from an address that is safe for you`}. We will check who is asking before deleting anything.{syncLive() && " What we keep when you share your household plan, and when it is deleted, is set out above."}</p>
        {/* The policy covers our Cloudflare deployment. A change of host needs a fresh review. */}
        {membership && <p>{legal.hostingProvider === VERIFIED_HOST
          ? <><strong>Payment records:</strong> {PAYMENT_RETENTION}</>
          : "We are checking how long payment records are kept."}</p>}
        {membership && applePays() && <Added line="appleRecords" />}
      </section>
    </>
  );
}
