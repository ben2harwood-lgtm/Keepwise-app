import { claimSignedOff } from "./trust/claims";

/**
 * Lines the outside check asked the privacy notice to add before the full launch (roll-46 Q06, 28 December 2026).
 * Each one shows only once its own claim is approved. tests/gate/launch-ready.ts keeps the launch shut until they all are.
 */
export const NOTICE_ADDITIONS = {
  app: {
    id: "CLM-1227-043",
    lines: [
      "If you use the KeepWise app.",
      "The KeepWise app on iPhone and Android shows this website and a few pages of its own, so everything in this notice applies there too. The app also keeps a few things on your phone: your reminder and lock choices, which family course session to go back to, and whether a household plan is saved for use without a connection. While you’re signed in, it keeps a scrambled mark for your account, so it can notice if your sign-in ends or a different adult signs in. The mark doesn’t show your email address, and it can’t be used to sign in. The app removes it when you sign out, or when it notices your sign-in has ended. The random code used to make the mark stays until you delete the app or clear its storage on Android. On Android the app also keeps the folder you chose for saved files and a random code that shows a reminder really came from the app. It doesn’t send these to us.",
    ],
  },
  appReminders: {
    id: "CLM-1227-044",
    lines: ["If you turn on check-in reminders in the app, your phone keeps your choice and the dates, and shows the reminders itself. They don’t say anything about your family or your plan, but anyone who can see your phone’s notifications may see them. A KeepWise widget can show how many days are left until the next one, and anyone who can see your Home Screen can see it."],
  },
  appLock: {
    id: "CLM-1227-045",
    lines: ["The app can ask for your face, fingerprint or phone passcode before it opens your household pages. Your phone checks these and tells the app whether the check worked. On Android it may also tell the app which kind of check you used. We never receive your face, fingerprint or passcode."],
  },
  appRemoval: {
    id: "CLM-1227-046",
    lines: ["Deleting the app removes its own stored information from that phone. Files you saved outside the app and copies in your phone’s backups may remain."],
  },
  appAccount: {
    id: "CLM-1227-058",
    lines: ["When you sign out in the app, its lock goes back on. The app also forgets which course session to go back to, whether a plan is saved and any folder you chose. If your sign-in runs out while the app is closed, the lock goes back on and the app forgets these things when it next detects that your sign-in has ended. On iPhone, this may have to wait until the website responds. Until then, your previous settings may remain. Your reminders stay until you turn them off in the app, delete the app or clear its storage on Android, even if you delete your account. Deleting the app doesn’t delete your KeepWise account."],
  },
  applePays: {
    id: "CLM-1227-047",
    lines: [
      "Apple takes the payment and handles Apple refund requests. Apple tells us about changes to your subscription, and we check its current status regularly. If you restore a purchase, we receive Apple’s signed details of subscriptions you are currently entitled to and check them with Apple again.",
      "When Apple’s reviewers test a purchase, the app may send us Apple’s signed record of the app download, including an identifier linked to their Apple Account and this app. We use it to check that the purchase is a test. Our legal basis is our legitimate interest in preventing mistaken purchases. We use this record only while answering that request and don’t keep it.",
    ],
  },
  appleWaiting: {
    id: "CLM-1227-065",
    lines: ["If a purchase in our iPhone app needs another step before it can finish, such as approval from someone in your Apple family group, the phone keeps a note of the membership you chose, when you asked and two codes that stand for your account. The note holds no name or email address. We use it to avoid offering you the same purchase again while you wait. It counts for 24 hours. The app deletes the note when it receives the matching purchase or when it next checks after 24 hours. If Apple sends a purchase without an account code, the waiting notes stay until a matching purchase arrives or the app next checks after 24 hours. Signing out doesn’t delete it."],
  },
  appleHandles: {
    id: "CLM-1227-048",
    lines: ["Apple takes payments made in our iPhone app. Apple decides how it uses the information it collects, under its own privacy policy. It does this for itself, not on our behalf."],
  },
  appleRecords: {
    id: "CLM-1227-049",
    lines: ["This is about payments made to us through Stripe. What we keep about payments made through Apple is set out above, under “What we get from Apple”."],
  },
  appleEmails: {
    id: "CLM-1227-050",
    lines: ["If you pay through Apple, Apple sends its own receipts and messages about your subscription. We don’t send renewal reminders for payments you make through Apple."],
  },
  sharingLater: {
    id: "CLM-1227-051",
    lines: ["Adults approved later, even by someone else, can also see and change everything in the shared plan."],
  },
  sharingLinks: {
    id: "CLM-1227-052",
    lines: ["This means we hold a record of which adults are linked to each other in a household, who made an invitation, who is waiting and who is approved."],
  },
  sharingChild: {
    id: "CLM-1227-053",
    lines: ["If an adult shares your family’s plan, other adults they approve can see what it says about you, such as your phone times and apps. Those adults can invite other people too. We can’t read the plan."],
  },
  deleteNow: {
    id: "CLM-1227-054",
    lines: ["If you pay us through Stripe, you can choose to end your running membership and permanently delete your account now. You lose any time you have left, and the deletion page tells you about refunds first. After your membership ends, you can return to finish deletion straight away. If you don’t return, we normally delete your account within a day of Stripe confirming your membership has ended. It can take longer if a payment or refund is still being settled. Or you can choose to have your account deleted when the time you’ve paid for ends. In other cases, including if you pay through Apple or have a gift or a free year, your access ends when you confirm deletion and you lose any time you have left."],
  },
  deleteApple: {
    id: "CLM-1227-055",
    lines: ["Deleting your account doesn’t cancel a subscription you pay for through Apple. Cancel that with Apple as well."],
  },
  fetchedAgain: {
    id: "CLM-1227-056",
    lines: ["If a page was made for a different account, this tab notes the time it fetched a fresh one, so it doesn’t keep reloading. The note goes when the tab closes."],
  },
  happenedCodes: {
    id: "CLM-1227-057",
    lines: ["Each record in Something’s happened also holds random codes: one for the record, one for its latest change and one for each plan in it. They say nothing about who it is about."],
  },
  /**
   * First on /terms: what someone who pays Apple needs, in one place. The purchase screen links here for the full information,
   * so app/terms/page.tsx shows its summary lines underneath.
   */
  termsApple: {
    id: "CLM-1227-059",
    lines: [
      "If you pay through Apple, Apple takes your payments, renews your membership, tells you about price rises and sends the renewal reminders. We don’t send renewal reminders for those payments. Cancel automatic renewal in your Apple subscription settings. Ask Apple for a refund of a payment it took. If your claim concerns our service or our promises in sections 11, 12 or 13, you can also contact us directly using the details in section 1. We remain responsible for honouring those promises and your legal rights against us, including if Apple declines your request. These parts of the terms are only for memberships bought on keepwise.uk: “Payment and commitment” and “Renewal” just below, sections 4, 5 and 6 (including our own 14-day refund promise), the purchase, renewal, cancellation, refund and failed-payment emails in section 7, and the billing dates at the end. The rest of these terms still apply to you. Nothing here takes away your legal rights, whether against us or Apple.",
      "Your membership opens when we have verified your Apple purchase and linked it to your KeepWise account. If confirmation is delayed, you do not need to buy again. Contact us using the details in section 1 if you need help.",
      "Your initial cancellation period begins when you subscribe and normally ends at the end of the 14th day afterwards. Apple also gives you 14 days from the date on your receipt to withdraw. On the yearly plan, a new cancellation period begins on each yearly renewal day and normally ends at the end of the 14th day afterwards. These periods can be longer if the required information or notice is late. Withdrawing ends your subscription. Cancelling automatic renewal alone lets you use the remaining time you have paid for, and doesn’t ask for a refund.",
      "To withdraw, open Purchase History in your Apple Account, select your subscription and choose “Withdraw Transaction”. On Apple’s website, select the subscription, then tap Next and Confirm. Or tell Apple clearly that you want to withdraw. If you withdraw within 14 days of first subscribing, Apple refunds the payment in full. After a yearly renewal it can keep back an amount for the service you have already had.",
    ],
  },
  /** Only while the website keeps guides to read offline (lib/pwa/config.ts). app/kw-offline.js leaves the sensitive ones out. */
  offlineGuides: {
    id: "CLM-1227-066",
    lines: ["So that you can read them with no connection, this browser keeps copies of the free guides you open and our list of guides. Our app keeps the course session you’re on and the next one instead. The copies hold nothing you’ve told us, but someone who checks this device could see which guides you opened. We don’t keep copies of our guides about bullying, sexual pictures and AI companions. Signing out or deleting your account in this browser deletes the copies. Otherwise they stay until we replace them or you clear them in this browser’s site-data settings. Your browser may also remove them automatically."],
  },
  sharingRecovery: {
    id: "CLM-1227-060",
    lines: ["If your household has a recovery code, we also keep when the current one was made and which account made it. Every approved adult sees the date, and whether they or another adult made it. Any of them can make a new code, and then the old one stops working. We delete this record with the code. If the account that made the code is deleted, we no longer hold who made it."],
  },
  /** The adult's contract can't be the reason for using a child's details (roll-67 Q02 J01-15). */
  sharingBasis: {
    id: "CLM-1227-072",
    lines: ["A shared plan can also say things about a child. Our legal basis for holding the locked copy of those is legitimate interests: the adults who look after a child need to agree the same rules. We weighed this against the child’s own interests. You or the child can object."],
  },
  sharingInvites: {
    id: "CLM-1227-061",
    lines: ["The browser that invites someone makes the invitation code. We receive the code itself only when someone uses the invitation, and we don’t keep it."],
  },
  sharingPage: {
    id: "CLM-1227-062",
    lines: ["Your plan is locked by the KeepWise page your browser loads from us, so you are trusting that page as well as the lock."],
  },
  appleReference: {
    id: "CLM-1227-069",
    lines: ["We have a legitimate interest in keeping this coded reference, so that one Apple subscription can’t be used for two households."],
  },
  appleItself: {
    id: "CLM-1227-070",
    lines: ["This doesn’t cover what Apple does for itself with payments made in our iPhone app."],
  },
  /** Beside each part of /terms that doesn't apply to somebody who pays Apple (Astra roll-112 Q01 J01-6, Q05 J01-6). */
  termsDirect: {
    id: "CLM-1227-075",
    lines: ["This part is only for memberships bought on keepwise.uk. If you pay through Apple, read the Apple part at the start of these terms instead."],
  },
  /** Apple asks for this (5.1.1(i)). Only once every agreement has been checked (lib/privacy-verification.ts; roll-112 Q04 J01-5). */
  equalProtection: {
    id: "CLM-1227-076",
    lines: ["Our agreements with these companies require them to give your information the same or equal protection as this notice describes."],
  },
  /** The stores count a country worked out from an internet address as location (roll-112 Q04 J01-6). */
  hostCountry: {
    id: "CLM-1227-077",
    lines: ["Cloudflare can work out from your internet address which country you are probably in, and its security records can show us that country."],
  },
  /** Sent only once both its own words and the screen's are approved (lib/billing/deletion-email.ts). */
  deletedEmail: {
    id: "CLM-1227-074",
    lines: ["If our clean-up finishes a deletion you asked for, or deletes your account under the time limits below, we normally send you one confirmation email. We don’t send it if our email provider has blocked messages to your address, or if our support team deletes the account by hand."],
  },
  /** Kept in the database, so it isn't the count in working memory (lib/auth/attempts.ts, kwl_r113_signin.sql). */
  signInCounts: {
    id: "CLM-1227-079",
    lines: ["To stop misuse of sign-in, we also count how often a code is tried and a sign-in email is asked for, by email address and by internet address. Our database keeps the counts under coded versions of these, not the addresses themselves. Each count lasts up to an hour. One total for the whole site, which isn’t linked to anyone, lasts up to a day. We remove old counts in batches, when someone signs in and in our regular clean-up. Our legal basis is our legitimate interest in keeping accounts secure."],
  },
  /** Support's pause on the clean-up (kwe_safety_holds in kwe_r113_fixes.sql). */
  safetyHold: {
    id: "CLM-1227-080",
    lines: ["We can pause the automatic deletion of an account while we check who is asking us for something, or when emails to it may be read by someone they could put at risk. While it is paused we keep a case number, the account’s own reference and a date to look at it again. We remove these when the pause ends, or in our regular clean-up once the account and any work linked to it are gone. You can still delete your own account. Our legal basis is our legitimate interest in preventing harm and mistaken deletions."],
  },
  /** kws_disputes in kws_r113_buying.sql, and recordDispute in lib/billing/subscription-events.ts. */
  disputes: {
    id: "CLM-1227-081",
    lines: ["If your bank asks about a payment or takes it back, Stripe tells us. We switch off that membership’s renewal. We keep the references of the dispute and the payment, the amount and how it ended with our payment records."],
  },
  /** The place held at our end while Apple waits for approval (kwa_wait in kwa_r113_fixes.sql). The phone's own note is appleWaiting. */
  appleHold: {
    id: "CLM-1227-082",
    lines: ["When you start a purchase in our iPhone app, we also keep the membership you chose, when you started, a random code for that purchase and a time limit, so you don’t pay twice. The limit is 26 hours, and starts again when you retry the same purchase or each time we hear that it is still waiting. We remove this waiting record when Apple confirms a running subscription for that membership and we find a payment for your account that was made since you started and hasn’t been refunded. We also try to remove it when you cancel the purchase or the app reports that it stopped before Apple’s payment screen opened, unless an earlier try may have gone through. Otherwise our regular clean-up removes it once the time has passed and we have checked with Apple for a payment we may have missed. We keep it longer while we can’t finish that check, or while support is looking into an Apple payment that could be yours."],
  },
  /** /terms while sharing is off, without naming a feature nobody can use yet (Astra roll-117 Q05 J01-7). Until it's approved, CLM-028 stays. */
  termsHolder: {
    id: "CLM-1227-083",
    lines: ["Only the adult who holds the membership can sign in to the library using it. For a gift, that’s the adult who redeems the code. Other adults need their own access."],
  },
} as const;

/** The lines of one addition once its claim is approved, and nothing before. */
export const addition = (name: keyof typeof NOTICE_ADDITIONS): readonly string[] =>
  claimSignedOff(NOTICE_ADDITIONS[name].id) ? NOTICE_ADDITIONS[name].lines : [];
