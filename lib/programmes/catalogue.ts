/**
 * Household programmes (Team 11): guided plans for a life event, from getting ready to about a month on.
 *
 * A programme is worked out from the household map each time and never stored. Only which programme was started,
 * for whom, the fixed choice it was started with (a device, an AI tool or a console from the map's catalogue), and
 * the days steps were marked done are stored (lib/programmes/state.ts). Copy rules: calm and specific, no "safe" (except shared emergency words copied as the emergency thread settled them),
 * "protected" or "guarantee", no claims that an app or tool suits an age, and no names.
 */
import { AI_TOOLS, CONSOLES, DEVICES, isMobile, type AiToolId, type DeviceId } from "../household/catalogue";
import { approved } from "../household/copy";
import type { Pillar } from "../household/plan";
import { isViewer, personPhrase, type HouseholdMap, type Person, type PersonId } from "../household/state";

/**
 * Where a phone stays overnight, not where it charges: London Fire Brigade advises against charging overnight (Astra R40
 * J01-10). CLM-422-407 and 408, group overnight-place, pending; closed, neither line shows and nothing about charging does.
 */
export const OVERNIGHT = {
  controls: "Agree where it stays overnight. Outside the bedroom is easiest to keep to.",
  quiet: "Choose a time phones go quiet, and where they stay overnight.",
} as const;

/**
 * An instruction to call back, always after Ben's signed landline line (CLM-3635, reused from its shared source), because
 * the line they rang may still be connected to the scammer (Astra Q17 J01-8, as the household plan does). Only with group
 * programme-landline open (CLM-422-475, pending); closed, no callback instruction shows at all, so none comes before
 * the precaution. Never before a 999 line: no step that calls back has one.
 */
/**
 * Astra roll-44 Q01 J01-1 (CLM-422-475): the line check rings someone else, never the person whose voice may be copied,
 * and applies whenever the same landline is used. The same words as the code word page (CLM-422-488, roll-41 J01-1).
 */
export const PROGRAMME_LANDLINE = "Use a different phone line if you can. If you use the same landline, wait at least 10 to 15 minutes after hanging up, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. The scammer may still be connected.";
const callBack = (step: string): string[] => approved("programme-landline") ? [PROGRAMME_LANDLINE, step] : [];

/**
 * Shared words item 4 (28 Dec), word for word, after the missing-child line, keeping the emergency instruction first
 * (Astra Q17 J01-11). CLM-422-476, group travel-ni, pending; closed, neither it nor 101 shows (MISSING_CHILD, roll-44 Q06 J01-7).
 */
export const NI_101 = "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";

/**
 * The bank-call rule, both versions (Astra roll-44 Q06 J01-6): hang up, then the shared landline line (PROGRAMME_LANDLINE,
 * CLM-422-475, never retyped) before calling the bank back, because two handsets can share the line they rang. Closed,
 * only "hang up" shows: no instruction to call back comes without the precaution.
 */
export const BANK_CALL = (): string[] => [
  "If a call says it’s the bank, hang up.",
  ...callBack("Then call the number on the back of the card, or dial 159 yourself if your bank takes part. Your provider may charge for 159."),
];

/**
 * The travel plan's missing-child line (Astra roll-44 Q06 J01-7). 101 and Northern Ireland's exception (NI_101) only ever
 * show together, both behind travel-ni, with the 999 instruction first. Closed, the line keeps its 999 instruction and
 * leaves out 101, so nobody is given 101 without the exception (CLM-422-508).
 */
export const MISSING_CHILD = (): string[] => approved("travel-ni")
  ? ["Child missing? Call 999 now if they’re a young child, may be in danger, or you’re not sure. Otherwise call 101 now. You don’t have to wait 24 hours. Abroad, use the local emergency number.", NI_101]
  : ["Child missing? Call 999 now if they’re a young child, may be in danger, or you’re not sure. You don’t have to wait 24 hours. Abroad, use the local emergency number."];

/**
 * A "new number" asking for money (Astra roll-44 Q06 J01-6): the instruction to call a trusted number is limited to
 * messages, so nobody is told to call back on a landline the scammer may still hold (CLM-422-507, group travel-message).
 * Closed, the line keeps only its warning, with no instruction to call (CLM-422-509).
 */
export const NEW_NUMBER = (): string => approved("travel-message")
  ? "A text or WhatsApp message from a “new number” asks for money? Don’t use that number to check. Call the person’s saved number or someone else you trust before sending anything."
  : "A “new number” asks for money? Don’t use that number to check.";

export const PROGRAMME_IDS = ["new-device", "first-ai-app", "secondary-school", "relative-online", "travel", "new-console"] as const;
export type ProgrammeId = (typeof PROGRAMME_IDS)[number];

/** When a step belongs. Offsets are days from the day the programme was started. */
export const PHASES = {
  before: { label: "Before it starts", offset: 0 },
  "day-one": { label: "On the day", offset: 0 },
  "first-weeks": { label: "In the first two weeks", offset: 3 },
  later: { label: "After a month", offset: 30 },
} as const;
export type Phase = keyof typeof PHASES;

export interface ProgrammeStep {
  /** Fixed per programme. Stored as the key of a done mark, so never reuse an id for a different step. */
  id: string;
  phase: Phase;
  title: string;
  why: string;
  steps: string[];
  minutes: number;
  pillar: Pillar;
  link?: { href: string; label: string };
}

/** Devices a "new device" programme can be for: phones, tablets and computers. Consoles have their own programme. */
export const NEW_DEVICES = ["iphone", "android-phone", "ipad", "android-tablet", "windows", "mac", "chromebook", "basic-phone"] as const satisfies readonly DeviceId[];
export type NewDevice = (typeof NEW_DEVICES)[number];
export type ConsoleId = "playstation" | "xbox" | "switch" | "pc-games";

export type Pick = NewDevice | AiToolId | ConsoleId;

export interface Context {
  map: HouseholdMap;
  /** Absent for a whole-household programme. */
  person?: Person;
  pick?: string;
  /** Who is reading, on a shared plan (null or absent: the map's "you" entry), so the steps say "you" to the right adult. */
  viewer?: PersonId | null;
}

export interface Programme {
  id: ProgrammeId;
  title: string;
  /** One line on the programme card. */
  lead: string;
  /** Who it can be started for, shown when nobody on the map fits. */
  forWhom: string;
  /** Whole household (travel) rather than one person. */
  household?: true;
  /** Can it be started for this person? */
  fits?: (person: Person) => boolean;
  /** Does a run already started stay with this person? Absent: the same rule as `fits`. */
  keeps?: (person: Person) => boolean;
  /** A fixed choice asked when starting, from the map's own catalogue. */
  pick?: { question: string; options: (person: Person) => Partial<Record<Pick, string>> };
  /** Every step id the programme can ever produce, for the stored-state reader. */
  stepIds: readonly string[];
  steps: (context: Context) => ProgrammeStep[];
}

const isChild = (p?: Person) => p?.role === "child";
const apple = (d?: string) => d === "iphone" || d === "ipad" || d === "mac";
const google = (d?: string) => d === "android-phone" || d === "android-tablet" || d === "chromebook";

/** "you", "your child", "your grandparent": the map's own words for a person, never a name. */
function words(context: Context) {
  const person = context.person;
  const label = person ? personPhrase(context.map, person, context.viewer) : "everyone";
  // "self": the person this run is for is the adult reading it (the map's "you" entry, or the viewer on a shared plan).
  const self = !!person && isViewer(context.map, person, context.viewer);
  return {
    label,
    self,
    with: self ? "" : ` with ${label}`,
    their: self ? "your" : `${label}’s`,
    them: self ? "you" : label,
  };
}

function controlsLink(device?: string): ProgrammeStep["link"] {
  if (device === "mac") return { href: "/guides/mac-screen-time", label: "Open the Mac Screen Time guide" };
  if (device === "windows") return { href: "/guides/windows-pc", label: "Open the Windows computer guide" };
  if (device === "chromebook") return { href: "/guides/chromebook", label: "Open the Chromebook guide" };
  if (device === "android-tablet") return { href: "/guides/tablets", label: "Open the tablet guide, with Fire set-up" };
  if (apple(device)) return { href: "/library/platforms/apple-screen-time", label: "Open the Screen Time guide" };
  if (google(device)) return { href: "/library/platforms/google-family-link", label: "Open the Family Link guide" };
  return { href: "/library/first-phone", label: "Open the set-up walkthrough" };
}

/** The line that makes a child's account, true for every kind of device the choice covers. */
function childAccount(device?: string): string {
  if (apple(device)) return "If not, add a child Apple Account in your Family Sharing group. A teenager with their own account may be able to join it instead.";
  if (device === "android-tablet") return "If not, use a Google child account with Family Link on an Android tablet, or an Amazon Kids child profile on a Fire tablet.";
  if (google(device)) return "If not, make a child Google Account in Family Link. A teenager with their own account has to agree to supervision.";
  return "If not, give them a separate child account, so family controls can apply.";
}

function updatesLine(device?: string): string {
  if (device === "chromebook") return "A Chromebook updates itself, but not for ever. In Settings, open About ChromeOS, then Additional details. Check when updates end under Update schedule.";
  if (device === "windows") return "Open Settings, then Windows Update. Resume updates if paused, check for updates and restart if asked.";
  return "Turn on automatic updates in the device’s settings.";
}

function findLine(device?: string): string {
  if (apple(device)) return "Check Find My is on, so a lost device can be found or erased.";
  if (device === "android-phone") return "Check Find Hub (called Find My Device on older phones) is on, so a lost device can be found or erased.";
  if (device === "android-tablet") return "On an Android tablet, check Find Hub is on. On a Fire tablet, check what Amazon offers for a lost device.";
  if (device === "chromebook") return "Find Hub and Family Link don’t show where a Chromebook is. If it goes missing, sign it out from the Google Account.";
  return "Check the device’s own find-or-erase feature is on, if it has one.";
}

/* ---------- New device ---------- */

function newDevice(context: Context): ProgrammeStep[] {
  const w = words(context);
  const device = context.pick as NewDevice | undefined;
  const name = device === "basic-phone" ? "basic mobile" : device ? DEVICES[device] : "new device";
  const child = isChild(context.person);
  const older = context.person?.role === "older";
  const basic = device === "basic-phone";
  const steps: ProgrammeStep[] = [];

  if (!basic) steps.push({
    id: "account", phase: "before", pillar: "setup", minutes: 10,
    title: child ? `Decide which account the ${name} signs in with` : `Check the account the ${name} will use`,
    why: "The main account unlocks email, photos and backups. Choosing it before setup saves undoing it later.",
    steps: child
      ? [
        "First check whether they already have their own account and are in a family group.",
        childAccount(device),
        "Use their real date of birth. Before moving an account between family groups or homes, check what changes.",
      ]
      : [
        "Use the person’s own account, not a shared one.",
        "Check the recovery phone number and email are ones still in use.",
      ],
    link: { href: "/library/household", label: "Note it on the household map" },
  });

  steps.push({
    id: "old-device", phase: "before", pillar: "setup", minutes: 15,
    title: "Clear the old device before it’s passed on or sold",
    why: "A phone, tablet or computer that changes hands still signed in can open someone’s email, photos and payments.",
    steps: [
      "First back up everything you want to keep. Check your photos, contacts and other files on the new device. If there’s a memory card, first check you have a working backup of the files you need. Follow the maker’s steps to decrypt it if needed and eject it in Settings.",
      "Move any phone numbers you’re keeping. Check banking and sign-in codes work on the new device before continuing. Switch the phone off before taking out any physical SIM or memory card.",
      "On the device you’re handing over, turn off Stolen Device Protection first if it’s an iPhone and that setting is on. Turn off Find My on Apple devices. Sign out of your accounts. On Android, remove your Google accounts from the old device in Settings.",
      "If a number you’re keeping hasn’t moved successfully, stop and contact your network. Then follow the maker’s steps to erase the old device, including all your eSIMs on it. It should restart at the welcome screen.",
      "On an iPhone: Settings, General, Transfer or Reset iPhone, Erase All Content and Settings. On a Google Pixel: Settings, System, Reset options, Erase all data (factory reset).",
    ],
  });

  steps.push(basic ? {
    id: "basics", phase: "day-one", pillar: "setup", minutes: 10,
    title: `Check the lock and settings on the ${name}`,
    why: "What a basic mobile can do differs by model. A short look shows what it has.",
    steps: ["If it has a screen lock, set a private PIN.", "Check calls and texts work. If it can go online, check its internet settings."],
  } : {
    id: "basics", phase: "day-one", pillar: "setup", minutes: 10,
    title: `Turn on a screen lock and automatic updates on the ${name}`,
    why: "A screen lock helps keep a lost device closed. Updates fix known weaknesses that malware and some scams use.",
    steps: [
      "Set a private passcode. Only the owner adds their own fingerprint or face. For a child, check the maker’s age advice first.",
      updatesLine(device),
      findLine(device),
    ],
  });

  if (child && !basic) steps.push({
    id: "controls", phase: "day-one", pillar: "setup", minutes: 30,
    title: `Set up family controls with ${w.label}, device in hand`,
    why: "Doing it together means they know what’s on and why, and you can agree the settings rather than impose them.",
    steps: [
      "Open the guide next to the device and go through it together.",
      ...(device === "android-tablet" ? ["On an Android tablet, use Family Link. On a Fire tablet, use Amazon Kids and its Parent Dashboard."] : []),
      "Check content limits, buying and who can contact them. Check each app and game too.",
      // Where it stays overnight, never where it charges (London Fire Brigade; Astra R40 J01-10). Closed: no line.
      ...(approved("overnight-place") ? [OVERNIGHT.controls] : []),
    ],
    link: controlsLink(device),
  });

  steps.push({
    id: "numbers", phase: "day-one", pillar: "spot", minutes: 10,
    title: `Save the family’s numbers on the ${name}`,
    why: `The callback rule only works if the real numbers are already saved, under names ${w.self ? "you" : "they"} recognise.`,
    steps: [
      w.self ? "Save the numbers of the people you’d check with, under names you’d recognise." : "Save the numbers of the people they’d check with, under names they’d recognise.",
      ...callBack("Agree the rule: if anyone asks for money, stop and check by calling a number you already trust."),
      child
        ? "Never share a password or code, or send a nude or sexual picture. If someone pushes or threatens you, tell a trusted adult. You won’t be in trouble."
        : "Never give anyone your password, PIN or sign-in code, or send an intimate picture because someone asks or threatens you.",
      older ? "Put the callback card by the phone too." : "Make the callback card if you haven’t yet.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  });

  if (older && !basic) steps.push({
    id: "readable", phase: "day-one", pillar: "setup", minutes: 15,
    title: "Make it easy to read and use",
    why: "If the screen is hard to read, people tap things they didn’t mean to, and warnings get missed.",
    steps: w.self ? [
      "Turn up the text size in the display or accessibility settings.",
      "Put the apps you’ll use most somewhere easy to reach, like the home screen or Start menu.",
      "If it helps, ask someone you trust to sit with you. Do each step yourself and keep passwords and codes private.",
    ] : [
      "Turn up the text size in the display or accessibility settings.",
      "Put the apps they’ll use most somewhere easy to reach, like the home screen or Start menu.",
      "Let them choose and make the changes themselves. Look away while they type passwords or codes.",
    ],
  });

  if (!basic) steps.push({
    id: "apps", phase: "first-weeks", pillar: child ? "setup" : "spot", minutes: 15,
    title: `Look at which apps arrived on the ${name}`,
    why: "The first week is when apps get added in a hurry. A look now catches the ones nobody chose.",
    steps: child
      ? [`Ask ${w.label} to show you what they’ve added.`, "For each app with chat, check who can message them, using its guide.", "Add any new rule to your family pact."]
      : [
        w.self ? "Go through your apps." : "Go through the apps together. The owner decides what goes.",
        "Before removing one, check what it does and that you can still sign in without it.",
        "Removing an app doesn’t cancel a subscription.",
        "Check none was installed from a link in a message.",
      ],
    link: child ? { href: "/library/platforms", label: "Find an app’s guide" } : undefined,
  });

  steps.push({
    id: "practice", phase: "first-weeks", pillar: "spot", minutes: 10,
    title: child ? `Try a made-up “hi Mum” text with ${w.label}` : `Go through a made-up scam text${w.with}`,
    why: "A new number or a new phone is exactly the story these texts use. Seeing one first makes the real one easier to spot.",
    steps: w.self
      ? ["Read the guide.", "Ask yourself: who could you call back to check, on a number you already have?"]
      : ["Read the guide together.", "Ask: who could we call back to check, on a number we already have?"],
    link: { href: "/guides/hi-mum-texts", label: "Open the “hi Mum” texts guide" },
  });

  steps.push({
    id: "recheck", phase: "later", pillar: "setup", minutes: 15,
    title: `Look at the ${name} again${w.with}`,
    why: basic ? "A short look after a month can help you spot anything that isn’t working." : "Updates and new apps change settings. A short look after a month catches what moved.",
    steps: [
      ...(basic
        ? ["Check the saved numbers still work, and the lock if it has one."]
        : child
          ? ["Go through the family controls again, together.", "Ask what’s been good and what’s been annoying. Adjust one setting if it helps."]
          : ["Check updates are still on and the screen lock is set."]),
      ...(child && !basic ? [] : [w.self ? "If anything has been confusing or worrying, talk it through with someone in the household." : "Ask if anything has been confusing or worrying."]),
    ],
    link: child && !basic ? controlsLink(device) : undefined,
  });
  return steps;
}

/* ---------- First AI app ---------- */

function firstAiApp(context: Context): ProgrammeStep[] {
  const w = words(context);
  // Two of the map's labels don't read well mid-sentence.
  const tool = context.pick === "voice-assistant" ? "the voice assistant" : context.pick === "meta-ai" ? "Meta AI"
    : context.pick && context.pick in AI_TOOLS ? AI_TOOLS[context.pick as AiToolId] : "the AI tool";
  const child = isChild(context.person);
  const steps: ProgrammeStep[] = [{
    id: "terms", phase: "before", pillar: "grow", minutes: 10,
    title: `Check the age and account rules for ${tool}`,
    why: "Each AI tool sets its own age rules and terms. Some are for adults only.",
    steps: [
      "Read the age, account and parental permission rules in the provider’s own help pages or terms.",
      "Check what it saves, how to delete it, and whether chats or recordings are used to improve it. Check each privacy setting.",
      child
        ? "If the rules don’t allow your child to use it, stop here and finish this programme. Never change a date of birth to get in."
        : "Check whether there’s a charge or subscription before signing up.",
    ],
    link: { href: "/library/platforms/ai-chatbots", label: "Open the AI chatbots guide" },
  }];
  if (child) steps.push({
    id: "school", phase: "before", pillar: "grow", minutes: 10,
    title: "Check the school’s rule on AI before any homework",
    why: "Schools and exam boards set their own rules. Knowing them first avoids trouble over coursework.",
    steps: [
      "Before using AI for homework or assessed work, ask the teacher or check the school’s policy.",
      "The work must be their own. Where AI is allowed, they say how they used it, and keep what they asked and got back if required.",
      "If unsure, ask before using it.",
    ],
    link: { href: "/guides/ai-and-schoolwork", label: "Open the AI and schoolwork guide" },
  });
  steps.push({
    id: "together", phase: "day-one", pillar: "grow", minutes: 15,
    title: child ? `Use ${tool} together, if its rules allow` : w.self ? `Try ${tool} once, carefully` : `Try ${tool} together once`,
    why: "Seeing how it answers, and how it can sound sure when it’s wrong, is the best introduction.",
    steps: [
      ...(child ? ["Only do this if its age rules allow your child to use it."] : []),
      w.self ? "Ask it something you already know the answer to, and see how it does." : "Ask it something you both already know the answer to, and see how it does.",
      "Ask it something you haven’t told it, like a word you’ve just written on paper.",
      "Does it say it doesn’t know, or guess? A confident answer can still be wrong.",
    ],
  }, {
    id: "never", phase: "day-one", pillar: "grow", minutes: 5,
    title: `Agree what never goes into ${tool}`,
    why: "Chat tools can keep what you type. Some things are better kept out from the start.",
    steps: child
      ? ["Full name, school, address and photos of themselves stay out.", "So do passwords and codes, and other people’s details.", "If it says something odd or upsetting, stop and tell an adult."]
      : ["Bank details, passwords and codes stay out.", "So do other people’s personal details and photos of children."],
  });
  if (child) steps.push({
    id: "pact", phase: "day-one", pillar: "grow", minutes: 15,
    title: `Agree family rules for ${tool}`,
    why: "Rules they helped write are the ones that stick.",
    steps: ["Skip this if its rules don’t allow them to use it.", "Discuss when this tool can help and when to ask an adult instead.", "Write down your rules and put them where you’ll both see them."],
    link: { href: "/guides/ai-and-schoolwork", label: "Read the AI and schoolwork guide" },
  });
  steps.push({
    id: "check-answer", phase: "first-weeks", pillar: "spot", minutes: 10,
    title: "Check one of its answers against a second source",
    why: "AI tools can make things up. The habit of checking one answer is worth more than any setting.",
    steps: [
      ...(child ? ["Skip this if its rules don’t allow them to use it."] : []),
      `Pick something ${tool} told ${w.them} this week.`,
      "Find the same fact in a book, an official site or from someone who knows.",
      "Talk about what you found, whichever way it went.",
    ],
  }, {
    id: "show-me", phase: "later", pillar: "grow", minutes: 15,
    title: child ? `Ask ${w.label} to show you how they use ${tool} now` : `Look back at how ${tool} is going`,
    why: "A month in, use has settled. Seeing it tells you more than any setting.",
    steps: child
      ? ["Skip this if its rules don’t allow them to use it.", "Let them lead. Ask what it’s good for and what it got wrong.", "Check the pact still fits, and change it if it doesn’t."]
      : w.self
        ? ["Is anything going in that shouldn’t?", "Check the history and privacy settings are still how you left them."]
        : ["Ask if anything is going in that shouldn’t.", "Ask them to check their own history and privacy settings. They choose what to show you."],
  });
  return steps;
}

/* ---------- Starting secondary school ---------- */

function secondarySchool(context: Context): ProgrammeStep[] {
  const w = words(context);
  const phone = context.person?.devices.find(isMobile);
  return [{
    id: "phone-decision", phase: "before", pillar: "setup", minutes: 20,
    title: phone ? "Check the phone is set up for the school year" : "Decide about a phone for the journey to school",
    why: "Many children get a first phone or more freedom at this point. Deciding calmly, before term starts, beats deciding at the school gate.",
    steps: phone
      ? [
        phone === "basic-phone" ? "Check calls, texts and saved numbers work." : "Run the set-up walkthrough again with the phone in hand.",
        "Check your school’s term dates and its rules on phones.",
      ]
      : ["Read the first-phone walkthrough together.", "A basic phone for calls and texts is a fine first step.", "Check your school’s term dates and its rules on phones."],
    link: { href: "/library/first-phone", label: "Open the first-phone walkthrough" },
  }, {
    id: "group-chat", phase: "before", pillar: "setup", minutes: 15,
    title: "Agree rules for class and friendship chats",
    why: "New group chats can get big fast, with people your child doesn’t know. Agreeing how they’ll handle one first helps.",
    steps: [
      "Your child doesn’t need a group chat. Check each app’s minimum age first.",
      "Under 13, only use WhatsApp with a parent-managed account. If that isn’t offered, wait until 13.",
      "If they join a chat, agree they can mute it or leave it, and that you won’t be cross.",
      "Agree that replies can wait until morning.",
    ],
    link: { href: "/library/platforms/whatsapp", label: "Open the WhatsApp guide" },
  }, {
    id: "lost-phone", phase: "before", pillar: "spot", minutes: 10,
    title: "Agree what happens if the phone is lost or a message asks for money",
    why: "Children travelling on their own are a story scammers use: “I’ve lost my phone, this is my new number.”",
    steps: [
      "Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.",
      "If the phone is lost, your child goes somewhere with people, such as a shop or school, and asks a trusted adult for help.",
      "An adult locks the phone if they can and tells the mobile provider. If it has banking apps or payment cards on it, contact each bank or card provider straight away.",
      "Agree the callback rule and a family code word, said out loud and not written on the card.",
      "Make sure they know one number by heart, or keep it on paper in their bag.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "school-ai", phase: "before", pillar: "grow", minutes: 10,
    title: "Find the school’s rules on AI for homework",
    why: "Rules differ between schools and subjects. Knowing them before AI is used for homework avoids trouble later.",
    steps: ["Read the guide together.", "Before using AI for any homework, ask the teacher or check the school’s AI policy.", "Add the rule to your family pact."],
    link: { href: "/guides/ai-and-schoolwork", label: "Open the AI and schoolwork guide" },
  }, {
    id: "quiet-hours", phase: "day-one", pillar: "setup", minutes: 10,
    title: "Set quiet hours for school nights",
    why: "Late messages from a big new chat are a common reason for tired mornings.",
    // Never where phones go to charge (Astra R40 J01-10). Closed: only the adults' rule.
    steps: [...(approved("overnight-place") ? [OVERNIGHT.quiet] : []), "Agree a rule for the adults too."],
    link: { href: "/guides/screen-time-agreement", label: "Open the screen time agreement guide" },
  }, {
    id: "school-device", phase: "first-weeks", pillar: "setup", minutes: 10,
    title: "Understand any school laptop, tablet or app",
    why: "The school manages its own devices and accounts, so some settings are theirs, not yours.",
    steps: ["Read what the school can and can’t see.", "Agree when it’s used at home."],
    link: { href: "/library/platforms/school-devices", label: "Open the school devices guide" },
  }, {
    id: "check-in", phase: "later", pillar: "grow", minutes: 15,
    title: `Ask ${w.label} how school and friends are going`,
    why: "After about a month, a calm question makes the next one easier.",
    steps: [
      "Ask an open question, like: “How are friendships and any group chats going?”",
      "Listen more than you talk. Agree one change if they want one.",
      "If they have a phone, look at its settings together again.",
    ],
    link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" },
  }];
}

/* ---------- A relative going online ---------- */

function relativeOnline(context: Context): ProgrammeStep[] {
  const w = words(context);
  const older = context.person?.role === "older";
  if (w.self) return relativeOnlineSelf(older);
  return [{
    id: "ask-first", phase: "before", pillar: "setup", minutes: 10,
    title: `Ask ${w.label} what they want to be able to do`,
    why: "Video calls with grandchildren, or the bank app? Starting from what they want keeps it their device, not yours.",
    steps: [
      "Ask which two or three things matter most to them.",
      "Agree that you’ll show them, and they’ll do each step themselves.",
    ],
  }, {
    id: "recovery", phase: "before", pillar: "setup", minutes: 15,
    title: "Agree how they’d get back in if they’re locked out",
    why: "Being locked out after a forgotten password is a common reason people stop using a device. A way back in that they chose helps.",
    steps: [
      "Let them enter their own recovery details, using a phone number or email address they control where asked.",
      "If they’d like, add you as an Apple Recovery Contact, which helps them get back in without letting you see their account. Let them decide in private.",
      "Don’t add your own email or phone for recovery. That could let you reset their password.",
      "If it helps, they can note the account name at home, never with a password or code.",
    ],
    link: { href: "/library/household", label: "Note the account type on the household map" },
  }, {
    id: "readable", phase: "day-one", pillar: "setup", minutes: 15,
    title: "Make the device easy to read and use",
    why: "Bigger text and fewer icons mean fewer taps on the wrong thing.",
    steps: [
      "Turn up the text size in the display or accessibility settings.",
      "Put their two or three apps somewhere easy to reach.",
      "Ask before you look at their device. They set their own screen lock, out of your sight.",
      "Show them how to turn on automatic updates. They decide what changes.",
    ],
  }, {
    id: "numbers", phase: "day-one", pillar: "spot", minutes: 10,
    title: "Save the family’s numbers and leave the callback card",
    // No instruction to call back in the reason, and none in the steps before the landline line (Astra Q17 J01-8).
    why: "Caller ID and voices can be faked.",
    steps: [
      "Save family numbers under names they recognise.",
      // Closed, neither the callback nor any landline line shows: the old "only phone" precaution is gone (roll-44 Q06 J01-6).
      ...callBack("Agree: if anyone asks for money, hang up and call back on a number you already trust."),
      "Never give a caller a password, PIN or sign-in code.",
      "Leave the card by the phone.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "bank-rule", phase: "day-one", pillar: "spot", minutes: 5,
    title: "Agree the bank-call rule",
    why: "Calls that claim to be the bank or the police are a common way people are talked into moving money.",
    steps: [
      "A bank or the police will never ask you to move money to a “safe account”.",
      ...BANK_CALL(),
    ],
    link: { href: "/first-hour", label: "Open the first-hour steps" },
  }, {
    id: "practice", phase: "first-weeks", pillar: "spot", minutes: 15,
    title: "Look at a made-up scam message together",
    why: "Seeing a fake parcel or “new number” text first makes a real one easier to spot.",
    steps: ["Read the guide together.", "Ask: what would you do? Who would you call?"],
    link: { href: "/guides/parcel-texts", label: "Open the parcel texts guide" },
  }, {
    id: "follow-up", phase: "later", pillar: "setup", minutes: 20,
    title: `Check in with ${w.label} after a month`,
    why: "By now they’ll have questions. Answering them keeps them using it with confidence.",
    steps: [
      "Ask what’s been easy and what’s been confusing.",
      "If they’d like, check updates and installed apps together. They decide what changes.",
      ...(older ? ["Ask if they’d like their large-type page printed, and where they’d keep it."] : []),
    ],
    link: { href: "/library/household", label: "Open the household map" },
  }];
}

/**
 * The same programme, same step ids, when the person going online is the adult reading it (a shared plan).
 * Written to them, with whoever helps them named as the helper, never as "you".
 */
function relativeOnlineSelf(older: boolean): ProgrammeStep[] {
  return [{
    id: "ask-first", phase: "before", pillar: "setup", minutes: 10,
    title: "Decide what you want to be able to do",
    why: "Video calls with grandchildren, or the bank app? Starting from what you want keeps it your device.",
    steps: [
      "Pick the two or three things that matter most to you.",
      "If someone in the household is helping, ask them to show you, and do each step yourself.",
    ],
  }, {
    id: "recovery", phase: "before", pillar: "setup", minutes: 15,
    title: "Choose how you’d get back in if you’re locked out",
    why: "Being locked out after a forgotten password is a common reason people stop using a device. A way back in that you chose helps.",
    steps: [
      "Set up the recovery options your account offers, using a phone number or email address you control.",
      "If you’d like, add someone you trust as an Apple Recovery Contact, which helps you get back in without letting them see your account.",
      "Don’t use someone else’s email or phone for recovery. That could let them reset your password.",
      "Keep passwords and sign-in codes private. If it helps, note the account name at home.",
    ],
    link: { href: "/library/household", label: "Note the account type on the household map" },
  }, {
    id: "readable", phase: "day-one", pillar: "setup", minutes: 15,
    title: "Make the device easy to read and use",
    why: "Bigger text and fewer icons mean fewer taps on the wrong thing.",
    steps: [
      "Turn up the text size in the display or accessibility settings.",
      "Put your two or three apps somewhere easy to reach.",
      "Set your own screen lock privately, and turn on automatic updates.",
      "You decide what you want help with.",
    ],
  }, {
    id: "numbers", phase: "day-one", pillar: "spot", minutes: 10,
    title: "Save the family’s numbers and keep the callback card",
    why: "Caller ID and voices can be faked.",
    steps: [
      "Save family numbers under names you recognise.",
      ...callBack("Keep to the rule: if anyone asks for money, hang up and call back on a number you already trust."),
      "Never give a caller your password, PIN or sign-in code.",
      "Keep the card by the phone.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "bank-rule", phase: "day-one", pillar: "spot", minutes: 5,
    title: "Know the bank-call rule",
    why: "Calls that claim to be the bank or the police are a common way people are talked into moving money.",
    steps: [
      "A bank or the police will never ask you to move money to a “safe account”.",
      ...BANK_CALL(),
    ],
    link: { href: "/first-hour", label: "Open the first-hour steps" },
  }, {
    id: "practice", phase: "first-weeks", pillar: "spot", minutes: 15,
    title: "Look at a made-up scam message",
    why: "Seeing a fake parcel or “new number” text first makes a real one easier to spot.",
    steps: ["Read the guide.", "Ask yourself: what would you do? Who would you call?"],
    link: { href: "/guides/parcel-texts", label: "Open the parcel texts guide" },
  }, {
    id: "follow-up", phase: "later", pillar: "setup", minutes: 20,
    title: "Look back after a month",
    why: "By now you’ll have questions. Getting them answered keeps you using it with confidence.",
    steps: [
      "Note what’s been easy and what’s been confusing, and ask someone in the household about it.",
      "Check updates are on and nothing unexpected has been installed.",
      ...(older ? ["Print the large-type page if you’d like one."] : []),
    ],
    link: { href: "/library/household", label: "Open the household map" },
  }];
}

/* ---------- Travel ---------- */

function travel(): ProgrammeStep[] {
  return [{
    id: "backup", phase: "before", pillar: "setup", minutes: 15,
    title: "Back up everyone’s phone and check Find My or Find Hub",
    why: "Phones are more easily lost or broken on trips. A recent backup, and a way to find or erase the device, help keep photos and contacts from being lost too.",
    steps: [
      "Start backups a few days before, and check they finished.",
      "Keep important photos, contacts and travel documents somewhere else too.",
      "Check Find My (Apple) or Find Hub (Android) is on, where the phone has it.",
      "Check each person could get into their accounts without their phone.",
    ],
  }, {
    id: "numbers", phase: "before", pillar: "spot", minutes: 10,
    title: "Write the important numbers on paper",
    why: "If a phone or wallet goes missing, the numbers you need are usually on it.",
    steps: [
      "Write down the bank’s number for calling from abroad. It’s on the bank’s website or the back of the card.",
      "Add the numbers of two family members, and where you’re staying.",
      "Keep the paper apart from the phones and cards.",
    ],
  }, {
    id: "plan", phase: "before", pillar: "spot", minutes: 10,
    title: "Agree what to do if someone gets separated or a phone is lost",
    why: "A plan made calmly at home is easier to follow than one made in a crowd.",
    steps: [
      ...MISSING_CHILD(),
      "Pick a meeting point for each busy place. Agree to ask staff or a trusted adult for help.",
      "If a phone is lost or stolen, tell the mobile provider and lock it if you can. If it has banking apps or payment cards on it, contact each bank or card provider straight away.",
      NEW_NUMBER(),
    ],
    link: { href: "/code-word", label: "Check your callback card" },
  }, {
    id: "money", phase: "before", pillar: "setup", minutes: 10,
    title: "Check roaming charges and in-app spending",
    why: "Data and game purchases abroad can cost more than expected.",
    steps: [
      "Check what calls, texts and data cost where you’re going, including on ferries or cruises.",
      "Turn off data roaming if you don’t need it. Calls and texts may still cost money.",
      "On children’s devices, check purchase permissions, saved cards and in-game balances.",
    ],
  }, {
    id: "booking", phase: "before", pillar: "spot", minutes: 5,
    title: "Watch for booking and parcel texts",
    why: "When you’re expecting travel emails or parcels, it’s easy to tap a fake booking change or “missed delivery” text by mistake.",
    steps: [
      "Open the booking app or site yourself. Never use a link or number from a message.",
      "Asked for payment or card details, even inside the app? Check with the company using contact details you find yourself.",
    ],
    link: { href: "/guides/parcel-texts", label: "Open the parcel texts guide" },
  }, {
    id: "location", phase: "day-one", pillar: "setup", minutes: 5,
    title: "Decide about location sharing for the trip",
    why: "Sharing where you are can help in a busy place. Agreeing it together, and when it ends, keeps it fair.",
    steps: [
      // The warning comes before anything that starts or stops sharing, as in the step for getting home (Astra roll-109
      // Q02 J01-5, CLM-424-651).
      "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes. They may notice the change. England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you’re under 19: Childline, 0800 1111.",
      "It’s optional. Check who can already see each location, including family groups.",
      "Share only if everyone freely agrees. Set it to stop when the trip ends, or turn it off that day.",
      "Use a mobile data connection you trust for banking or payments.",
    ],
  }, {
    id: "after", phase: "later", pillar: "setup", minutes: 10,
    title: "When you get home: tidy up",
    why: "Trip settings left on, and card payments nobody checks, are easy to forget.",
    steps: [
      "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes. England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you’re under 19: Childline, 0800 1111.",
      "Otherwise, if safe, on the day you get home, turn off any trip-only location sharing. Don’t wait for this date.",
      "Check bank statements for anything you don’t recognise.",
      "Before removing a travel app, check you don’t need its tickets or sign-in codes. Cancel any subscription separately.",
    ],
  }];
}

/* ---------- A new console ---------- */

const CONSOLE_TOOL: Record<ConsoleId, string> = {
  playstation: "Family management on your PlayStation account, or the PlayStation Family app",
  xbox: "the Xbox Family Settings app",
  switch: "the Nintendo Switch Parental Controls app",
  "pc-games": "Steam Families, or the family settings in each launcher",
};

function newConsole(context: Context): ProgrammeStep[] {
  const w = words(context);
  const id = context.pick && (CONSOLES as readonly string[]).includes(context.pick) ? context.pick as ConsoleId : undefined;
  const name = id ? DEVICES[id] : "console";
  const tool = id ? CONSOLE_TOOL[id] : "the console maker’s family app";
  const account: Record<ConsoleId, string> = {
    playstation: `Use ${tool}.`,
    xbox: `Use ${tool}.`,
    switch: "In the adult administrator’s Nintendo Account, choose Family group, then Create family group if it’s your first member, or Add a member. For a new account for someone under 16, choose Create a child account. Then use the Nintendo Switch Parental Controls app.",
    "pc-games": `Use ${tool}. Steam Families needs the player’s own account.`,
  };
  const spending: Record<ConsoleId, string> = {
    playstation: "In Family Management, check their monthly spending limit is £0.",
    xbox: "Turn on “Ask a parent” for buying, and check any money already on their account.",
    switch: "In your Nintendo Account’s Family Group, choose their supervised account, tick Spending Restrictions, then select Save changes.",
    "pc-games": "Check the payment and purchase settings in every launcher. No one setting covers them all.",
  };
  return [{
    id: "child-account", phase: "before", pillar: "setup", minutes: 20,
    title: `Set up the right account for the ${name}`,
    why: "Most family controls, especially spending and chat limits, rely on a child account linked to yours. It’s much easier before the first game is played.",
    steps: [
      "Check the maker’s minimum age. If they’re too young for an account, stick to offline play.",
      id ? account[id] : `Use ${tool}.`,
      "Give the account the real date of birth, so age settings apply. An adult uses their own account.",
      "Keep your own account’s password to yourself.",
    ],
    link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
  }, {
    id: "free-stuff", phase: "before", pillar: "spot", minutes: 10,
    title: "Before online play, talk about “free” game currency and private chats",
    why: "Offers of free V-Bucks, Robux or skins are a common way to take accounts and passwords.",
    steps: [
      "Agree: never give anyone your password or sign-in code. Don’t follow links promising free currency or items.",
      "If someone asks you to move to a private chat, stop and tell a trusted adult. You can block and report them.",
      "You won’t be in trouble for asking for help.",
    ],
  }, {
    id: "spending", phase: "day-one", pillar: "setup", minutes: 10,
    title: "Control spending",
    why: "In-game purchases are designed to be quick. A limit or a request to you slows them down.",
    steps: [id ? spending[id] : "Check the spending limits or purchase approval.", "Check saved cards, balances and buying inside each game.", "Agree how they can ask, and how often."],
    link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
  }, {
    id: "chat", phase: "day-one", pillar: "setup", minutes: 10,
    title: `Choose who can chat and send friend requests to ${w.label}`,
    why: "Online games let strangers talk to players. Choosing the setting together means they know why.",
    steps: [
      "To start, switch chat off where you can, or limit it to people they actually know.",
      "Check the console, each game and any chat app: friend requests, voice, text and video.",
      ...(id === "switch" ? ["On Switch 2, check GameChat too."] : []),
      "Agree that friend requests from people they don’t know get checked with you.",
    ],
  }, {
    id: "play-time", phase: "day-one", pillar: "grow", minutes: 10,
    title: "Agree play time and where the console lives",
    why: "A clear stopping point, agreed in advance, saves arguments at the end of every game.",
    steps: [
      "Agree school-night and weekend limits together.",
      "If you set a timer, check whether it only warns or stops play, and whether it covers everyone who uses it.",
      "Allow time to save the game.",
    ],
  }, {
    id: "play-together", phase: "first-weeks", pillar: "grow", minutes: 20,
    title: `Play together for twenty minutes`,
    why: "Watching them play shows you who they talk to and what the game asks them to do. Settings alone don’t show that.",
    steps: [`Let ${w.label} choose the game and show you how it works.`, "Notice what the game asks them to buy or click."],
  }, {
    id: "recheck", phase: "later", pillar: "setup", minutes: 15,
    title: "Check spending, friends and settings after a month",
    why: "New games bring new settings and new friends. A look after a month catches what changed.",
    steps: ["Look at the purchase history together.", "Go through the friends list together.", "Adjust play time if it isn’t working."],
    link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
  }];
}

/* ---------- The list ---------- */

const ALL_DEVICES = () => Object.fromEntries(NEW_DEVICES.map((d) => [d, DEVICES[d]])) as Record<NewDevice, string>;
/** Devices already on the map for this person come first. */
const orderFor = <T extends string>(have: readonly string[], all: readonly T[]) => [...all.filter((x) => have.includes(x)), ...all.filter((x) => !have.includes(x))];

export const PROGRAMMES: Record<ProgrammeId, Programme> = {
  "new-device": {
    id: "new-device", title: "A new phone, tablet or computer",
    lead: "Set it up right on day one, clear the old one, and look again after a month.",
    forWhom: "Anyone on the map.",
    pick: {
      question: "Which device?",
      options: (person) => {
        const all = ALL_DEVICES();
        return Object.fromEntries(orderFor(person.devices, NEW_DEVICES).map((d) => [d, all[d]]));
      },
    },
    stepIds: ["account", "old-device", "basics", "controls", "numbers", "readable", "apps", "practice", "recheck"],
    steps: newDevice,
  },
  "first-ai-app": {
    id: "first-ai-app", title: "A first AI app",
    lead: "Check the age and account, try it together, agree what stays out, and check its answers.",
    forWhom: "Anyone on the map.",
    pick: {
      question: "Which AI tool?",
      options: (person) => Object.fromEntries(orderFor(person.ai, Object.keys(AI_TOOLS) as AiToolId[]).map((id) => [id, AI_TOOLS[id]])),
    },
    stepIds: ["terms", "together", "never", "pact", "school", "check-answer", "show-me"],
    steps: firstAiApp,
  },
  "secondary-school": {
    id: "secondary-school", title: "Starting secondary school",
    lead: "Phone, group chats, the journey and school AI rules, from before term to about a month in.",
    forWhom: "A child in the 10 or under, or 11 to 12, age band on the map.",
    fits: (person) => person.role === "child" && (person.ageBand === "5-10" || person.ageBand === "11-12"),
    // Growing into the next age band must not hide or delete the progress already made.
    keeps: (person) => person.role === "child",
    stepIds: ["phone-decision", "group-chat", "lost-phone", "quiet-hours", "school-ai", "school-device", "check-in"],
    steps: secondarySchool,
  },
  "relative-online": {
    id: "relative-online", title: "A relative going online",
    lead: "Set up a device its owner’s way, with a callback rule and a way back into the account.",
    forWhom: "An older relative or another adult on the map.",
    fits: (person) => person.role === "older" || person.role === "adult",
    stepIds: ["ask-first", "recovery", "readable", "numbers", "bank-rule", "practice", "follow-up"],
    steps: relativeOnline,
  },
  travel: {
    id: "travel", title: "A trip away",
    lead: "Backups, paper numbers, a plan for lost phones, and tidying up afterwards.",
    forWhom: "The whole household.",
    household: true,
    stepIds: ["backup", "numbers", "plan", "money", "booking", "location", "after"],
    steps: travel,
  },
  "new-console": {
    id: "new-console", title: "A new games console",
    lead: "Child account, spending, chat and play time, then a look back after a month.",
    forWhom: "A child on the map.",
    fits: (person) => person.role === "child",
    pick: {
      question: "Which console?",
      options: (person) => Object.fromEntries(orderFor(person.devices, CONSOLES as readonly ConsoleId[]).map((id) => [id, DEVICES[id]])),
    },
    stepIds: ["child-account", "spending", "chat", "play-time", "free-stuff", "play-together", "recheck"],
    steps: newConsole,
  },
};

export const fitsPerson = (programme: Programme, person: Person) => !programme.household && (programme.fits?.(person) ?? true);
export const keepsRun = (programme: Programme, person: Person) => !programme.household && ((programme.keeps ?? programme.fits)?.(person) ?? true);

/** Every value a stored pick can take, across all programmes. */
export const ALL_PICKS: readonly string[] = [...NEW_DEVICES, ...Object.keys(AI_TOOLS), ...CONSOLES];
export const pickAllowed = (id: ProgrammeId, pick: string) =>
  id === "new-device" ? (NEW_DEVICES as readonly string[]).includes(pick)
    : id === "first-ai-app" ? Object.prototype.hasOwnProperty.call(AI_TOOLS, pick)
      : id === "new-console" ? (CONSOLES as readonly string[]).includes(pick) : false;
