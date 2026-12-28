/**
 * First-phone facts (KW-A2). Plain data, transcribed and paraphrased from ONE source:
 * docs/launch/research/first-phone-facts-2026-11-11.md (checked against Apple's and Google's live pages
 * on 11 Nov 2026). Nothing here comes from memory, from the July walkthrough or from content/platforms.
 *
 * Rules for editing this file:
 *  - Every statement about a phone, a setting, a menu path or an app's age rule comes from a CONFIRMED
 *    entry in that file. The comment beside each line names the entry (for example `// A3, B2-iPhone`).
 *  - Where the file says UNVERIFIED, or the maker's own pages disagree, the text goes in `notSaid` (or
 *    states both versions) with the maker's link, and gives no instruction of ours.
 *  - Where the fact file records nothing (no check, no earlier route, no help page), the text says so
 *    ("the Apple pages checked give no ...") and never fills the gap.
 *  - "Read-first 1/3" are the numbered points at the top of the fact file; "July list" is its
 *    statement-by-statement section; "Could-not-verify n" is its closing list.
 *  - `minutes` are our own rough estimates, except B1-Android (A22). They are not the makers' figures.
 *  - The two household-habit steps (check apps together, where the phone charges) are not phone
 *    settings. They carry the link of the phone setting they go with and say so.
 */
import type { AppId, ChildPhone, ParentPhone } from "./choices";

export const LAST_CHECKED = "2026-11-11";

export interface SourceLink {
  label: string;
  url: string;
}

/** What the maker's own pages do not say (UNVERIFIED in the fact file). Always shown with the maker's link. */
export interface NotSaid {
  text: string;
  link: SourceLink;
}

export interface Pairing {
  id: `${ParentPhone}-${ChildPhone}`;
  parentPhone: ParentPhone;
  childPhone: ChildPhone;
  title: string;
  /** Where the settings are changed from. */
  where: string[];
  /** What the parent can do. */
  can: string[];
  /** What the parent cannot do, and the limits the makers state. */
  cannot: string[];
  notSaid: NotSaid[];
  /** Shown above the steps when they are written for a device this parent does not have. */
  stepsNote: string | null;
  source: string;
  otherSources: string[];
  lastChecked: string;
}

export interface Step {
  id: string;
  title: string;
  whatItIsFor: string;
  /** Public question the check can answer, or null when the source gives no check. */
  checkQuestion: string | null;
  /** The check is run on the parent's own Apple device (assemble.ts hides it for a parent not on an iPhone). */
  checkOnParentAppleDevice?: true;
  /** Set by assemblePlan only: this plan shows no check line for the step. */
  checkHidden?: true;
  /** Members only (KW-A3). On iPhone the version 27 names and route come first, then one "On older iPhone software:" line. */
  how: string[];
  /** Members only (KW-A3). */
  limit: string[];
  /** Members only (KW-A3). */
  check: string;
  /** The maker's page(s) for "my screen looks different". */
  help: SourceLink[];
  minutes: number;
  source: string;
  otherSources: string[];
  lastChecked: string;
}

export interface AppFact {
  id: AppId;
  name: string;
  /** The maker's stated minimum age; null where the fact file records none. */
  minAge: number | null;
  /** The age rule as the maker states it. */
  ageLine: string;
  /** Any stated condition. */
  conditions: string[];
  /** The maker's page(s) for parents. */
  parentPages: SourceLink[];
  /** What the maker says its parent tool does. */
  parentNote: string;
  notSaid: NotSaid | null;
  source: string;
  otherSources: string[];
  lastChecked: string;
}

/* ------------------------------------------------------------------------------------------------
 * PAIRINGS: parent phone × child phone (Part A)
 * ---------------------------------------------------------------------------------------------- */

// A16
const ANDROID_17_ON_DEVICE =
  "If your child's phone has the latest update for Android 17 or later and has no additional profiles, such as a work profile or Private Space, a parent can set controls on the phone itself, locked by a PIN: Settings > Parental controls > Set up parental controls PIN. In the UK, a child under 13 still needs a parent to manage their Google Account.";
// A13
const FAMILY_LINK_IN_A_BROWSER =
  "Some settings can be managed in a web browser at familylink.google.com. Google's FAQ says nearly all settings can be managed there. Its getting-started page says only some can, and that the app is needed to find the child's device or to manage screen time and apps remotely.";
// A14 limit, B1-Android limit
const FAMILY_LINK_CANNOT_SUPERVISE =
  "Family Link cannot supervise iPhones, iPads or computers other than Chromebooks and Googlebooks. School (Workspace for Education) accounts cannot be managed.";
// A14 limit, A22
const SAME_COUNTRY = "Parent and child must live in the same country.";
// A15
const GOOGLE_PARENT_CANNOT =
  "Family Link doesn't let you watch your child's screen remotely or listen to calls. If you both chose to add supervision once your child was old enough to manage their own Google Account, Family Link won't show you their past searches, Chrome history, YouTube watch history, emails, messages or password, or let you reset their password or set a new phone screen lock. If your child is under 13 and you've given consent for them to keep using their existing Google Account, you can change their password and access the account. Google emails them and signs them out.";
// A15 limit (checked again 27 Dec 2026)
const GOOGLE_PASSWORD_RESET =
  "For an account you created for a child under 13, a separate Google page says you can reset the child's password. That signs them out, and supervision stops working until they sign in again. It also turns off 2-Step Verification, so turn that back on afterwards.";
// A10 (checked again 27 Dec 2026)
const GOOGLE_APPROVAL_GAPS =
  "Purchase approvals only cover Google Play's own billing. Updates, earlier downloads and Family Library items do not need approval.";

// A2 (checked again 27 Dec 2026)
const NO_APPLE_DEVICE =
  "Most of Apple's instructions are for a parent using their own iPhone, iPad or Mac. If you have no Apple device, Apple says you can still create a Child Account directly on your child's iPhone. It also says to set a Screen Time passcode your child does not know.";
/** The route Apple documents for a parent without their own iPhone, iPad or Mac. */
const IPHONE_ON_CHILD_PHONE = {
  where: [
    // A3
    "The other route Apple documents is to set Screen Time on your child's iPhone itself, locked with a Screen Time passcode.",
    // A3 (path, on the child's iPhone, iOS 27)
    "On the child's iPhone: Settings > Screen Time, then Screen Time Schedule, Time Allowances, or Manage Screen Time > Turn On App & Website Activity.",
    // A3
    "Content: Settings > Screen Time > Apps & Websites for web and app content, and Content & Privacy Restrictions for films, music and books.",
    // A3
    "Lock, if Family Sharing is not managing your child's account: Settings > Screen Time > Passcode & Management > Lock Screen Time Settings, then enter a four-digit passcode twice. If it is, set the passcode on the parent's device instead.",
    // A3 (the path is the iOS 27 one), B4-iPhone limit (earlier names)
    "These menu names are the version 27 ones. On older iPhone software the names are Downtime and App Limits.",
  ],
  can: [
    // A3
    "Add a Screen Time Passcode Recovery: an Apple Account that can reset the passcode. Use one you control, not your child's. Apple advises this when the passcode is set on the phone itself.",
    // A4
    "Set up a new iPhone without a second device, using the Set Up Without Another Device option.",
    // A5 (needs the child to have an account; for a child under 13 that means the family group in the first limit below)
    "If your child has their own Apple Account, the date of birth can be edited by signing in to that account at account.apple.com.",
  ],
  cannot: [
    // A4
    "In the UK a child under 13 cannot have an Apple Account without a parent's help and consent, and must be in a Family Sharing group. The organiser must be an adult.",
    // A5 (checked again 27 Dec 2026)
    "Changing the date of birth to an age under 13 needs a Family Sharing group and the organiser's approval.",
    // A4
    "If you choose a child age range at set-up, the phone works straight away with age-appropriate defaults. To download apps or change parental controls, you have to finish creating a Child Account and add it to a family group. That can be started on the child's iPhone at Settings > Connect to Family.",
    // A6 limit
    "Turning Ask to Buy on is only described from a parent's iPhone, iPad or Mac, and it needs the family group.",
    // A6, A6 limit. Conditional because of A8 (UNVERIFIED): Apple does not say this works without a family group.
    "Where a family group is set up, Apple says a parent who is with the child can approve a request on the child's phone: for an app, open it in the App Store, tap Approve and enter the parent's Apple Account password; for a website or more time, enter the Screen Time passcode.",
    // A5 ("a family member's" device: it rests on the family group)
    "Where a family group is set up, Find Devices on iCloud.com can look for a family member's missing device. It only shows where the device is if it was already sharing its location.",
    // A3 limit
    "If Family Sharing is managing your child's account, the Screen Time passcode has to be set and reset on the parent's device, not the child's.",
    // A3 limit
    "Apple's pages for setting Screen Time on the phone itself are written for an adult's own phone, and send parents to its family guide.",
    // A5 limit
    "The Apple pages checked describe no website for Screen Time, Ask to Buy or creating a Child Account.",
  ],
  notSaid: [
    {
      // A7 (UNVERIFIED)
      text: "Apple explains how to start a family group on Android with an Apple Music family subscription. Its instructions do not explain how to manage a child's Screen Time from Android. Apple's steps for finishing Connect to Family on the child's iPhone use a parent's device. If you get stuck there, ask Apple Support.",
      link: { label: "Apple's page on setting up a family group", url: "https://support.apple.com/en-gb/108380" },
    },
    {
      // A8 (UNVERIFIED)
      text: "Apple's pages do not say whether Ask to Buy, Ask to Browse or Allowed Contacts can be used without a family group. Every Apple page for those three starts from the parent's device and a family group.",
      link: { label: "Apple's page on Screen Time on the phone itself", url: "https://support.apple.com/en-gb/guide/iphone/iphbfa595995/ios" },
    },
    {
      // A4 limit (the earlier-software statement, with the earlier-software page A4 lists)
      text: "Apple's guide for the earlier software says a phone for a child aged 12 or under needs to be connected to a parent or guardian's device.",
      link: { label: "Apple's guide page for the earlier software", url: "https://support.apple.com/en-gb/guide/iphone/iphfd0b65920/26/ios/26" },
    },
    {
      // A4 limit, Could-not-verify 3
      text: "Apple's version 27 guide does not repeat or withdraw that statement about a child aged 12 or under.",
      link: { label: "Apple's guide page", url: "https://support.apple.com/en-gb/guide/child-safety/grzxvj0yrbnm/web" },
    },
  ] as NotSaid[],
  stepsNote:
    // A2, A3
    "The steps below follow Apple's instructions, which are written for a parent's own iPhone, iPad or Mac. Without one of those, the route Apple documents is on your child's iPhone itself, as set out above.",
  otherSources: [
    "https://support.apple.com/en-gb/102617", // A2
    "https://support.apple.com/en-gb/118308", // A2
    "https://support.apple.com/en-gb/guide/child-safety/jrzvk3ml3unm/web", // A3
    "https://support.apple.com/en-gb/guide/iphone/iphbfa595995/ios", // A3
    "https://support.apple.com/en-gb/guide/iphone/iph272b4c4bd/ios", // A3
    "https://support.apple.com/en-gb/126788", // A4
    "https://support.apple.com/en-gb/108380", // A4
    "https://support.apple.com/en-gb/guide/child-safety/grzxvj0yrbnm/web", // A4
    "https://support.apple.com/en-gb/guide/iphone/iphfd0b65920/26/ios/26", // A4
    "https://support.apple.com/en-gb/102473", // A5
    "https://support.apple.com/en-gb/guide/iphone/iph6231f621a/ios", // A5
    "https://support.apple.com/en-gb/guide/child-safety/dq4vly6fq1je/web", // A6
    "https://support.apple.com/en-gb/105055", // A6
    "https://support.apple.com/en-gb/127512", // A6
  ],
};

export const pairings: Pairing[] = [
  {
    id: "iphone-iphone",
    parentPhone: "iphone",
    childPhone: "iphone",
    title: "Your iPhone, your child's iPhone",
    where: [
      // A1
      "You set up and change most things from your own iPhone, at Settings > Family > [child's name]. The settings sync to your child's phone. A few steps need your child's phone or their approval.",
      // A1
      "This needs Family Sharing set up, and your child's own Child Account in the family group.",
    ],
    can: [
      // A1
      "Set a schedule and time allowances, and choose apps and people that are always allowed.",
      // A1
      "Approve most new downloads and purchases, and new websites in Safari and other supported browsers. Requests arrive in Messages, so the approving adult has to be in your child's contacts.",
      // A1
      "Allow or block named apps and websites, and set age ratings for content.",
      // A1
      "Make sure Contacts is turned on in iCloud on your child's device. Choose who your child can call and message in Phone, FaceTime and Messages, and check that Communication Safety is on. Managing their contacts also needs their approval on their own device.",
      // A1
      "Lock the Screen Time settings with a passcode your child does not know.",
      // A1
      "See activity, pause the phone, or allow unlimited use for a while. Apps and people you always allow can still work.",
    ],
    cannot: [
      // Read-first 1, A1 limit
      "Apple says every device in your Family Sharing group needs version 27 before its newest controls appear. Until then you see the earlier Screen Time, with its old names (Downtime, App Limits), and you may need to change settings on your child's own device using the Screen Time passcode. If Settings > Family offers Get Started, follow it and choose Upgrade Now.",
      // A6 (checked again 27 Dec 2026)
      "Ask to Buy skips updates and re-downloads of your child's own purchases. Shared apps can still need approval, and age limits still apply.",
      // A1 (checked again 27 Dec 2026)
      "The call and message limits do not cover every app. Check WhatsApp, games and other apps separately.",
      // A1 limit
      "Not every control exists on every Apple device.",
      // A1 limit
      "Some controls are on by default by age and region and cannot be removed.",
      // A1 limit
      "Apple says parents can't read a child's messages or listen to their conversations with these controls.",
    ],
    notSaid: [],
    stepsNote: null,
    source: "https://support.apple.com/en-gb/108806", // A1
    otherSources: [
      "https://support.apple.com/en-gb/guide/child-safety/m03gpzj5tk26/web", // A1
      "https://support.apple.com/en-gb/guide/child-safety/k6zl0kw9zbgr/web", // Read-first 1
      "https://support.apple.com/en-gb/guide/child-safety/jrzvk3ml3unm/web", // Read-first 1
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-iphone",
    parentPhone: "android",
    childPhone: "iphone",
    title: "Your Android phone, your child's iPhone",
    where: [
      // A2
      NO_APPLE_DEVICE,
      // A2
      "No Apple page we read describes an Android app for parents.",
      ...IPHONE_ON_CHILD_PHONE.where,
    ],
    can: IPHONE_ON_CHILD_PHONE.can,
    cannot: IPHONE_ON_CHILD_PHONE.cannot,
    notSaid: [
      ...IPHONE_ON_CHILD_PHONE.notSaid,
      {
        // B7-iPhone (Android parent) (UNVERIFIED), A5
        text: "Apple's pages do not describe following a child's location from an Android phone. The only route outside an app that Apple mentions is Find Devices on iCloud.com, described for finding a missing device.",
        link: { label: "Apple's page on locating a family member's device", url: "https://support.apple.com/en-gb/guide/iphone/iph6231f621a/ios" },
      },
    ],
    stepsNote: IPHONE_ON_CHILD_PHONE.stepsNote,
    source: "https://support.apple.com/en-gb/108806", // A2, A3
    otherSources: IPHONE_ON_CHILD_PHONE.otherSources,
    lastChecked: LAST_CHECKED,
  },
  {
    id: "none-iphone",
    parentPhone: "none",
    childPhone: "iphone",
    title: "No smartphone of your own, your child's iPhone",
    where: [
      // A2
      NO_APPLE_DEVICE,
      ...IPHONE_ON_CHILD_PHONE.where,
    ],
    can: IPHONE_ON_CHILD_PHONE.can,
    cannot: IPHONE_ON_CHILD_PHONE.cannot,
    notSaid: IPHONE_ON_CHILD_PHONE.notSaid,
    stepsNote: IPHONE_ON_CHILD_PHONE.stepsNote,
    source: "https://support.apple.com/en-gb/108806", // A2, A3
    otherSources: IPHONE_ON_CHILD_PHONE.otherSources,
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-android",
    parentPhone: "iphone",
    childPhone: "android",
    title: "Your iPhone, your child's Android phone",
    where: [
      // A9
      "You use Google's Family Link app on your iPhone. Parents on iPhone or iPad get it from the App Store.",
      // A10
      "Google's steps for screen time, schedules, app blocking, Google Play, Chrome, Search and location are mostly written for the Family Link app. Where Google gives separate iPhone steps, such as for location, follow those.",
    ],
    can: [
      // A10
      "Set purchase approvals from your iPhone: Family Link > select child > Controls > Google Play > Purchases & download approvals > Require approval for.",
      // A10 limit
      "Approve requests for free content in the app, at Family Link > Notifications.",
      FAMILY_LINK_IN_A_BROWSER, // A13
      ANDROID_17_ON_DEVICE, // A16
    ],
    cannot: [
      // A10 limit, B3-Android limit
      "On an iPhone you can only approve a request for paid content on your child's phone itself.",
      GOOGLE_APPROVAL_GAPS, // A10
      FAMILY_LINK_CANNOT_SUPERVISE, // A14 limit, B1-Android limit
      SAME_COUNTRY, // A14 limit, A22
      GOOGLE_PARENT_CANNOT, // A15
      GOOGLE_PASSWORD_RESET, // A15 limit
    ],
    notSaid: [
      {
        // A11 (UNVERIFIED: Google's pages conflict)
        text: "The App Store says the Family Link app needs iOS 17 or later. Google's getting-started page says iOS 16 or later, and other Google pages name older versions.",
        link: { label: "Google's getting-started page for Family Link", url: "https://support.google.com/families/answer/7101025?hl=en-GB" },
      },
      {
        // A12 (UNVERIFIED)
        text: "Google's page on contacts, calls and texts gives its steps for a parent's Android device. It does not say whether the iPhone app can do the same.",
        link: { label: "Google's page on contacts, calls and texts", url: "https://support.google.com/families/answer/15843584?hl=en-GB" },
      },
    ],
    stepsNote: null,
    source: "https://support.google.com/families/answer/7101025?hl=en-GB", // A9
    otherSources: [
      "https://support.google.com/families/answer/9055704?hl=en-GB", // A9, A15
      "https://support.google.com/families/answer/7039872?hl=en-GB&co=GENIE.Platform%3DiOS", // A10
      "https://support.google.com/families/answer/7103413?hl=en-GB", // A10
      "https://families.google/familylink/faq/", // A13
      "https://support.google.com/android/answer/16766047?hl=en-GB", // A16
      "https://support.google.com/families/answer/7158477?hl=en-GB", // A14
      "https://support.google.com/families/answer/9116646?hl=en-GB", // A14
      "https://support.google.com/families/answer/7103262?hl=en-GB", // A15 limit
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-android",
    parentPhone: "android",
    childPhone: "android",
    title: "Your Android phone, your child's Android phone",
    where: [
      // A14
      "You manage most settings in Google's Family Link app on your own phone. Some set-up steps and approvals happen on your child's phone. Select your child at the top left, then use the Screen time, Controls and Location tabs.",
      // A14
      "Purchase approvals can also be set in the Google Play app: profile picture > Settings > Family > Manage family members > [name] > Purchase approvals.",
    ],
    can: [
      // A14
      "Change some account settings.",
      // A14
      "Approve or block most apps, and set app permissions. Apps the phone needs cannot be blocked.",
      // A14
      "Set daily limits, downtime and school time, and lock the phone. Each device has its own daily limit. On a locked Android phone with a calling plan, your child can answer calls and make emergency calls. Do not assume they can call you. Check together.",
      // A14
      "See the phone's location, once you have turned on location sharing. It can be late, or missing if the phone is off, offline or not used lately. Do not rely on it in an emergency.",
      // A14
      "Filter Google Play, Chrome and Search.",
      // A14
      "These apply on an Android phone signed in to your child's supervised Google Account. They do not cover other user profiles on the phone, so lock those with a PIN or password.",
      ANDROID_17_ON_DEVICE, // A16
    ],
    cannot: [
      GOOGLE_APPROVAL_GAPS, // A10
      FAMILY_LINK_CANNOT_SUPERVISE, // A14 limit
      SAME_COUNTRY, // A14 limit
      GOOGLE_PARENT_CANNOT, // A15
      GOOGLE_PASSWORD_RESET, // A15 limit
    ],
    notSaid: [],
    stepsNote: null,
    source: "https://support.google.com/families/answer/7101025?hl=en-GB", // A14
    otherSources: [
      "https://support.google.com/families/answer/7158477?hl=en-GB", // A14
      "https://support.google.com/families/answer/9116646?hl=en-GB", // A14
      "https://support.google.com/families/answer/9055704?hl=en-GB", // A15
      "https://support.google.com/families/answer/7103262?hl=en-GB", // A15 limit
      "https://support.google.com/android/answer/16766047?hl=en-GB", // A16
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "none-android",
    parentPhone: "none",
    childPhone: "android",
    title: "No smartphone of your own, your child's Android phone",
    where: [
      // Read-first 3, A16
      "On a phone with the latest update for Android 17 or later, you can set up parental controls in Settings and lock them with a PIN. You cannot turn them on if the phone has multiple profiles, such as a work profile or Private Space. They need no parent app and no parent phone. A child under 13 still needs a parent to manage their Google Account.",
      // A16
      "On the child's phone: Settings > Parental controls > Set up parental controls PIN.",
      // A16, A9
      "Google's fuller option is Family Link. To run the Family Link app, a parent needs an Android device, an iPhone or iPad, or a suitable Chromebook. Check the app store page first, as older devices may not run it.",
    ],
    can: [
      // A16
      "Set a PIN of at least four digits. Then set, on the phone itself: a daily limit, downtime, app limits, blocked apps, web content filters and app store filters.",
      // A16
      "Add a recovery account you control, then choose Verify recovery email if the phone shows it. It can reset a forgotten PIN.",
      // B4-Android (checked again 27 Dec 2026)
      "If you already supervise your child's Google Account, change the daily limit on their phone with your own sign-in or a parent access code.",
      // B1-Android, A22
      "Create a Google Account for a child under 13 on a brand-new Android phone: at the Google sign-in step tap Create account (or More options > For my child), enter your child's details, then sign in as the parent to give consent.",
      FAMILY_LINK_IN_A_BROWSER, // A13
    ],
    cannot: [
      // A16 limit
      "The on-device controls need Android 17 or later, and cannot be turned on if the phone has more than one profile.",
      // A16 limit
      "Forgetting the PIN with no recovery account means a factory reset, which deletes what is stored on the phone.",
      // A16 limit
      "Web filters only work in up-to-date versions of the Google app, Chrome, Android System WebView and other apps that support them. App store filters do not apply to apps already installed.",
      // A16
      "Google presents Family Link as the fuller option, with school time, location and the supported devices your child signs in to. It cannot supervise an iPhone or iPad.",
      // A22
      "Below 13, Google says a parent creates the child's Google Account and manages it with Family Link.",
    ],
    notSaid: [],
    stepsNote:
      // B1-Android to B7-Android (written for the Family Link app on the parent's phone); A16, A16 limit, A9, A13
      "The steps below are written for Google's Family Link app on a parent's phone. Without one, Google documents the phone's own controls on Android 17 or later, the Family Link app on a parent's iPad or suitable Chromebook, and some settings in a web browser, as set out above.",
    source: "https://support.google.com/android/answer/16766047?hl=en-GB", // A16
    otherSources: [
      "https://support.google.com/families/answer/7101025?hl=en-GB", // A9, A13
      "https://support.google.com/families/answer/9055704?hl=en-GB", // A9
      "https://families.google/familylink/faq/", // A13
      "https://support.google.com/families/answer/7103338?hl=en-GB", // B1-Android, A22
      "https://support.google.com/accounts/answer/1350409?hl=en-GB", // A22
    ],
    lastChecked: LAST_CHECKED,
  },
];

/* ------------------------------------------------------------------------------------------------
 * STEPS: B1 to B7 for each child phone, plus the three non-technical July steps
 * ---------------------------------------------------------------------------------------------- */

const EARLIER_LAYOUT = "Apple's page for the earlier layout";

const iphoneSteps: Step[] = [
  {
    id: "iphone-date-of-birth",
    title: "Use your child's real date of birth",
    // A19
    whatItIsFor: "Apple says the date of birth drives Family Sharing and age-appropriate settings.",
    how: [
      // A19
      "When you create the Child Account you enter your child's name and birthday. Apple tells parents to make sure the date is correct.",
      // A19
      "If your child's account has an adult birthday by mistake, correct it. Apple may then offer to turn it into a Child Account. The account can't be the family organiser or a parent or guardian, and may need to join a family group first.",
      // A19 and A5 record no earlier names or route for this step
      "On older iPhone software: you can check and correct the birthday in a web browser at account.apple.com.",
    ],
    limit: [
      // A19
      "Changing a birthday to an age under 13 needs the account to be in a family group, and the organiser to approve.",
    ],
    checkQuestion: null, // A19 and A5
    // A19 and A5 record no check; A5 (where the date is edited)
    check: "The Apple pages checked give no check for this step, but you can look for yourself. Sign in to account.apple.com with your child's account and choose Personal Information > Birthday. If the date is wrong, correct it and tap Save.",
    help: [{ label: "Apple's page on a child's date of birth", url: "https://support.apple.com/en-gb/102473" }], // A19, A5
    minutes: 2,
    source: "https://support.apple.com/en-gb/102617", // A19
    otherSources: ["https://support.apple.com/en-gb/102473", "https://support.apple.com/en-gb/124146"], // A19
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-family-group",
    title: "Set up the family group and switch on parental controls",
    // B1-iPhone
    whatItIsFor: "The family group is how a parent gets parental controls. The organiser, or an adult set as a parent or guardian, can manage them. Your child needs their own account, not a shared one.",
    how: [
      // B1-iPhone path (1)
      "On your own iPhone: Settings > [your name] > Family > Continue.",
      // B1-iPhone path (2)
      "If your child has no Apple Account: Settings > Family > Add Member button > Create Child Account > Continue. Enter your child's name and birthday.",
      // Checked again 27 Dec 2026
      "If your child already has an account, don't make a second one. Tap Add Member button > Invite Others. Then make sure they are signed in with that account on their iPhone.",
      // B1-iPhone path (3)
      "Open Settings > Family. If you see Get Started, tap it to find out which of the family's devices need updating. Until they are all updated, Apple says you manage the controls on your child's own device.",
      // Checked again 27 Dec 2026
      "Then Settings > Family > [child's name] > Screen Time, and follow the instructions. On version 27 this walks through content, contacts, schedule, school hours, time allowances and a passcode.",
      // Read-first 1, B1-iPhone troubleshooting (old-layout guide)
      "On older iPhone software: the controls use the earlier names Downtime and App Limits. If your screen shows the old layout, use Apple's iOS 26 Screen Time guide in the help links for this step.",
    ],
    limit: [
      // B1-iPhone limit
      "Up to five other family members. The organiser must be an adult. A person can be in only one family group.",
      // B1-iPhone limit
      "The new controls need version 27 on all the family's devices.",
      // B1-iPhone limit
      "Some settings cannot be turned off, depending on age and region.",
      // A17
      "In the UK a child under 13 needs a parent or guardian to create the account, with consent, and the account must sit in a Family Sharing group. A Child Account is required under 13 and available up to 18.",
      // A17
      "You may be asked to confirm you are an adult. In the UK you can use a credit card in your name, a passport, a driving licence, or a PASS-accredited proof-of-age card from CitizenCard, My ID Card, TOTUM or Young Scot. A selfie needs version 27.2 or later. Debit and gift cards are not accepted.",
    ],
    checkQuestion: "Has your child joined the family group, and do the settings you chose show on their iPhone?", // B1-iPhone
    checkOnParentAppleDevice: true,
    // B1-iPhone check
    check: "On your phone, open Settings > Family and tap your child's name. A name can show before an invitation is accepted, so check it isn't still waiting. Then on your child's iPhone, open Settings > Family > [their name]. The settings you chose should show there. If your child's name is missing, check they are signed in with their own account.",
    help: [
      // B1-iPhone troubleshooting
      { label: "Apple's page on which family devices still need updating", url: "https://support.apple.com/en-gb/guide/child-safety/jrzvk3ml3unm/web" },
      { label: EARLIER_LAYOUT, url: "https://support.apple.com/en-gb/guide/iphone/ipha200da319/26/ios/26" },
    ],
    minutes: 20,
    source: "https://support.apple.com/en-gb/108380", // B1-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/102617", // B1-iPhone, A17
      "https://support.apple.com/en-gb/108806", // B1-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/kmp239668ukx/web", // B1-iPhone
      "https://support.apple.com/en-gb/126788", // A17
      "https://support.apple.com/en-gb/105062", // A17
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-passcode",
    title: "Lock the settings with a Screen Time passcode",
    // B2-iPhone
    whatItIsFor: "The passcode must be entered before any Screen Time setting can be changed. It is separate from the code that unlocks the phone.",
    how: [
      // B2-iPhone path
      "On your own iPhone: Settings > Family > [child's name] > Passcode & Management > Lock Screen Time Settings. Enter a four-digit passcode twice.",
      // Checked again 27 Dec 2026
      "If you see Change Screen Time Passcode instead, a passcode is already set. Make sure you know it and your child doesn't. Go on to the check.",
      // B2-iPhone path
      "To stop your child changing other things: Settings > Family > [child's name] > Content & Privacy Restrictions > Allow Changes to Settings. Opening this page changes nothing. Tap each setting you want to lock and block changes to it.",
      // B2-iPhone
      "You can get a notification when the passcode is used on your child's device, and see when it was last used. Notifications can be turned off, and both devices need version 18.5 or later.",
      // B2-iPhone troubleshooting (old layout, iOS 26)
      "On older iPhone software: Settings > Screen Time > [family member] > Manage Screen Time > Lock Screen Time Settings.",
    ],
    limit: [
      // B2-iPhone
      "Your child can still look at their settings but needs the passcode to change them. If you think they know it, change it.",
      // B2-iPhone limit
      "It is only four digits. Apple suggests avoiding birthdays and patterns like 1234.",
      // B2-iPhone limit, Could-not-verify 16 (Apple's pages disagree: both versions stated)
      "With Family Sharing, set and reset the passcode on the organiser's or parent's own device. Apple's guide also describes setting it on the child's device.",
    ],
    checkQuestion: "Does the phone ask for a passcode before you can change a Screen Time setting?", // B2-iPhone
    // B2-iPhone check
    check: "On your child's phone open Settings > Screen Time and try to change a setting you chose. A passcode prompt should appear. Cancel it, and check the setting hasn't changed. On your phone, Passcode & Management shows when the passcode was last entered. Cancelling doesn't count as entering it.",
    help: [
      // B2-iPhone troubleshooting
      { label: "Apple's troubleshooting page for the Screen Time passcode", url: "https://support.apple.com/en-gb/102677" },
      { label: EARLIER_LAYOUT, url: "https://support.apple.com/en-gb/guide/iphone/iph272b4c4bd/26/ios/26" },
    ],
    minutes: 5,
    source: "https://support.apple.com/en-gb/126533", // B2-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/guide/child-safety/ty3v2rlzjie5/web", // B2-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/nzglr8yl0hwv/web", // B2-iPhone
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-approvals",
    title: "Require approval before app downloads and purchases",
    // B3-iPhone
    whatItIsFor: "With Ask to Buy on, a request comes to you when your child tries to get a new app (free ones included), make an in-app purchase through Apple or re-download a shared app. It does not cover anything paid for outside Apple's system.",
    how: [
      // B3-iPhone path
      "On your own iPhone: Settings > Family > [child's name] > Apps & Websites > Restrictions > Ask to Buy > turn on Require Purchase Approval.",
      // B3-iPhone path, Could-not-verify 16 (Apple prints two versions of the route)
      "If you see Ask to Buy directly under your child's name, open it there instead.",
      // B3-iPhone
      "You approve or decline on your iPhone, iPad, Mac or Apple Watch, or in person on your child's phone. Approved items download by themselves.",
      // B3-iPhone records no earlier names or route for this step
      "On older iPhone software: Settings > Family > [child's name] > Ask To Buy > Turn on Ask to Buy.",
    ],
    limit: [
      // B3-iPhone
      "It is on by default for under-13s.",
      // B3-iPhone
      "A request not answered within 24 hours has to be sent again.",
      // B3-iPhone limit
      "Apple says no request is sent when your child re-downloads their own earlier purchase or installs an update.",
      // B3-iPhone limit
      "You must be in your child's contacts and able to receive iMessages. Check this before you test.",
      // B3-iPhone limit
      "It works in the App Store and Apple's own stores such as Books. If an app or website takes payment outside Apple's system, no request reaches you.",
      // B3-iPhone limit, Could-not-verify 16 (Apple's pages disagree: both versions stated)
      "Don't rely on it to catch gift or redemption codes. Apple's pages disagree on whether a code sends a request. Ask your child to check with you before using one.",
    ],
    checkQuestion: "Does a request for a new free app reach you in Messages before the app installs?", // B3-iPhone
    checkOnParentAppleDevice: true,
    // B3-iPhone check
    check: "On your child's phone, choose a free app they have never had, within the age rating you allow. Tap Get, then Ask. A request should arrive in Messages on your device, and the app should not have installed. Decline it unless you have agreed to it together.",
    help: [
      // B3-iPhone troubleshooting
      { label: "Apple's troubleshooting page for Ask to Buy", url: "https://support.apple.com/en-gb/118233" },
      { label: "Apple's second troubleshooting page", url: "https://support.apple.com/en-gb/125399" },
    ],
    minutes: 5,
    source: "https://support.apple.com/en-gb/105055", // B3-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/105121", // B3-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/dq4vly6fq1je/web", // B3-iPhone
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-quiet-period",
    title: "Set a quiet period for night and homework",
    // B4-iPhone
    whatItIsFor: "Screen Time Schedule sets which kinds of app are available at which times of day. Outside those hours most apps and notifications are paused.",
    how: [
      // B4-iPhone path
      "On your own iPhone, open Settings > Family > [child's name].",
      // B4-iPhone path and says
      "Schedule: Screen Time Schedule > turn on Schedule > Add Schedule > choose days, then the start and end times. For homework, use Add Time Window: name it, set its times and choose which kinds of app are allowed. Check weekdays and weekends separately.",
      // B4-iPhone path and says
      "Time limits: Time Allowances > Add button. They set daily time for Entertainment, Games and Social Media, with age-based suggestions. Your child may see One More Minute, or ask you for more.",
      // B4-iPhone path and says
      "Exceptions: Always Allowed > Add Apps, Add People or Specific Contacts. FaceTime, Maps, Phone and Messages are there by default. Leave Phone and Messages in. Add the adults your child may need to reach, and any health or accessibility app they use.",
      // B4-iPhone
      "In guided set-up, a Pause During School Hours switch pauses entertainment, games and social media in school time.",
      // B4-iPhone
      "Your child can ask for more time, and you can grant 15 minutes, an hour or the day. You can also pause the phone at once.",
      // B4-iPhone limit (iOS 26 and earlier)
      "On older iPhone software: the names are Downtime, App Limits and Always Allowed. Keep Messages in Always Allowed. Without it, Apple says your child may not be able to message anyone during Downtime, including emergency numbers. In Downtime, turn on Block at Downtime, or your child can carry on using apps. It needs a Screen Time passcode. App Limits are separate, so set and test them too.",
    ],
    limit: [
      // B4-iPhone limit
      "Most apps are paused, not all.",
      // B4-iPhone limit
      "Needs version 27 across the family.",
    ],
    checkQuestion: "When the quiet period starts, do most apps pause while Always Allowed apps still open and your child can reach you?", // B4-iPhone
    // B4-iPhone check
    check: "Note the times you want to keep. On version 27, set the available hours to end a few minutes from now. On older iPhone software, set Downtime to start a few minutes from now. After that, most apps on your child's phone should be paused and the Always Allowed ones should still open. Check your child can still reach you. Ask them to send a request for more time, and check it arrives in Messages. Then put your real times back.",
    // B4-iPhone troubleshooting: no dedicated page found; the old-layout page is the one given
    help: [{ label: EARLIER_LAYOUT, url: "https://support.apple.com/en-gb/guide/iphone/iphb0c7313c9/26/ios/26" }],
    minutes: 10,
    source: "https://support.apple.com/en-gb/guide/child-safety/azgjjn208bw9/web", // B4-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/guide/child-safety/j103x81xtz4g/web", // B4-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/kmp239668ukx/web", // B4-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/new8r0p02h10/web", // B4-iPhone
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-content",
    title: "Set content restrictions for apps, web and search",
    // B5-iPhone
    whatItIsFor: "The website filter and age ratings limit what your child can open and download. Your child can ask for an exception to an age rating.",
    how: [
      // B5-iPhone path
      "On your own iPhone, open Settings > Family > [child's name].",
      // B5-iPhone path and says
      "Websites: Apps & Websites > Restrictions > Filtering (under Websites) > Approved Websites Only, Limit Adult Websites or Unrestricted. Approved Websites Only turns on Ask to Browse. In Safari and other supported browsers, your child must ask before opening a site that isn't already allowed. Apple allows some health and safety help websites by default. You can block an approved site later.",
      // B5-iPhone path
      "Apps: Apps & Websites > Restrictions for the age rating and Game Center. If you can't see installing, deleting and in-app purchases there, look under Apps & Websites > App Store. To block one app or site, add or select it under Apps & Websites and tap Block App or Block Website.",
      // B5-iPhone path
      "Films, music and books: Content & Privacy Restrictions > Content Restrictions, then set each type. Check other streaming apps separately.",
      // B5-iPhone path
      "Siri and AI features: Content & Privacy Restrictions > Siri. This includes whether Siri can answer from the web.",
      // B5-iPhone limit, B5-iPhone (search)
      "Search: SafeSearch is Google's filter and affects Google Search only. Apple's own control is the website filter.",
      // Read-first 1 (Ask to Browse is new in the iOS 27 guide), July list ("Content & Privacy Restrictions ... still right on iOS 26 and earlier")
      "On iOS 26 or 18, go to Settings > Screen Time > [child's name] > Content & Privacy Restrictions. Turn it on, then choose App Store, Media, Web, & Games > Web Content. On iOS 17, look for Store, Web, Siri & Game Center Content instead. Ask to Browse needs version 27.",
    ],
    limit: [
      // B5-iPhone
      "Apple says Approved Websites Only is the default for under-13s and Limit Adult Websites for older children. Look under Filtering to see which one is on.",
      // B5-iPhone limit
      "Ask to Browse works in Safari and other browser apps that support it, not every browser.",
      // B5-iPhone limit
      "A blocked app is hidden or dimmed, not deleted.",
      // B5-iPhone (search)
      "SafeSearch defaults to Filter when Google believes the user is under 18. It does nothing for other search engines or for websites themselves.",
      // B5-iPhone (search)
      "If your child signs in with a Google Account managed by Family Link, some Google Search and YouTube settings follow them onto an iPhone, but only while they are signed in. Don't rely on Family Link for screen time, location, app blocking or website filtering on an iPhone.",
      // A17
      "In the UK the web content filter and Communication Safety are switched on automatically for children and teens.",
    ],
    checkQuestion: "With Approved Websites Only on, does a site you haven't allowed ask for permission? Does an app above the age limit show a restriction message?", // B5-iPhone
    // B5-iPhone check ("Approved Websites Only" is the setting the first test relies on)
    check: "With Approved Websites Only chosen, open a harmless website in Safari that you haven't allowed. Your child taps Ask Permission, and the request should reach you. Decline it, and the site should stay closed. If you chose Limit Adult Websites, block a harmless website and check it won't open. Then try to get an app above the age rating: your child should see a message that restrictions are on.",
    help: [
      // B5-iPhone troubleshooting
      { label: "Apple's troubleshooting page for websites and apps", url: "https://support.apple.com/en-gb/127512" },
      { label: "Apple's second troubleshooting page", url: "https://support.apple.com/en-gb/125399" },
      { label: EARLIER_LAYOUT, url: "https://support.apple.com/en-gb/guide/iphone/iph3ff83f3b1/26/ios/26" },
    ],
    minutes: 10,
    source: "https://support.apple.com/en-gb/105121", // B5-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/guide/child-safety/jymj24zqwaek/web", // B5-iPhone
      "https://support.apple.com/en-gb/127512", // B5-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/ijpx5xj9vtx4/web", // B5-iPhone
      "https://support.google.com/websearch/answer/510?hl=en-GB", // B5-iPhone (search)
      "https://families.google/familylink/faq/", // B5-iPhone (search)
      "https://support.apple.com/en-gb/126788", // A17
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-contacts",
    title: "Choose who your child can contact",
    // B6-iPhone
    whatItIsFor: "You decide who your child can reach in Phone, Messages and FaceTime, and can require approval before your child talks to anyone new.",
    how: [
      // B6-iPhone path
      "On your own iPhone: Settings > Family > [child's name] > Allowed Contacts > During Screen Time. Before choosing Contacts Only, make sure your child can still get help without asking first. Add the trusted people they need to Contacts and Always Allowed. Check they can call a trusted adult even when the phone is paused. Choose Contacts Only if you want to approve new people first. Then set When Device Paused or Unavailable.",
      // Checked again 27 Dec 2026
      "Everyone lets strangers get in touch. Contacts & Groups with at Least One Contact lets your child join a group with people you haven't approved, as long as one person is in your child's contacts.",
      // B6-iPhone path
      "Turn on Manage [child's name] Contacts. Leave Allow Contact Editing off so your child must ask to add someone.",
      // B6-iPhone
      "With Contacts Only selected, Manage Contacts accepted by your child and Allow Contact Editing off, a new person's message stays hidden until a parent or guardian in the family group approves the contact. You can edit your child's contact list from your own phone.",
      // B6-iPhone path and says
      "Images: Settings > Family > [child's name] > Communication Safety. Check it is on. It can blur photos and videos it detects as nudity, gore or violence, and offers your child help. Gore and violence need version 27.",
      // Read-first 1, B6-iPhone troubleshooting (old layout: Communication Limits)
      "On older iPhone software: these contact controls are called Communication Limits.",
    ],
    limit: [
      // B6-iPhone limit
      "Apple's guide names Phone, Messages and FaceTime. Check who can contact your child in WhatsApp, games and other apps separately.",
      // Checked again 27 Dec 2026
      "Communication Safety won't catch everything. It does not check every app, and it does not check live FaceTime calls for gore or violence.",
      // B6-iPhone limit
      "Your child has to accept your request to manage contacts.",
      // B6-iPhone limit
      "It relies on your child's contacts being stored in iCloud.",
      // A18
      "Under 13, contact management is on by default. From 13 it becomes optional.",
    ],
    checkQuestion: "With approval required for new contacts, does a message from someone outside your child's contacts stay hidden until a parent or guardian approves?", // B6-iPhone
    checkOnParentAppleDevice: true,
    // B6-iPhone check
    check: "With Contacts Only on, ask an adult you both know and trust, who isn't in your child's contacts, to send a harmless message. Check that your child cannot read the message before a parent or guardian approves the contact. Ask your child to send you the request, and check it arrives. Then check someone you have approved can still reach them. If you chose Everyone, messages from strangers can get through.",
    // B6-iPhone troubleshooting: no dedicated page found; the old-layout page is the one given
    help: [
      { label: "Apple's page on approving new contacts", url: "https://support.apple.com/en-gb/149088" },
      { label: EARLIER_LAYOUT, url: "https://support.apple.com/en-gb/guide/iphone/iph4df1c0dad/26/ios/26" },
    ],
    minutes: 10,
    source: "https://support.apple.com/en-gb/guide/child-safety/gkz40jx9zf5r/web", // B6-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/105121", // B6-iPhone, A18
      "https://support.apple.com/en-gb/105069", // B6-iPhone
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-location",
    title: "Set location sharing and each app's location access",
    // B7-iPhone
    whatItIsFor: "The family organiser turns on family location sharing, which shares the organiser's own location. Each member then chooses whether to share theirs. Each app's access to location is set separately.",
    how: [
      // B7-iPhone path
      "Agree together who should see each person's location before you turn anything on.",
      // Checked again 27 Dec 2026
      "Family: on your own iPhone, Settings > Family > Location Sharing. This is your location, not your child's. Automatically Share Location also shares it with anyone who joins the family later.",
      // Checked again 27 Dec 2026
      "Your child's location: on your child's iPhone, Settings > Family > Location Sharing. Check who can see it.",
      // B7-iPhone path
      "Each app, on your child's phone: Settings > Privacy & Security > Location Services > [app]. Pick from the choices shown, such as Never or While Using the App. Some apps offer fewer. If there is a Precise Location switch, turn it off when a rough location is enough.",
      // B7-iPhone path
      "Once you have agreed the choices, to stop your child changing them: Settings > Family > [child's name] > Content & Privacy Restrictions > Allow Changes to Settings. Tap Location Services and Share My Location in turn, and block changes to each.",
      // B7-iPhone
      "Shared locations show in Find My and Messages. When automatic sharing is on for a child, the parents and guardians in the family group see the child's location, including any added later. Your child may also be sharing with others in Find My, Messages or other apps, so look there too.",
      // B7-iPhone records no earlier names or route for this step
      "On older iPhone software: see Apple's page for the route.",
    ],
    limit: [
      // B7-iPhone limit
      "Location Services must be on.",
      // B7-iPhone limit
      "If your child is not sharing with the family, you won't see where they are. If Find My was on before a phone went missing, the family can still make it play a sound, lock it or erase it. Erasing can't be undone, so never try it as a test.",
    ],
    checkQuestion: "Does Find My on your Apple device show where your child's iPhone is once sharing is on?", // B7-iPhone
    checkOnParentAppleDevice: true,
    // B7-iPhone check
    check: "If you agreed to share, open Find My > People on your Apple device and tap your child's name. The map shows the location your child is sharing, which may come from another device. To check their iPhone, tap Devices, choose their iPhone and check when its location was last updated. A name on its own isn't enough. Then look at Location Services on your child's phone and check the app choices you made.",
    // B7-iPhone troubleshooting: no dedicated family-location page found, so this is the step's own page
    help: [{ label: "Apple's page for this step (we found no separate Apple help page for family location)", url: "https://support.apple.com/en-gb/105107" }],
    minutes: 10,
    source: "https://support.apple.com/en-gb/105107", // B7-iPhone
    otherSources: [
      "https://support.apple.com/en-gb/guide/iphone/iph6231f621a/ios", // B7-iPhone
      "https://support.apple.com/en-gb/102647", // B7-iPhone
      "https://support.apple.com/en-gb/guide/child-safety/nzglr8yl0hwv/web", // B7-iPhone
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-apps-together",
    title: "Check apps together before they go on",
    // Household habit (July step), not a phone setting. Goes with B3-iPhone.
    whatItIsFor: "A household habit, not a phone setting. It goes with the approval step: when a request reaches you, you look at the app together first.",
    how: [
      // B3-iPhone (a request reaches the parent, who approves or declines)
      "When a request for an app reaches you, look at the app with your child before you approve or decline.",
      // Part C (the plan lists each chosen app's stated minimum age and the maker's parent page)
      "Read the maker's age rules and its page for parents first, using the links in your plan. Some apps give no single minimum age, or have different rules for younger children. If you can't tell whether your child may have an account, wait before you approve. An App Store age rating doesn't tell you that.",
    ],
    limit: [
      // Household habit: no phone fact claimed
      "Nothing on the phone makes you look together. This is the habit that goes with the approval setting.",
      // B3-iPhone limit
      "Apple says no request is sent when your child re-downloads their own earlier purchase or installs an update.",
    ],
    checkQuestion: "Did you look at the app together before answering the request?", // Household habit
    // Household habit: no phone fact claimed
    check: "Ask your child to request one app today, and look at it together before you answer.",
    help: [{ label: "Apple's page for the approval setting this goes with", url: "https://support.apple.com/en-gb/105055" }], // B3-iPhone
    minutes: 5,
    source: "https://support.apple.com/en-gb/105055", // B3-iPhone
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "iphone-charging-spot",
    title: "Choose where the phone stays overnight",
    // Household habit (July step), not a phone setting. Goes with B4-iPhone.
    whatItIsFor: "A household habit, not a phone setting. It goes with the quiet period you set for night.",
    how: [
      // Household habit: no phone fact claimed
      "Agree one place outside bedrooms where the phone stays overnight.",
      // Checked again 27 Dec 2026
      "Charge it earlier, while someone is awake, on a hard, uncovered surface away from bedding. Unplug it before bed. London Fire Brigade says not to leave phones charging overnight.",
      // Household habit: no phone fact claimed
      "Adults can do the same where they can. Your child must still be able to reach a phone at night to get help, without asking first. Anyone who needs a phone near them, for safety, a medical alert, accessibility or urgent calls, should keep it.",
    ],
    limit: [
      // Household habit: no phone fact claimed
      "Nothing on the phone enforces this. The night schedule is the setting that goes with it.",
    ],
    checkQuestion: "Is the phone in its agreed place and unplugged at bedtime?", // Household habit
    // Household habit: no phone fact claimed
    check: "At bedtime tonight, check the phone is in the place you agreed, unplugged and away from bedding.",
    help: [{ label: "Apple's page for the night schedule this goes with", url: "https://support.apple.com/en-gb/guide/child-safety/azgjjn208bw9/web" }], // B4-iPhone
    minutes: 2,
    source: "https://support.apple.com/en-gb/guide/child-safety/azgjjn208bw9/web", // B4-iPhone
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
];

const androidSteps: Step[] = [
  {
    id: "android-date-of-birth",
    title: "Use your child's real date of birth",
    // A24 limit, A22
    whatItIsFor: "Google treats the birthday as the basis for which rules apply. Below 13, a parent creates the account and manages it with Family Link.",
    how: [
      // A24
      "You enter your child's birthday when you create their Google Account, and can correct it later.",
      // A24 path
      "To correct it: Family Link > select child > Controls > Account settings > Birthday.",
    ],
    limit: [
      // A24
      "If Google learns someone may be too young for their account, they get 14 days to add supervision or show they are old enough. If they do neither within 14 days, Google disables the account. If your child is too young, you then have 30 days to add supervision before Google deletes the account and its information. Some school and work accounts are disabled straight away.",
      // A24 limit
      "Changing the birthday can change which services your child can use, and Google may ask for proof of age.",
    ],
    checkQuestion: null, // A24
    // A24 records no check; A24 path
    check: "The Google pages checked give no check for this step, but you can look for yourself once Family Link is set up. Open Family Link > select child > Controls > Account settings > Birthday. If the date is wrong, correct it and tap Done or OK.",
    help: [
      { label: "Google's own page for this", url: "https://support.google.com/families/answer/7103262?hl=en-GB" },
      { label: "Google's page on the 14 and 30 day limits", url: "https://support.google.com/accounts/answer/1333913?hl=en-GB" },
    ], // A24
    minutes: 2,
    source: "https://support.google.com/families/answer/7103338?hl=en-GB", // A24
    otherSources: [
      "https://support.google.com/families/answer/7103262?hl=en-GB", // A24
      "https://support.google.com/accounts/answer/1350409?hl=en-GB", // A24, A22
      "https://support.google.com/families/answer/7103028?hl=en-GB", // A24
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-family-link",
    title: "Set up Family Link supervision",
    // B1-Android
    whatItIsFor: "Signing in to a Google Account does not add supervision by itself. Once supervision is set up and your child is signed in on their Android phone with that account, you can manage Search, Play, Chrome, screen time, apps and permissions. Location is turned on separately. Some controls need newer Android software.",
    how: [
      // B1-Android path
      "New account: Family Link > select child's profile (top left) > Add child. Then sign your child in to their own phone with that account.",
      // B1-Android path
      "Or on a brand-new Android phone: at the Google sign-in step tap Create account (or More options > For my child), enter your child's details, then sign in as the parent to give consent.",
      // A22, checked again 27 Dec 2026 on Google's page about YouTube and supervision. It comes before the step that deletes.
      "If a child under 13 already has an account, stop before you add supervision. Google deletes their YouTube content and videos they bought there, their Maps reviews and photos, and their location history. It also cancels Google Play subscriptions and closes their payments profile. Read Google's list in the help links, and download anything they want to keep first.",
      // B1-Android path
      "If your child already has an account: on the child's phone, Settings > Google > All services > under \"Kids & Family\" tap Parental controls > Let's do this. Choose their account and finish the steps together. For a child under 13, Google asks you to give consent for the account first.",
      // A22
      "You sign in with your own Google Account to give consent. One consent method uses a credit card, which may show a temporary hold but is not charged.",
    ],
    limit: [
      // B1-Android limit
      "iPhones, iPads and computers other than Chromebooks and Googlebooks cannot be supervised, though Google Search and YouTube settings still follow the account while your child is signed in. School accounts cannot be managed.",
      // B1-Android limit
      "For an existing account your child must agree and the phone must be nearby.",
      // B1-Android limit
      "Only one child account per user profile. A second profile on the phone without the child's account escapes the settings, so Google says to lock other profiles.",
      // A22
      "The parent must be 18 or over and live in the same country as the child.",
      // A23, checked again 27 Dec 2026
      "In the UK, a child under 13 must stay supervised. From 13 until 18, they need a parent's approval to stop supervision.",
    ],
    checkQuestion: "Does Family Link list your child's phone, and show its screen time controls?", // B1-Android
    // B1-Android check
    check: "In Family Link, select your child > Controls > Signed-in devices. Your child's phone should be listed there. Then open Screen time and check you can see controls for that phone. The next step tests that a setting is locked.",
    help: [
      // B1-Android troubleshooting
      { label: "Google's page with a Troubleshoot section for set-up", url: "https://support.google.com/families/answer/7158477?hl=en-GB" },
      { label: "Google's page on which devices work", url: "https://support.google.com/families/answer/9116646?hl=en-GB" },
      { label: "Google's page on what adding supervision deletes", url: "https://support.google.com/families/answer/9468477?hl=en-GB" },
      { label: "Google's page on what it deletes from YouTube", url: "https://support.google.com/youtubekids/answer/7124142?hl=en-GB" },
    ],
    minutes: 15, // A22: Google allows about 15 minutes for set-up
    source: "https://support.google.com/families/answer/7103338?hl=en-GB", // B1-Android
    otherSources: [
      "https://support.google.com/families/answer/9055704?hl=en-GB", // B1-Android, A23
      "https://support.google.com/families/answer/7158477?hl=en-GB", // B1-Android
      "https://support.google.com/accounts/answer/1350409?hl=en-GB", // A22
      "https://support.google.com/families/answer/7106787?hl=en-GB", // A23
      "https://families.google/familylink/faq/", // A22, A23
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-lock",
    title: "Know how the settings are locked: parent sign-in and access code",
    // B2-Android
    whatItIsFor: "Family Link uses your own sign-in or a parent access code. You need one of them to change limits, downtime or school time on the child's phone, or to stop supervision.",
    how: [
      // B2-Android path and says
      "The code: Family Link > select child's profile (top left) > Parent access code. It is shown only in the app or on the web, never sent by email or text. It also works when the child's phone is offline.",
      // B2-Android path
      "To lock app permissions: Family Link > select child > Controls > Signed-in devices > [child's device] > App permissions > [permission] > Only parents.",
    ],
    limit: [
      // B2-Android limit
      "A second user profile on the phone is not covered.",
      // B2-Android limit
      "\"Only parents\" does not undo permissions already granted.",
      // B2-Android limit, A16
      "Android 17 or later also has its own parental controls PIN. Even on a supervised phone, Google says adding users, changing the date and time and resetting the phone need that PIN. If you set one, add a recovery account. Go to Manage parental controls PIN and enter your account password to verify it. Without one, a forgotten PIN means wiping the phone.",
    ],
    checkQuestion: "Does changing the daily limit on your child's phone require your sign-in or access code?", // B2-Android
    // B2-Android check
    check: "On your child's phone go to Settings > Digital Wellbeing & parental controls > Daily limit and try to edit it. On software older than Android 8.1, look under Settings > Google > All services > Parental controls. It should ask for the parent's sign-in or access code. Go back without changing anything.",
    help: [
      { label: "Google's page on the parent access code", url: "https://support.google.com/families/answer/7307262?hl=en-GB" },
      { label: "Google's page on the Android 17 PIN", url: "https://support.google.com/android/answer/16766047?hl=en-GB" },
    ], // B2-Android troubleshooting
    minutes: 5,
    source: "https://support.google.com/families/answer/7307262?hl=en-GB", // B2-Android
    otherSources: [
      "https://support.google.com/families/answer/7103340?hl=en-GB", // B2-Android
      "https://support.google.com/families/answer/10436839?hl=en-GB", // B2-Android
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-approvals",
    title: "Require approval before app downloads and purchases",
    // B3-Android
    whatItIsFor: "With All content chosen, a supervised child under 18 needs approval for new Google Play downloads, including free ones.",
    how: [
      // B3-Android path
      "Family Link > select child > Controls > Google Play > \"Purchases & download approvals\" > Require approval for > All content. The other choices (Paid content only, In-app purchases only, Never) let more through without asking you.",
      // B3-Android
      "For free apps that need approval, your child sees two choices: ask in a message (you get a notification and tap Approve or Deny) or ask in person (you type your Google password on the child's phone).",
      // B3-Android
      "Without a family payment method, the family manager may receive a purchase request instead. If Google Play asks you to approve a purchase on your child's phone, check the request and enter your Google password there to approve it. Don't let anyone see it. Requests for free apps wait at Family Link > Notifications.",
    ],
    limit: [
      // B3-Android limit
      "Only covers purchases made through Google Play's own billing. Other app stores and payments made outside Google Play's billing are not covered. Download approval still applies to apps downloaded from Google Play that offer another way to pay.",
      // B3-Android limit
      "Earlier downloads, updates, apps already approved and anything shared through Family Library need no approval.",
      // B3-Android limit
      "No alert arrives if notifications are off for Family Link or the Play Store.",
      // B3-Android limit, A10 limit
      "A parent using an iPhone can only approve paid requests on the child's phone.",
      // B3-Android limit, Could-not-verify 12
      "Google's page does not say which option is the default for a new child account.",
    ],
    checkQuestion: "Does a request for a new free app reach you before the app installs?", // B3-Android
    // B3-Android check
    check: "With All content chosen, pick a suitable free app that has never been installed, approved or shared through Family Library. On your child's phone, choose to ask in a message. The request should reach your phone. Tap Deny, and check the app has not installed. If nothing arrives, look in Family Link > Notifications.",
    // B3-Android troubleshooting: a section of the main page; no separate page found
    help: [{ label: "Google's page with a \"Troubleshoot problems\" section", url: "https://support.google.com/families/answer/7103028?hl=en-GB" }],
    minutes: 5,
    source: "https://support.google.com/families/answer/7039872?hl=en-GB&co=GENIE.Platform%3DAndroid", // B3-Android
    otherSources: ["https://support.google.com/families/answer/7103028?hl=en-GB"], // B3-Android
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-quiet-period",
    title: "Set a quiet period for night and homework",
    // B4-Android
    whatItIsFor: "Downtime and School time block most apps at night or in lessons, apart from the ones you allow. Your child can still make calls, within any contact limits you set. Some basic phone functions also still work.",
    how: [
      // B4-Android path
      "Family Link > select child > Screen time > Schedules > turn on Downtime or School time, then Weekly schedule for days and times, then Done.",
      // Checked again 27 Dec 2026
      "In the weekly schedule, open Allowed Apps and turn on the \"Unlimited time\" apps you want to keep working. Marking an app as unlimited isn't enough by itself.",
      // B4-Android path
      "Daily cap: Screen time > Time limits > turn on Daily limit > Weekly schedule.",
      // B4-Android path
      "One app: Screen time > Time limits > App limits > [app] > Set limit, or Unlimited time.",
      // B4-Android
      "When the phone is locked your child cannot see notifications or open apps, apart from \"Unlimited time\" apps if you allowed them. If the phone has a calling plan, they can still answer calls and make an emergency call. In an emergency, try 999 even if your usual network has no signal. Another mobile network may be available.",
      // B4-Android
      "In School time notifications are silent but your child can call and text. In Downtime they can call, but texting needs the messages app marked as unlimited and allowed in the schedule. Any contact limits you set still apply.",
      // B4-Android
      "You can add bonus time or lock the phone on the spot.",
    ],
    limit: [
      // B4-Android limit
      "Needs Android 7 or later.",
      // B4-Android limit
      "System apps cannot be limited.",
      // B4-Android limit
      "A daily limit applies to each device separately.",
      // B4-Android limit
      "Unlimited apps are not available when you lock the phone by hand unless a setting is changed.",
    ],
    checkQuestion: "When Downtime starts, do other apps stop while allowed apps still open and your child can reach you?", // B4-Android
    // B4-Android check
    check: "Set Downtime to start in a few minutes (Screen time > Schedules > Downtime > Tonight), then Done. When it starts, check that other apps stop, an allowed app opens and your child can ring you. Never ring 999 as a test. Then put tonight's real times back.",
    // B4-Android troubleshooting: no dedicated page found; unlocking is on this page
    help: [{ label: "Google's page on unlocking your child's phone", url: "https://support.google.com/families/answer/7307262?hl=en-GB" }],
    minutes: 10,
    source: "https://support.google.com/families/answer/15938652?hl=en-GB", // B4-Android
    otherSources: [
      "https://support.google.com/families/answer/7103340?hl=en-GB", // B4-Android
      "https://support.google.com/families/answer/15957417?hl=en-GB", // B4-Android
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-content",
    title: "Set content restrictions for apps, web and search",
    // B5-Android
    whatItIsFor: "Play restrictions cap what can be downloaded or bought by maturity rating. Chrome can block explicit sites or allow only an approved list.",
    how: [
      // B5-Android path
      "Play: Family Link > select child > Controls > Google Play > Apps & games. Choose the oldest age rating you are happy for this child to have. Do the same for films and TV. For books, the choice is whether to block sexually explicit ones.",
      // B5-Android path and says
      "Chrome: Family Link > select child > Controls > Google Chrome and Web > Allow all sites, Try to block explicit sites, or Only allow approved sites. Named sites go under Manage sites. Your child can ask to visit a blocked site.",
      // B5-Android path and says
      "Search: Family Link > select child > Controls > Google Search > SafeSearch. Check it is set to Filter. Blur can still show explicit text and links, and Off shows everything. Only the parent can change it. Google is changing these menus, so yours may look different.",
      // B5-Android
      "Incognito is off in Chrome while your child is signed in with their supervised account.",
    ],
    limit: [
      // B5-Android limit
      "Google says Play restrictions do not stop restricted content appearing in search results or by direct link.",
      // B5-Android limit
      "Apps already on the phone can stay, even above the new rating. Go through them at Screen time > Time limits > App limits and block any you don't want. Some built-in apps can't be blocked. A change can take about five minutes.",
      // B5-Android limit
      "Google says no web filter is perfect. Chrome's filter does not cover other browsers, so block any you don't want.",
      // B5-Android limit
      "SafeSearch is not enforced if your child is signed out or uses another search app.",
      // B5-Android limit
      "Google's FAQ says Family Link offers filters but does not itself block inappropriate content.",
    ],
    checkQuestion: "Is SafeSearch set to Filter and locked? When your child asks in a message to open a blocked site, does the request reach you?", // B5-Android
    // B5-Android check
    check: "On your child's phone open Google's SafeSearch settings. Filter should be chosen, with a lock to show that someone else manages it. Then open Chrome and go to a harmless website you have blocked for this test. Ask your child to choose to ask in a message, and check the request reaches you in Family Link. Deny it, and check the site stays blocked. Then unblock it.",
    help: [
      // B5-Android troubleshooting
      { label: "Google's page with \"Fix possible content restrictions issues\"", url: "https://support.google.com/families/answer/1075738?hl=en-GB" },
      { label: "Google's second troubleshooting page", url: "https://support.google.com/websearch/answer/9448272?hl=en-GB" },
    ],
    minutes: 10,
    source: "https://support.google.com/families/answer/1075738?hl=en-GB", // B5-Android
    otherSources: [
      "https://support.google.com/families/answer/7087030?hl=en-GB", // B5-Android
      "https://support.google.com/families/answer/7086922?hl=en-GB", // B5-Android
      "https://support.google.com/websearch/answer/510?hl=en-GB", // B5-Android
      "https://families.google/familylink/faq/", // B5-Android limit names "Google's FAQ"; this is the FAQ link A13 gives
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-contacts",
    title: "Choose who your child can contact",
    // B6-Android
    whatItIsFor: "On Android 14 or later, Family Link can limit one-to-one calls in Google Dialer and texts in Google Messages to up to 100 approved contacts. An approved caller can still add someone else to a call. Anyone can leave voicemail. Other apps may still allow contact with anyone.",
    how: [
      // B6-Android path (the page says: on the parent's Android device)
      "Family Link > select child > Controls > Contacts, calls & text > Get started or Add contacts. Google's page gives this step for the parent's Android device.",
      // B6-Android path
      "Then Allowed calls & texts > Only contacts I add, to restrict direct calls and texts in supported apps to approved numbers. Anyone can still leave voicemail. Anyone means no limit. Contacts I add & limited groups lets your child join a group with people you haven't approved, as long as one approved person is in it.",
      // Checked again 27 Dec 2026
      "If you approve a group chat, your child can also call and text everyone in it directly.",
      // B6-Android
      "Your child can request a new number, and you approve or deny from a notification.",
    ],
    limit: [
      // B6-Android limit
      "The child's phone needs Android 14 or later.",
      // B6-Android limit
      "Only ordinary phone calls and texts in Google's phone and messages apps are covered. If your child changes the phone's default calling or messages app, the limits may stop working.",
      // B6-Android limit
      "Google says WhatsApp and other chat apps are not limited by this. Set up each one's own controls, or block it in Family Link.",
      // B6-Android limit
      "Calls to 999 are not affected. If you limit calls and texts to contacts, add the other people your child would need in an emergency as approved contacts. Anyone can still leave voicemail.",
      // A23 limit
      "Contacts a parent created only inside Family Link can be lost when the child updates their account at 13, unless they are synced to Google Contacts.",
    ],
    checkQuestion: "With \"Only contacts I add\" on, is a new number blocked until you approve it?", // B6-Android
    // B6-Android check
    check: "With \"Only contacts I add\" on, ask an adult you both know and trust to help, using a number you haven't approved. Your child should not be able to call or text it. Have your child ask to add it. You should be able to review the request from an email or a notification. Google only describes the notification for a parent on an Android phone. Deny it, then check your child can still reach someone you have approved. Never use 999 as a test.",
    // B6-Android troubleshooting: the FAQ section of the same page
    help: [{ label: "Google's page for this step, which has an FAQ section", url: "https://support.google.com/families/answer/15843584?hl=en-GB" }],
    minutes: 10,
    source: "https://support.google.com/families/answer/15843584?hl=en-GB", // B6-Android
    otherSources: ["https://support.google.com/families/answer/7110462?hl=en-GB"], // B6-Android
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-location",
    title: "Set location sharing and each app's location access",
    // B7-Android
    whatItIsFor: "You see your child's Android phone on a map, and you can save family places such as home and school. The map shows the phone, not your child, and can be late or wrong. Arrive and leave alerts only work if location accuracy is on, so check that and turn on the alerts you want.",
    how: [
      // B7-Android path
      "Before turning sharing on, check your child's profile > Manage Family. Adults with parent permissions can see the phone's location. Agree together whether to share it. If sharing with any of those adults could be unsafe, do not turn it on.",
      // Checked again 27 Dec 2026
      "Family Link > Location > Set up location > choose the child if asked > Next > Turn on. If you can't see Set up location, select your child and turn on Location sharing.",
      // B7-Android path
      "Later: Location > select child > More > Location settings > \"See your child's location\".",
      // Checked again 27 Dec 2026
      "For alerts: Location > select child > More > Location settings > [device] > turn on Location Accuracy or High Accuracy. Then Family places > New place, save it, open it and turn on Arrives or Leaves.",
      // B7-Android path and says
      "Each app, from your phone: Family Link > select child > Controls > Signed-in devices > [device] > App permissions > Location. Look at each app and switch its location on or off. Only parents stops your child turning new ones on. It doesn't undo ones already on. Do this for each device.",
      // B7-Android path
      "On the child's phone: Settings > Location > App location permissions.",
    ],
    limit: [
      // B7-Android limit
      "Nothing shows if the phone is off, offline or unused for a while.",
      // B7-Android limit
      "Works best with mobile data.",
      // B7-Android limit
      "Only the most-used device is shown if your child has several.",
      // B7-Android limit
      "Turning a permission off can stop an app working properly.",
    ],
    checkQuestion: "Does the Location tab in Family Link show your child's phone in the right place?", // B7-Android
    // B7-Android check
    check: "With your child's phone beside you and online, open the Location tab. It should show the phone close to where you are. Google warns it can take a while. If you turned on alerts, check one on an ordinary journey together before you rely on it.",
    help: [{ label: "Google's page with a Troubleshoot section for location", url: "https://support.google.com/families/answer/7103413?hl=en-GB" }], // B7-Android troubleshooting
    minutes: 10,
    source: "https://support.google.com/families/answer/7103413?hl=en-GB", // B7-Android
    otherSources: [
      "https://support.google.com/families/answer/10436839?hl=en-GB", // B7-Android
      "https://support.google.com/android/answer/6179507?hl=en-GB", // B7-Android
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-apps-together",
    title: "Check apps together before they go on",
    // Household habit (July step), not a phone setting. Goes with B3-Android.
    whatItIsFor: "A household habit, not a phone setting. It goes with the approval step: when a request reaches you, you look at the app together first.",
    how: [
      // B3-Android (a request reaches the parent, who taps Approve or Deny)
      "When a request for an app reaches you, look at the app with your child before you approve or deny.",
      // Part C (the plan lists each chosen app's stated minimum age and the maker's parent page)
      "Read the maker's age rules and its page for parents first, using the links in your plan. Some apps give no single minimum age, or have different rules for younger children. If you can't tell whether your child may have an account, wait before you approve.",
    ],
    limit: [
      // Household habit: no phone fact claimed
      "Nothing on the phone makes you look together. This is the habit that goes with the approval setting.",
      // B3-Android limit
      "Earlier downloads, updates, apps already approved and anything shared through Family Library need no approval.",
    ],
    checkQuestion: "Did you look at the app together before answering the request?", // Household habit
    // Household habit: no phone fact claimed
    check: "Use the free app from the approval check, or one your child would like. Look at it together before you answer. You can say no for practice. If you aren't choosing apps yet, do this before the first one.",
    help: [{ label: "Google's page for the approval setting this goes with", url: "https://support.google.com/families/answer/7103028?hl=en-GB" }], // B3-Android
    minutes: 5,
    source: "https://support.google.com/families/answer/7039872?hl=en-GB&co=GENIE.Platform%3DAndroid", // B3-Android
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "android-charging-spot",
    title: "Choose where the phone stays overnight",
    // Household habit (July step), not a phone setting. Goes with B4-Android.
    whatItIsFor: "A household habit, not a phone setting. It goes with the quiet period you set for night.",
    how: [
      // Household habit: no phone fact claimed
      "Agree one place outside bedrooms where the phone stays overnight.",
      // Checked again 27 Dec 2026
      "Charge it earlier, while someone is awake, on a hard, uncovered surface away from bedding. Unplug it before bed. London Fire Brigade says not to leave phones charging overnight.",
      // Household habit: no phone fact claimed
      "Adults can do the same where they can. Your child must still be able to reach a phone at night to get help, without asking first. Anyone who needs a phone near them, for safety, a medical alert, accessibility or urgent calls, should keep it.",
    ],
    limit: [
      // Household habit: no phone fact claimed
      "Nothing on the phone enforces this. Downtime is the setting that goes with it.",
    ],
    checkQuestion: "Is the phone in its agreed place and unplugged at bedtime?", // Household habit
    // Household habit: no phone fact claimed
    check: "At bedtime tonight, check the phone is in the place you agreed, unplugged and away from bedding.",
    help: [{ label: "Google's page for the Downtime setting this goes with", url: "https://support.google.com/families/answer/15938652?hl=en-GB" }], // B4-Android
    minutes: 2,
    source: "https://support.google.com/families/answer/15938652?hl=en-GB", // B4-Android
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
];

export const steps: Record<ChildPhone, Step[]> = { iphone: iphoneSteps, android: androidSteps };

/* ------------------------------------------------------------------------------------------------
 * APPS: stated minimum ages and parent tools, from each maker's own pages (Part C)
 * ---------------------------------------------------------------------------------------------- */

export const apps: AppFact[] = [
  {
    id: "whatsapp", // C1
    name: "WhatsApp",
    minAge: 13, // C1
    ageLine: "WhatsApp's UK terms say 13 or over to use it on your own.", // C1
    conditions: [
      "Under-18s are asked to read the terms with a parent.", // C1
      "A younger child may only use it through a parent-managed account, where that exists.", // C1
    ],
    parentPages: [{ label: "WhatsApp's page on parent-managed accounts", url: "https://faq.whatsapp.com/899820539143195" }], // C1
    // C1 parent tool
    parentNote: "On a parent-managed account the parent controls contacts and privacy. By default only saved contacts can message or call, and the parent reviews requests from other people. If it changes to a standard account later, go through the settings together again.",
    notSaid: {
      // C1b (UNVERIFIED)
      text: "WhatsApp's page says only that parent-managed accounts are rolling out gradually and may not be available in every region. It does not say whether they are available in the UK today.",
      link: { label: "WhatsApp's page on parent-managed accounts", url: "https://faq.whatsapp.com/899820539143195" },
    },
    source: "https://www.whatsapp.com/legal/terms-of-service-uk", // C1
    otherSources: ["https://faq.whatsapp.com/695318248185629"], // C1
    lastChecked: LAST_CHECKED,
  },
  {
    id: "youtube", // C2
    name: "YouTube",
    minAge: 13, // C2
    ageLine: "YouTube's UK terms say 13 or over.", // C2
    conditions: [
      "Children of any age may use YouTube and YouTube Kids if a parent or guardian enables it.", // C2
      "Anyone under 18 needs a parent's permission.", // C2
    ],
    parentPages: [
      { label: "Google's page on YouTube Family Centre and Family Link", url: "https://support.google.com/families/answer/10495678?hl=en-GB" }, // C2
      { label: "YouTube's page on teen supervision", url: "https://support.google.com/youtube/answer/15253498?hl=en-GB" }, // C2
    ],
    parentNote: "The parent tools Google lists are YouTube Family Centre and Family Link, and teen supervision.", // C2 parent tool
    notSaid: null,
    source: "https://www.youtube.com/t/terms?gl=GB", // C2
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "youtube-kids", // C3
    name: "YouTube Kids",
    minAge: null, // C3 records no minimum age
    // C3
    ageLine: "Google's pages cover two things here: the YouTube Kids app, and a supervised child account, which is a parent-managed version of YouTube for under-13s where the parent picks a content level.",
    conditions: [
      "Both are listed as available in the United Kingdom.", // C3
      "Once a child is 13 and manages their own account these controls stop. Google points to Restricted Mode and teen supervision instead.", // C3 limit
    ],
    parentPages: [
      { label: "YouTube help (Google)", url: "https://support.google.com/youtube/answer/10314940?hl=en-GB" }, // C3
      { label: "YouTube Kids help (Google)", url: "https://support.google.com/youtubekids/answer/6172308?hl=en-GB" }, // C3
    ],
    // C3
    parentNote: "In the YouTube Kids app, open Settings and answer the maths question or enter your own passcode. Set a passcode if your child could answer the question. You can also use Family Centre in your own YouTube app, or Family Link > select child > Controls > YouTube.",
    notSaid: null,
    source: "https://support.google.com/youtube/answer/10314940?hl=en-GB", // C3
    otherSources: [
      "https://support.google.com/youtubekids/answer/6130573?hl=en-GB", // C3
      "https://support.google.com/youtubekids/answer/6172308?hl=en-GB", // C3
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "roblox", // C4
    name: "Roblox",
    minAge: 5, // C4
    ageLine: "Roblox's terms say accounts are open from age 5.", // C4
    conditions: [
      "Anyone under 18 must create the account together with a parent or guardian, who accepts the terms for them.", // C4
      "Some features must be switched on by a parent.", // C4
      "Roblox has separate terms for the UK, the European Economic Area and Switzerland. They give the same age.", // C4 limit
    ],
    parentPages: [{ label: "Roblox's Parental Controls overview", url: "https://en.help.roblox.com/hc/en-us/articles/30428310121620-Parental-Controls-Overview" }], // C4
    // C4 parent tool
    parentNote: "Parental Controls cover content, chat, spending, screen time and friends. Link a parent account to manage the settings available for your child’s age and get alerts. From 13, your child manages their own screen time and blocking. Parent mode on the child's device gives no spending alerts. Roblox’s monthly spending limit is off by default and stops applying at 13. It does not cover gift card redemption or purchases on some consoles, including Xbox.",
    notSaid: null,
    source: "https://en.help.roblox.com/hc/en-us/articles/52986395990932-Roblox-Terms-of-Use-for-the-European-Economic-Area-the-United-Kingdom-and-Switzerland", // C4
    otherSources: ["https://en.help.roblox.com/hc/en-us/articles/115004647846-Roblox-Terms-of-Use"], // C4
    lastChecked: LAST_CHECKED,
  },
  {
    id: "minecraft", // C5
    name: "Minecraft",
    minAge: null, // C5: no minimum age is stated
    ageLine: "Minecraft's terms state no minimum age. Its guide for parents gives a PEGI 7 rating.", // C5
    conditions: [
      "Minecraft needs a Microsoft (Xbox) account. For a minor, the parent is responsible for creating that account and accepting the terms.", // C5
      "Microsoft lists the United Kingdom at 13: below that a parent must manage the account.", // C5
    ],
    parentPages: [{ label: "Minecraft's page on parental controls", url: "https://www.minecraft.net/en-us/article/parental-controls" }], // C5
    // C5 parent tool
    parentNote: "Multiplayer, friends and chat are set by the parent in Xbox and Microsoft family settings, managed at account.xbox.com/settings and account.microsoft.com/family. They do not work on modified versions, or on versions older than 1.16.4.",
    notSaid: {
      // C5b (UNVERIFIED)
      text: "Minecraft's page does not say at what age a UK account is treated as a child account.",
      link: { label: "Minecraft's page on parental controls", url: "https://www.minecraft.net/en-us/article/parental-controls" },
    },
    source: "https://www.minecraft.net/en-us/eula", // C5
    otherSources: [
      "https://www.minecraft.net/en-us/article/parental-controls", // C5
      "https://support.microsoft.com/en-gb/accounts-billing/manage/list-of-countries-or-regions-that-have-statutory-age-limits-for-children", // C5
    ],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "fortnite", // C6
    name: "Fortnite",
    minAge: null, // C6: no minimum age is stated
    ageLine: "Epic's pages state no minimum age for Fortnite. Games inside Fortnite can have different age ratings, so check each one.", // C6
    conditions: [
      // C6
      "A player who says they are under 13, or under their country's age of digital consent if that is higher, gets a restricted Cabined Account until a parent agrees and finishes the set-up, or the player reaches that age. It has no voice or free-text chat and no spending of real money. A Fortnite gift card can still be used.",
      "A parent who accepts the terms for a minor is responsible for the account.", // C6
      // C6 limit
      "Epic says the purchase PIN does not cover payments made through game platforms such as PlayStation, Xbox, Nintendo Switch or Steam, or spending of in-game currency.",
    ],
    parentPages: [{ label: "Epic's page on Parental Controls", url: "https://safety.epicgames.com/parental-controls" }], // C6
    // C6 parent tool
    parentNote: "Epic Parental Controls are locked by a PIN and cover chat limits, friend requests and purchases. Under-10s can have friends-only chat at most. Under-13s have a daily limit of 100 US dollars on Epic's own payments, which the PIN can override. Turn on ‘Require a PIN for Epic Games Payments’ in Parental Controls.",
    notSaid: {
      // C6 limit, Could-not-verify 11
      text: "Epic's page gives the rule but does not name the UK's age of digital consent.",
      link: { label: "Epic's page on Cabined Accounts", url: "https://safety.epicgames.com/cabined-accounts" },
    },
    source: "https://safety.epicgames.com/cabined-accounts", // C6
    otherSources: ["https://legal.epicgames.com/epicgames/tos"], // C6
    lastChecked: LAST_CHECKED,
  },
  {
    id: "snapchat", // C7
    name: "Snapchat",
    minAge: 13, // C7
    ageLine: "Snap's terms say Snapchat is not for anyone under 13.", // C7
    conditions: [
      "The user must confirm they are old enough and may be asked to prove their age.", // C7
      "If Snap learns that a user is under age, it says it will stop the service and lock or delete the account.", // C7
    ],
    parentPages: [{ label: "Snapchat's Family Centre page", url: "https://parents.snapchat.com/family-center" }], // C7
    // C7 parent tool
    parentNote: "The teen has to accept an invitation first. Family Centre then shows their friends and who they are chatting with, not what is said. It also covers time spent and reporting. A parent can ask to see location, which the teen shares separately.",
    notSaid: null,
    source: "https://www.snap.com/terms", // C7
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "tiktok", // C8
    name: "TikTok",
    minAge: 13, // C8
    ageLine: "TikTok's UK terms say 13 or over.", // C8
    conditions: [
      "Some features need the user to be older. Live streaming and virtual gifts need 18.", // C8
    ],
    parentPages: [{ label: "TikTok's Family Pairing page", url: "https://support.tiktok.com/en/safety-hc/account-and-user-safety/family-pairing" }], // C8
    // C8 parent tool
    parentNote: "Family Pairing covers daily screen time (set to one hour by default for 13 to 17), scheduled time away, muted notifications overnight, keyword filters and Restricted Mode. Teens can tighten but not loosen what the parent set.",
    notSaid: null,
    source: "https://www.tiktok.com/legal/page/global/uk-annex/en", // C8
    otherSources: ["https://www.tiktok.com/legal/page/eea/terms-of-service/en"], // C8
    lastChecked: LAST_CHECKED,
  },
  {
    id: "instagram", // C9
    name: "Instagram",
    minAge: 13, // C9
    ageLine: "Instagram's terms say 13 or over.", // C9
    conditions: [
      "Everyone aged 13 to 17 is placed in a Teen Account with stricter default settings.", // C9 ("protective defaults", which the same entry says can be loosened)
      // C9 ("Under-16s" on an app whose minimum is 13 is 13 to 15)
      "Those aged 13 to 15 need a parent's permission to loosen those settings. 16 and 17 year olds can change some of them unless a parent is supervising. Everyone under 18 needs a parent's permission to leave the 13+ content setting.",
    ],
    parentPages: [
      { label: "Instagram's page on Supervision", url: "https://help.instagram.com/472274307935829" }, // C9
      { label: "Meta's Family Centre page for Instagram", url: "https://familycenter.meta.com/uk/our-products/instagram/" }, // C9
    ],
    // C9 parent tool
    parentNote: "Supervision is for teens aged 13 to 17 and an eligible parent or guardian. Both must agree. Only one parent or guardian can supervise each account at a time.",
    notSaid: null,
    source: "https://help.instagram.com/581066165581870", // C9
    otherSources: ["https://help.instagram.com/995996839195964"], // C9
    lastChecked: LAST_CHECKED,
  },
  {
    id: "discord", // C10
    name: "Discord",
    minAge: 13, // C10
    ageLine: "Discord's terms say 13 or over, or higher where a country requires it (up to 16 in some).", // C10
    conditions: [
      "A user below the age of majority needs a parent or guardian to agree to the terms for them.", // C10
    ],
    parentPages: [{ label: "Discord's Family Center page", url: "https://discord.com/safety-family-center" }], // C10
    parentNote: "Once the teen accepts the connection, Family Center shows up to seven days of activity from then onwards, sends a weekly email summary and lets you manage some privacy settings. It does not show what messages say.", // C10 parent tool
    notSaid: {
      // C10b (UNVERIFIED)
      text: "Discord's page on minimum ages shows no country list. Discord publishes no UK line; 13 is the floor.",
      link: { label: "Discord's page on minimum ages", url: "https://support.discord.com/hc/en-us/articles/360040724612" },
    },
    source: "https://discord.com/terms", // C10
    otherSources: ["https://support.discord.com/hc/en-us/articles/360040724612"], // C10
    lastChecked: LAST_CHECKED,
  },
  {
    id: "chatgpt", // C11
    name: "ChatGPT",
    minAge: 13, // C11
    ageLine: "OpenAI's terms for the UK say 13 or over, or the country's minimum age for consent if that is higher.", // C11
    conditions: [
      "Under-18s must have a parent or guardian's permission, and must ask them to read the terms with them.", // C11
    ],
    parentPages: [{ label: "OpenAI's page on parental controls", url: "https://help.openai.com/en/articles/12315553" }], // C11
    // C11 parent tool
    parentNote: "Parent and teen accounts are linked by invitation. The parent manages some settings and schedules but cannot read conversations. A parent may get an alert if OpenAI sees signs that the teen may be in serious distress. Either side can unlink, and the parent is told if the teen does.",
    notSaid: null,
    source: "https://openai.com/en-GB/policies/eu-terms-of-use/", // C11
    otherSources: [],
    lastChecked: LAST_CHECKED,
  },
  {
    id: "gemini", // C12
    name: "Google Gemini",
    minAge: 13, // C12
    // C12
    ageLine: "Google says a user must be 13 (or their country's age) to use Gemini with a personal Google Account they manage themselves. The UK is not on Google's list of higher ages.",
    conditions: [
      // C12
      "Google states that Gemini Apps are not available for supervised accounts in the UK. Some Gemini features can be used without signing in, so check the phone's web browser too.",
    ],
    parentPages: [{ label: "Google's page on Gemini and Family Link", url: "https://support.google.com/families/answer/16109150?hl=en-GB" }], // C12
    parentNote: "Where it is offered, the parent control is at Family Link > select child > Controls > Gemini > Gemini Apps.", // C12 parent tool
    notSaid: null,
    source: "https://support.google.com/gemini/answer/13278668?hl=en-GB", // C12
    otherSources: ["https://support.google.com/families/answer/16109150?hl=en-GB"], // C12
    lastChecked: LAST_CHECKED,
  },
  {
    id: "copilot", // C13
    name: "Microsoft Copilot",
    minAge: 13, // C13
    ageLine: "Microsoft says 13 or over for Copilot, higher in some countries. Its country list puts the United Kingdom at 13.", // C13
    conditions: [
      "Microsoft says under-18s get extra protections.", // C13
      // C13 limit
      "Microsoft says its page applies to the Copilot app as updated from 18 August 2026. A separate page covers the older app, with the same age rule. It does not cover work or school accounts, or Copilot in Microsoft 365.",
    ],
    parentPages: [{ label: "Microsoft's page on Copilot and young people", url: "https://support.microsoft.com/en-gb/privacy/microsoft-copilot/young-people" }], // C13
    // C13 parent tool
    parentNote: "Microsoft Family Safety, or the phone's own controls, can block Copilot, set hours and choose features. Check the web version as well as the app. Some of this needs the child in the parent's Microsoft family group.",
    notSaid: null,
    source: "https://support.microsoft.com/en-gb/privacy/microsoft-copilot/young-people", // C13
    otherSources: [
      "https://support.microsoft.com/en-gb/accounts-billing/manage/list-of-countries-or-regions-that-have-statutory-age-limits-for-children", // C13
    ],
    lastChecked: LAST_CHECKED,
  },
];
