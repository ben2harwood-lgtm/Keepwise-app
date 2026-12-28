import type { DeviceId } from "../../lib/household/catalogue";
import type { CheckedSource } from "../_kit/checked";

/**
 * What each company says its tool does. Every line comes from the sources listed with that tool.
 * When a page changes, correct the line here, then move `checkedOn` once every tool has been read again.
 */
export const checkedOn = "2026-12-22";

export const sources = {
  "mon-apple-screen-time": { label: "Parental controls on your child’s iPhone and iPad", publisher: "Apple", href: "https://support.apple.com/en-gb/105121", supports: "Approving apps and websites, time limits and who a child can communicate with." },
  "mon-apple-communication": { label: "Communication Safety", publisher: "Apple", href: "https://support.apple.com/en-gb/105069", supports: "Blurs nudity and warns the child, on the device, with checking done on the device; from version 27, gore and violence in FaceTime video messages only; a child can choose to view, but under-13s need the Screen Time passcode, if set; a child can report nudity to Apple; on by default for under-18s." },
  "mon-apple-location": { label: "Share your location with your family group", publisher: "Apple", href: "https://support.apple.com/en-gb/105107", supports: "Each family member chooses whether to share and can stop at any time." },
  "mon-google-supervision": { label: "Add and manage supervision", publisher: "Google", href: "https://support.google.com/families/answer/9055704?hl=en-GB", supports: "What a parent can and can't do with Family Link, and how a child over 13 can stop supervision." },
  "mon-google-faq": { label: "Family Link questions", publisher: "Google", href: "https://families.google/intl/en_uk/familylink/faq/", supports: "What doesn't apply when a child uses an iPhone or a web browser." },
  "mon-ms-activity": { label: "Activity reporting", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/family-safety/view-device-and-app-use-with-family-safety-activity-reporting", supports: "Reports of apps, sites and Bing searches, from the supported browser and connected devices only." },
  "mon-ms-time": { label: "Set screen time limits", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/family-safety/set-screen-time-limits-across-devices", supports: "Limits for Windows, Xbox and Android devices connected to the family group." },
  "mon-ms-block-apps": { label: "Block or unblock apps", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/family-safety/block-or-unblock-apps-with-microsoft-family-safety", supports: "Blocking apps, repeated for each app, device and family member." },
  "mon-ms-setup": { label: "Set up Family Safety", publisher: "Microsoft", href: "https://support.microsoft.com/en-gb/family-safety/set-up-microsoft-family-safety", supports: "Starting a family group, connecting devices and blocking sites." },
  "mon-qustodio-features": { label: "Features", publisher: "Qustodio", href: "https://www.qustodio.com/en/features/", supports: "Web, app, time, location and message features. Seeing iPhone texts needs a Windows or Mac computer." },
  "mon-qustodio-android-messages": { label: "Can I read my child’s messages?", publisher: "Qustodio", href: "https://help.qustodio.com/hc/en-us/articles/360005217117", supports: "What messages Qustodio can and can't show." },
  "mon-qustodio-ios-messages": { label: "Questions about iPhone and iPad", publisher: "Qustodio", href: "https://help.qustodio.com/hc/en-us/articles/360005220738", supports: "How it works on an iPhone or iPad, including sending traffic through its servers." },
  "mon-qustodio-alerts": { label: "Smart alerts on iPhone", publisher: "Qustodio", href: "https://www.qustodio.com/en/blog/smart-alerts-ios/", supports: "Alerts on iPhone work through Qustodio's keyboard and cover what the child types." },
  "mon-qustodio-child-view": { label: "What your child can see", publisher: "Qustodio", href: "https://help.qustodio.com/hc/en-us/articles/27037395098642-What-can-my-child-see-and-do-with-Qustodio", supports: "What the child sees in the Kids app and when something is blocked." },
  "mon-qustodio-hide": { label: "Hiding Qustodio", publisher: "Qustodio", href: "https://help.qustodio.com/hc/en-us/articles/360005216477-How-can-I-hide-Qustodio-on-my-devices", supports: "It can be hidden on Windows and Mac but not on phones; Qustodio suggests talking it through." },
  "mon-norton-uk": { label: "Norton Family UK", publisher: "Norton", href: "https://uk.norton.com/products/norton-family", supports: "Sold in the UK; supported devices and limits on phones." },
  "mon-norton-features": { label: "Features of Norton Family", publisher: "Norton", href: "https://support.norton.com/sp/en/us/home/current/solutions/v40429063", supports: "Which features work on which devices, and that text message supervision is currently disabled." },
  "mon-life360-uk": { label: "Life360 UK", publisher: "Life360", href: "https://www.life360.com/en-gb", supports: "Offered in the UK; location and driving features." },
  "mon-life360-control": { label: "What members control", publisher: "Life360", href: "https://intl.life360.com/trust-safety/members-control", supports: "Members' choices about location sharing and data use." },
  "mon-life360-sharing": { label: "Share My Location", publisher: "Life360", href: "https://support.life360.com/hc/en-us/articles/23053695148823-Share-My-Location", supports: "Any member can pause sharing; others see it's paused; past history isn't deleted." },
  "mon-bark-countries": { label: "International availability", publisher: "Bark", href: "https://support.bark.us/en/articles/13461020-international-availability", supports: "Available only in the United States, Australia and South Africa." },
  "mon-internet-matters": { label: "Monitoring apps: a parent’s guide", publisher: "Internet Matters", href: "https://www.internetmatters.org/resources/monitoring-apps-for-kids-a-parents-guide/", supports: "Be open with children; agree it together at 13 to 15; heavy monitoring rarely works at 16 and over." },
  "mon-action-for-children": { label: "Checking or tracking your child’s phone", publisher: "Action for Children", href: "https://parents.actionforchildren.org.uk/home-family-life/technology/checking-tracking-your-childs-phone/", supports: "Tell the child what you check and why; looking without agreement only where there's a risk of harm." },
  "mon-ico-standard-11": { label: "Children’s code: parental controls", publisher: "Information Commissioner’s Office", href: "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/11-parental-controls/", supports: "Services should show a child clearly when they're being monitored." },
} satisfies Record<string, CheckedSource>;
export type SourceId = keyof typeof sources;

export const STATUS_LABELS = { yes: "Yes", part: "Partly", no: "No", none: "None found" } as const;
export interface Answer { status: keyof typeof STATUS_LABELS; text: string }

export const NEEDS = {
  time: "Limit screen time",
  apps: "Block or approve apps",
  web: "Filter websites",
  location: "See where they are",
  messages: "Read messages, or be warned about them",
} as const;
export type NeedId = keyof typeof NEEDS;
export const NEED_IDS = Object.keys(NEEDS) as NeedId[];

export interface Tool {
  id: string;
  name: string;
  kind: string;
  /** Devices on the family map that this tool comes with or is made for. */
  devices: DeviceId[];
  needs: Record<NeedId, Answer>;
  /** What it doesn't show, or where it stops working. */
  misses: string[];
  /** What the child sees, and whether they have a say. */
  child: string;
  uk: string;
  start: { text: string; source: SourceId };
  sources: SourceId[];
}

export const tools: Tool[] = [
  {
    id: "apple", name: "Apple Screen Time", kind: "Built in to iPhones, iPads and Macs", devices: ["iphone", "ipad", "mac"],
    needs: {
      time: { status: "yes", text: "Set limits for apps and for time on the device." },
      apps: { status: "yes", text: "Approve apps before they’re used." },
      web: { status: "yes", text: "Choose which websites they can open." },
      location: { status: "part", text: "Through Find My. Each person chooses whether to share, and can stop at any time." },
      messages: { status: "part", text: "You choose who they can communicate with in Phone, FaceTime and Messages. Communication Safety blurs nude pictures and videos and warns your child. From version 27 of Apple’s software it also looks for gore and violence, but only in FaceTime video messages, not live calls. Your child can still choose to look, but if you set a Screen Time passcode, a child under 13 needs it first. The pages we read don’t say you can read messages." },
    },
    misses: [
      "It needs a Child Account in Family Sharing, and an Apple device for your child.",
      "Communication Safety works in Messages, AirDrop, FaceTime and some other apps, not everywhere.",
    ],
    child: "Communication Safety talks to your child directly, on their device. Apple says it isn’t told what was found, but your child can choose to report nudity to Apple.",
    uk: "Yes. Apple’s UK support pages cover it.",
    start: { text: "Apple’s steps for setting it up", source: "mon-apple-screen-time" },
    sources: ["mon-apple-screen-time", "mon-apple-communication", "mon-apple-location"],
  },
  {
    id: "google", name: "Google Family Link", kind: "From Google, for Android phones, tablets and Chromebooks. Fire tablets have Amazon’s own controls", devices: ["android-phone", "android-tablet", "chromebook"],
    needs: {
      time: { status: "part", text: "On supervised devices. Time limits don’t apply on an iPhone." },
      apps: { status: "part", text: "On supervised devices. App controls don’t apply on an iPhone." },
      web: { status: "part", text: "Filters for Chrome, Google Search and Google Play. On an iPhone, website filters can work while your child is signed in to Chrome with their supervised account. They don’t apply if your child signs out or uses another browser." },
      location: { status: "part", text: "For their Android device only." },
      messages: { status: "no", text: "Google says you can’t read emails or messages, or listen to calls. You can manage who they call and text in some apps." },
    },
    misses: [
      "If you add it to an account your child already has, you can’t see their screen, past searches, Chrome history or YouTube watch history.",
      "If your child uses an iPhone, most of the controls don’t reach it.",
    ],
    child: "From 13, your child can ask to stop. Until they’re 18, a parent has to approve that. You’re both told when it stops.",
    uk: "Yes. Google’s UK pages cover it.",
    start: { text: "Google’s steps for adding supervision", source: "mon-google-supervision" },
    sources: ["mon-google-supervision", "mon-google-faq"],
  },
  {
    id: "microsoft", name: "Microsoft Family Safety", kind: "From Microsoft, for Windows, Xbox and Android", devices: ["windows", "xbox"],
    needs: {
      time: { status: "part", text: "For connected Windows, Xbox and Android devices. Phone limits only work on Android." },
      apps: { status: "part", text: "You repeat the steps for each app, each device and each child." },
      web: { status: "part", text: "Works in Microsoft Edge. Other browsers need blocking separately." },
      location: { status: "none", text: "The UK set-up page we read doesn’t mention location." },
      messages: { status: "none", text: "The pages we read cover apps, websites, searches and time, not messages." },
    },
    misses: [
      "Website and search reports only come from Microsoft Edge, and only while your child is signed in.",
      "Activity in other browsers isn’t reported.",
    ],
    child: "Your child joins your family group with their own Microsoft account.",
    uk: "Yes. Microsoft’s UK support pages cover it.",
    start: { text: "Microsoft’s steps for setting it up", source: "mon-ms-setup" },
    sources: ["mon-ms-setup", "mon-ms-time", "mon-ms-block-apps", "mon-ms-activity"],
  },
  {
    id: "qustodio", name: "Qustodio", kind: "A separate app, with free and paid plans", devices: [],
    needs: {
      time: { status: "yes", text: "Daily limits and set times without screens." },
      apps: { status: "yes", text: "Block apps or limit time in them." },
      web: { status: "yes", text: "Filter and block websites." },
      location: { status: "yes", text: "See where your child’s phone is." },
      messages: { status: "part", text: "The paid plan can show text messages, and send alerts about worrying messages in some apps. It doesn’t show you every message." },
    },
    misses: [
      "On an iPhone, alerts work through Qustodio’s own keyboard and pick up what your child types, not what others send them.",
      "Seeing texts on an iPhone needs a Windows or Mac computer as well.",
      "On an iPhone, internet traffic goes through Qustodio’s servers. Some networks won’t allow that, and the timeline can show activity your child didn’t start.",
    ],
    child: "Your child can see their time left. They usually see a message if something is blocked. It can be hidden on a computer but not on a phone or tablet, and Qustodio suggests sitting down together to agree the rules.",
    uk: "We didn’t find a page that says so outright. Check with Qustodio before you pay.",
    start: { text: "Qustodio’s list of features", source: "mon-qustodio-features" },
    sources: ["mon-qustodio-features", "mon-qustodio-android-messages", "mon-qustodio-ios-messages", "mon-qustodio-alerts", "mon-qustodio-child-view", "mon-qustodio-hide"],
  },
  {
    id: "norton", name: "Norton Family", kind: "A separate, paid app", devices: [],
    needs: {
      time: { status: "yes", text: "On Windows, Android, iPhone and iPad." },
      apps: { status: "part", text: "On Android and Windows, not on iPhone or iPad." },
      web: { status: "yes", text: "On Windows, Android, iPhone and iPad. For web monitoring on iPhone and iPad, use Norton Family’s browser. Norton recommends it on Android too. Search and YouTube reports need Norton’s browser on mobile or its browser extension on Windows." },
      location: { status: "yes", text: "An approximate location for your child’s device." },
      messages: { status: "no", text: "Norton says text message supervision is currently switched off." },
    },
    misses: [
      "It doesn’t work on a Mac.",
      "It reports videos watched on the YouTube website, not in the YouTube app.",
    ],
    child: "The pages we read don’t explain what your child sees day to day, so tell them yourself.",
    uk: "Yes. It’s sold on Norton’s UK site.",
    start: { text: "Norton’s UK page", source: "mon-norton-uk" },
    sources: ["mon-norton-uk", "mon-norton-features"],
  },
  {
    id: "life360", name: "Life360", kind: "A location-sharing app for families, with free and paid plans", devices: [],
    needs: {
      time: { status: "none", text: "It’s for sharing location, not for limiting screen time." },
      apps: { status: "none", text: "We found nothing about blocking apps." },
      web: { status: "none", text: "We found nothing about filtering websites." },
      location: { status: "yes", text: "This is its main job. It can also show trips and driving." },
      messages: { status: "none", text: "We found nothing about seeing messages in other apps." },
    },
    misses: [
      "Anyone in the group can pause their location. The rest of the group sees that it’s paused.",
      "Turning sharing off doesn’t delete the location history already collected. A check-in, SOS or detected crash can still share where someone is.",
      "Check the privacy settings together, because there are choices about ads and how data is used.",
    ],
    child: "Everyone in the group uses the same app, and each person controls their own sharing.",
    uk: "Yes. It has a UK site.",
    start: { text: "Life360’s UK page", source: "mon-life360-uk" },
    sources: ["mon-life360-uk", "mon-life360-control", "mon-life360-sharing"],
  },
];

/** Our own set-up guides for the free controls, matched to devices on the family map. */
export const SETUP_GUIDES: { href: string; label: string; devices: DeviceId[] }[] = [
  { href: "/guides/first-iphone", label: "iPhone", devices: ["iphone"] },
  { href: "/guides/first-android", label: "Android phone or tablet", devices: ["android-phone", "android-tablet"] },
  { href: "/guides/tablets", label: "iPad or Fire tablet", devices: ["ipad", "android-tablet"] },
  { href: "/guides/windows-pc", label: "Windows laptop or PC", devices: ["windows"] },
  { href: "/guides/mac-screen-time", label: "Mac", devices: ["mac"] },
  { href: "/guides/chromebook", label: "Chromebook", devices: ["chromebook"] },
  { href: "/guides/game-consoles", label: "Xbox, PlayStation or Switch", devices: ["xbox", "playstation", "switch"] },
];

/** Apps a parent may come across that we haven't read up on. Named so nobody thinks we've judged them. */
export const NOT_CHECKED = ["mSpy", "Safe Vision", "SafetyMode", "FamiSafe", "Kids360", "Mobicip", "Net Nanny"] as const;

export const AGE_ADVICE = [
  { title: "Under 13", text: "Start with the free controls already on the device. Tell your child what’s switched on, in words they understand." },
  { title: "13 to 15", text: "Choose the controls together. Agree what you’ll look at, what stays private, and when you’ll loosen things." },
  { title: "16 and over", text: "Internet Matters says heavy monitoring rarely works at this age. Agreeing a few rules, such as sharing location on nights out, is more realistic." },
] as const;

export const BEFORE_YOU_PAY = [
  "Does it do what you need on your child’s exact phone or tablet? Many features work on Android but not on an iPhone.",
  "Have you tried the free controls that came with the device first?",
  "What does the company collect about your child, where does it go, and how do you delete it?",
  "How do you cancel, and does the free trial turn into a paid plan?",
] as const;
