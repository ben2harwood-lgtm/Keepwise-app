/**
 * Household programmes (Team 11): guided plans for a life event, from the week before to a month after.
 *
 * A programme is worked out from the household map each time and never stored. Only which programme was started,
 * for whom, the fixed choice it was started with (a device, an AI tool or a console from the map's catalogue), and
 * the days steps were marked done are stored (lib/programmes/state.ts). Copy rules: calm and specific, no "safe",
 * "protected" or "guarantee", no claims that an app or tool suits an age, and no names.
 */
import { AI_TOOLS, CONSOLES, DEVICES, PHONES, type AiToolId, type DeviceId } from "../household/catalogue";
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
  /** A fixed choice asked when starting, from the map's own catalogue. */
  pick?: { question: string; options: (person: Person) => Partial<Record<Pick, string>> };
  /** Every step id the programme can ever produce, for the stored-state reader. */
  stepIds: readonly string[];
  steps: (context: Context) => ProgrammeStep[];
}

const isChild = (p?: Person) => p?.role === "child";
const youngest = (p?: Person) => p?.ageBand === "5-10";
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
  if (apple(device)) return { href: "/library/platforms/apple-screen-time", label: "Open the Screen Time guide" };
  if (google(device)) return { href: "/library/platforms/google-family-link", label: "Open the Family Link guide" };
  return { href: "/library/first-phone", label: "Open the set-up walkthrough" };
}

/* ---------- New device ---------- */

function newDevice(context: Context): ProgrammeStep[] {
  const w = words(context);
  const device = context.pick as NewDevice | undefined;
  const name = device ? DEVICES[device] : "new device";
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
        apple(device)
          ? "Make, or reuse, a child Apple Account inside your Family Sharing group, rather than an adult account."
          : google(device)
            ? "Make, or reuse, a child Google Account in Family Link, rather than an adult account."
            : "Use a separate child account rather than an adult one, so family controls can apply.",
        "Give the account the real date of birth. Age-based settings depend on it.",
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
    why: "A phone or tablet that changes hands still signed in can open someone’s email, photos and payments.",
    steps: [
      "Make sure the new device has everything you need from the old one first.",
      "Sign out of the main account, and turn off Find My on Apple devices.",
      "Then erase it: on an iPhone, Settings, General, Transfer or Reset iPhone, Erase All Content and Settings. On Android, Settings, System, Reset options, Erase all data.",
    ],
  });

  if (!basic) steps.push({
    id: "basics", phase: "day-one", pillar: "setup", minutes: 10,
    title: `Turn on a screen lock and automatic updates on the ${name}`,
    why: "A screen lock helps keep a lost device closed. Updates fix known weaknesses that malware and some scams use.",
    steps: [
      "Set a passcode, and fingerprint or face unlock if it has one.",
      "Turn on automatic updates in the device’s settings.",
      apple(device)
        ? "Check Find My is on, so a lost device can be found or erased."
        : google(device)
          ? "Check Find Hub (called Find My Device on older phones) is on, so a lost device can be found or erased."
          : "Check the device’s own find-or-erase feature is on, if it has one.",
    ],
  });

  if (child && !basic) steps.push({
    id: "controls", phase: "day-one", pillar: "setup", minutes: 30,
    title: `Set up family controls with ${w.label}, device in hand`,
    why: "Doing it together means they know what’s on and why, and you can agree the settings rather than impose them.",
    steps: [
      "Open the guide next to the device and go through it together.",
      "Check content limits, purchases (ask before buying) and who can contact them.",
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
      "Agree the rule: an urgent request for money, codes or a picture waits until you’ve called back on a saved number.",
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
      "Put the apps you’ll use most on the first screen, and move the rest off it.",
      "If it helps, ask someone in the household to sit with you while you do each step yourself.",
    ] : [
      "Turn up the text size in the display or accessibility settings.",
      "Put the apps they’ll use most on the first screen, and move the rest off it.",
      "Let them do each step themselves while you watch, rather than doing it for them.",
    ],
  });

  steps.push({
    id: "apps", phase: "first-weeks", pillar: child ? "setup" : "spot", minutes: 15,
    title: `Look at which apps arrived on the ${name}`,
    why: "The first week is when apps get added in a hurry. A look now catches the ones nobody chose.",
    steps: child
      ? [`Ask ${w.label} to show you what they’ve added.`, "For each app with chat, check who can message them, using its guide.", "Add any new rule to your family pact."]
      : [w.self ? "Go through your apps." : "Go through the apps together.", "Delete any you don’t recognise or won’t use.", "Check none was installed from a link in a message."],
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
    why: "Updates and new apps change settings. A short look after a month catches what moved.",
    steps: child
      ? ["Go through the family controls again, together.", "Ask what’s been good and what’s been annoying. Adjust one setting if it helps."]
      : ["Check updates are still on and the screen lock is set.", w.self ? "If anything has been confusing or worrying, talk it through with someone in the household." : "Ask if anything has been confusing or worrying."],
    link: child ? controlsLink(device) : undefined,
  });
  return steps;
}

/* ---------- First AI app ---------- */

function firstAiApp(context: Context): ProgrammeStep[] {
  const w = words(context);
  const tool = context.pick && context.pick in AI_TOOLS ? AI_TOOLS[context.pick as AiToolId] : "the AI tool";
  const child = isChild(context.person);
  const steps: ProgrammeStep[] = [{
    id: "terms", phase: "before", pillar: "grow", minutes: 10,
    title: `Check ${tool}’s minimum age and which account it uses`,
    why: "Each AI tool sets its own minimum age and terms. Knowing them first avoids a row later.",
    steps: [
      "Find the minimum age in the provider’s own help pages or terms.",
      "Check which account it signs in with, and whether chats are kept or used for training. Turn that off if you can.",
      child ? "If they’re under the minimum age, agree what they’ll use instead, or use it only together." : "Decide whether to use the free version or a paid one before signing up.",
    ],
    link: { href: "/library/platforms/ai-chatbots", label: "Open the AI chatbots guide" },
  }, {
    id: "together", phase: "day-one", pillar: "grow", minutes: 15,
    title: child ? `Use ${tool} together for the first time` : w.self ? `Try ${tool} once, carefully` : `Try ${tool} together once`,
    why: "Seeing how it answers, and how often it sounds sure when it’s wrong, is the best introduction.",
    steps: [
      w.self ? "Ask it something you already know the answer to, and see how it does." : "Ask it something you both already know the answer to, and see how it does.",
      "Ask it something it can’t know, like what’s in your fridge, and see what it says.",
      "Notice that it sounds just as confident either way.",
    ],
  }, {
    id: "never", phase: "day-one", pillar: "grow", minutes: 5,
    title: `Agree what never goes into ${tool}`,
    why: "Chat tools can keep what you type. Some things are better kept out from the start.",
    steps: child
      ? ["Full name, school, address and photos of themselves stay out.", "So do passwords and codes, and other people’s details.", "If it says something odd or upsetting, stop and tell an adult."]
      : ["Bank details, passwords and codes stay out.", "So do other people’s personal details and photos of children."],
  }];
  if (child) steps.push({
    id: "pact", phase: "day-one", pillar: "grow", minutes: 15,
    title: `Agree family rules for ${tool}`,
    why: "Rules they helped write are the ones that stick.",
    steps: ["Discuss when this tool can help and when to ask an adult instead.", "Write down your rules and put them where you’ll both see them."],
    link: { href: "/guides/ai-and-schoolwork", label: "Read the AI and schoolwork guide" },
  });
  if (child && !youngest(context.person)) steps.push({
    id: "school", phase: "first-weeks", pillar: "grow", minutes: 10,
    title: "Check the school’s rule on AI and homework",
    why: "Schools and exam boards set their own rules. Knowing them first avoids trouble over coursework.",
    steps: ["Read the guide together.", "Find the school’s AI policy, or ask a teacher.", "Add the rule to your pact."],
    link: { href: "/guides/ai-and-schoolwork", label: "Open the AI and schoolwork guide" },
  });
  steps.push({
    id: "check-answer", phase: "first-weeks", pillar: "spot", minutes: 10,
    title: "Check one of its answers against a second source",
    why: "AI tools can make things up. The habit of checking one answer is worth more than any setting.",
    steps: [
      `Pick something ${tool} told ${w.them} this week.`,
      "Find the same fact in a book, an official site or from someone who knows.",
      "Talk about what you found, whichever way it went.",
    ],
  }, {
    id: "show-me", phase: "later", pillar: "grow", minutes: 15,
    title: child ? `Ask ${w.label} to show you how they use ${tool} now` : `Look back at how ${tool} is going`,
    why: "A month in, use has settled. Seeing it tells you more than any setting.",
    steps: child
      ? ["Let them lead. Ask what it’s good for and what it got wrong.", "Check the pact still fits, and change it if it doesn’t."]
      : ["Is anything going in that shouldn’t?", "Check the history and privacy settings are still how you left them."],
  });
  return steps;
}

/* ---------- Starting secondary school ---------- */

function secondarySchool(context: Context): ProgrammeStep[] {
  const w = words(context);
  const phone = context.person?.devices.some((d) => PHONES.includes(d));
  return [{
    id: "phone-decision", phase: "before", pillar: "setup", minutes: 20,
    title: phone ? "Check the phone is set up for the school year" : "Decide about a phone for the journey to school",
    why: "Many children get a first phone or more freedom at this point. Deciding calmly, before September, beats deciding at the school gate.",
    steps: phone
      ? ["Run the set-up walkthrough again with the phone in hand.", "Check the school’s rules on phones during the day."]
      : ["Read the first-phone walkthrough together.", "A basic phone for calls and texts is a fine first step.", "Check the school’s rules on phones during the day."],
    link: { href: "/library/first-phone", label: "Open the first-phone walkthrough" },
  }, {
    id: "group-chat", phase: "before", pillar: "setup", minutes: 15,
    title: "Agree the class group chat rules",
    why: "Year 7 group chats get big fast, with people your child doesn’t know. Agreeing how they’ll handle it first helps.",
    steps: [
      "Check who can add them to groups, using the WhatsApp guide.",
      "Agree they can mute a chat, or leave it, and that you won’t be cross if they do.",
      "Agree that replies can wait until morning.",
    ],
    link: { href: "/library/platforms/whatsapp", label: "Open the WhatsApp guide" },
  }, {
    id: "lost-phone", phase: "before", pillar: "spot", minutes: 10,
    title: "Agree what happens if the phone is lost or a message asks for money",
    why: "Children travelling on their own are a story scammers use: “I’ve lost my phone, this is my new number.”",
    steps: [
      "Agree the callback rule and a family code word, said out loud and not written on the card.",
      "Make sure they know one number by heart, or keep it on paper in their bag.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "quiet-hours", phase: "day-one", pillar: "setup", minutes: 10,
    title: "Set quiet hours for school nights",
    why: "Late messages from a big new chat are a common reason for tired mornings.",
    // Never where phones go to charge (Astra R40 J01-10). Closed: only the adults' rule.
    steps: [...(approved("overnight-place") ? [OVERNIGHT.quiet] : []), "Agree a rule for the adults too."],
    link: { href: "/guides/screen-time-agreement", label: "Open the screen time agreement guide" },
  }, {
    id: "school-ai", phase: "first-weeks", pillar: "grow", minutes: 10,
    title: "Find the school’s rules on AI for homework",
    why: "Rules differ between schools and subjects. Knowing them in the first weeks avoids trouble later.",
    steps: ["Read the guide together.", "Look for the school’s AI policy, or ask at the first parents’ evening.", "Add the rule to your family pact."],
    link: { href: "/guides/ai-and-schoolwork", label: "Open the AI and schoolwork guide" },
  }, {
    id: "school-device", phase: "first-weeks", pillar: "setup", minutes: 10,
    title: "Understand any school laptop, tablet or app",
    why: "The school manages its own devices and accounts, so some settings are theirs, not yours.",
    steps: ["Read what the school can and can’t see.", "Agree when it’s used at home."],
    link: { href: "/library/platforms/school-devices", label: "Open the school devices guide" },
  }, {
    id: "check-in", phase: "later", pillar: "grow", minutes: 15,
    title: `Ask ${w.label} how the group chats are going`,
    why: "After half a term the chats have settled. A calm question now makes the next one easier.",
    steps: [
      "Ask an open question, like: “What’s the group chat like?”",
      "Listen more than you talk. Agree one change if they want one.",
      "Look at the phone settings together again.",
    ],
    link: { href: "/guides/growing-up-online", label: "Open the growing up online guide" },
  }];
}

/* ---------- A relative going online ---------- */

function relativeOnline(context: Context): ProgrammeStep[] {
  const w = words(context);
  if (w.self) return relativeOnlineSelf();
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
      "Set up their account with a recovery phone and email that they use.",
      "If they’d like, add you as an Apple Recovery Contact, which helps them get back in without letting you see their account. For other accounts, agree together whether your email or phone is used for recovery, since that can reset their password.",
      "Write the main account name on paper and keep it at home, not with the device.",
    ],
    link: { href: "/library/household", label: "Note it on the household map" },
  }, {
    id: "readable", phase: "day-one", pillar: "setup", minutes: 15,
    title: "Make the device easy to read and use",
    why: "Bigger text and fewer icons mean fewer taps on the wrong thing.",
    steps: [
      "Turn up the text size in the display or accessibility settings.",
      "Put their two or three apps on the first screen.",
      "Turn on automatic updates and a screen lock.",
    ],
  }, {
    id: "numbers", phase: "day-one", pillar: "spot", minutes: 10,
    title: "Save the family’s numbers and leave the callback card",
    why: "Caller ID and voices can be faked. Hanging up and calling back on a saved number is the most reliable check.",
    steps: [
      "Save family numbers under names they recognise.",
      "Agree: if anyone asks for money or a code, hang up and call back on a saved number.",
      "Leave the card by the phone.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "bank-rule", phase: "day-one", pillar: "spot", minutes: 5,
    title: "Agree the bank-call rule",
    why: "Calls that claim to be the bank or the police are a common way people are talked into moving money.",
    steps: [
      "A bank or the police will never ask you to move money to a “safe account”.",
      "If a call says it’s the bank, hang up and call the number on the back of the card, or 159, which connects you to many UK banks.",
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
      "Check updates are on and nothing unexpected has been installed.",
      "Print the large-type page for them if it would help.",
    ],
    link: { href: "/library/household", label: "Open the household map" },
  }];
}

/**
 * The same programme, same step ids, when the person going online is the adult reading it (a shared plan).
 * Written to them, with whoever helps them named as the helper, never as "you".
 */
function relativeOnlineSelf(): ProgrammeStep[] {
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
      "Set up your account with a recovery phone and email that you use.",
      "If you’d like, add someone you trust as an Apple Recovery Contact, which helps you get back in without letting them see your account. For other accounts, think carefully before using someone else’s email or phone for recovery, since that can reset your password.",
      "Write the main account name on paper and keep it at home, not with the device.",
    ],
    link: { href: "/library/household", label: "Note it on the household map" },
  }, {
    id: "readable", phase: "day-one", pillar: "setup", minutes: 15,
    title: "Make the device easy to read and use",
    why: "Bigger text and fewer icons mean fewer taps on the wrong thing.",
    steps: [
      "Turn up the text size in the display or accessibility settings.",
      "Put your two or three apps on the first screen.",
      "Turn on automatic updates and a screen lock.",
    ],
  }, {
    id: "numbers", phase: "day-one", pillar: "spot", minutes: 10,
    title: "Save the family’s numbers and keep the callback card",
    why: "Caller ID and voices can be faked. Hanging up and calling back on a saved number is the most reliable check.",
    steps: [
      "Save family numbers under names you recognise.",
      "Keep to the rule: if anyone asks for money or a code, hang up and call back on a saved number.",
      "Keep the card by the phone.",
    ],
    link: { href: "/code-word", label: "Make the callback card" },
  }, {
    id: "bank-rule", phase: "day-one", pillar: "spot", minutes: 5,
    title: "Know the bank-call rule",
    why: "Calls that claim to be the bank or the police are a common way people are talked into moving money.",
    steps: [
      "A bank or the police will never ask you to move money to a “safe account”.",
      "If a call says it’s the bank, hang up and call the number on the back of the card, or 159, which connects you to many UK banks.",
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
      "Print the large-type page if it would help.",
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
      "Run a backup on each phone the night before.",
      "Check Find My (Apple) or Find Hub (Android) is on.",
      "Check each person knows their own passcode without the phone’s help.",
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
      "Pick a meeting point for each busy place.",
      "Agree that a message from a “new number” asking for money gets a callback first, trip or no trip.",
    ],
    link: { href: "/code-word", label: "Check your callback card" },
  }, {
    id: "money", phase: "before", pillar: "setup", minutes: 10,
    title: "Check roaming charges and in-app spending",
    why: "Data and game purchases abroad can cost more than expected.",
    steps: [
      "Check each phone plan’s roaming charges, or turn data roaming off.",
      "Check purchases on children’s devices still need your approval.",
    ],
  }, {
    id: "booking", phase: "before", pillar: "spot", minutes: 5,
    title: "Watch for booking and parcel texts",
    why: "When you’re expecting travel emails or parcels, it’s easy to tap a fake booking change or “missed delivery” text by mistake.",
    steps: ["Check any booking change in the booking app or site itself, never through a link in a message."],
    link: { href: "/guides/parcel-texts", label: "Open the parcel texts guide" },
  }, {
    id: "location", phase: "day-one", pillar: "setup", minutes: 5,
    title: "Turn on location sharing for the trip, if you’ve agreed it",
    why: "Sharing where you are can help in a busy place. Agreeing it together, and when it ends, keeps it fair.",
    steps: ["Agree who shares with whom, and that it’s for the trip only.", "Use a mobile data connection you trust for banking or payments."],
  }, {
    id: "after", phase: "later", pillar: "setup", minutes: 10,
    title: "Tidy up after the trip",
    why: "Trip settings left on, and card payments nobody checks, are easy to forget.",
    steps: ["Turn off any trip-only location sharing.", "Check bank statements for anything you don’t recognise.", "Delete any travel apps you won’t use again."],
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
  return [{
    id: "child-account", phase: "before", pillar: "setup", minutes: 20,
    title: `Make a child account for the ${name} in your family group`,
    why: "Most family controls, especially spending and chat limits, rely on a child account linked to yours. It’s much easier before the first game is played.",
    steps: [
      `Use ${tool}.`,
      "Give the account the real date of birth, so age settings apply.",
      "Keep your own account’s password to yourself.",
    ],
    link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
  }, {
    id: "spending", phase: "day-one", pillar: "setup", minutes: 10,
    title: "Set spending to ask first",
    why: "In-game purchases are designed to be quick. A request to you slows them down.",
    steps: ["Don’t save a card to the child account, or set a monthly limit of zero.", "Agree how they can ask, and how often."],
    link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
  }, {
    id: "chat", phase: "day-one", pillar: "setup", minutes: 10,
    title: `Choose who can chat and send friend requests to ${w.label}`,
    why: "Online games let strangers talk to players. Choosing the setting together means they know why.",
    steps: [
      "Set voice and text chat to friends only, or off, to start.",
      "Agree that friend requests from people they don’t know get checked with you.",
    ],
  }, {
    id: "play-time", phase: "day-one", pillar: "grow", minutes: 10,
    title: "Agree play time and where the console lives",
    why: "A clear stopping point, agreed in advance, saves arguments at the end of every game.",
    steps: ["Agree school-night and weekend limits together.", "Use the console’s timer if it helps, and a warning before time’s up."],
  }, {
    id: "free-stuff", phase: "first-weeks", pillar: "spot", minutes: 10,
    title: "Talk about “free” game currency and account offers",
    why: "Offers of free V-Bucks, Robux or skins are a common way to take accounts and passwords.",
    steps: [
      "Agree: anything offering free currency, or asking for a password or a code, gets shown to you first.",
      "Agree that if someone in a game wants to move the chat to another app, they tell you.",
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
    lead: "Phone, group chats, the journey and school AI rules, from the summer to half-term.",
    forWhom: "A child in the 10 or under, or 11 to 12, age band on the map.",
    fits: (person) => person.role === "child" && (person.ageBand === "5-10" || person.ageBand === "11-12"),
    stepIds: ["phone-decision", "group-chat", "lost-phone", "quiet-hours", "school-ai", "school-device", "check-in"],
    steps: secondarySchool,
  },
  "relative-online": {
    id: "relative-online", title: "A relative going online",
    lead: "Help them set up a device their way, with the callback rule and a way back in.",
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

/** Every value a stored pick can take, across all programmes. */
export const ALL_PICKS: readonly string[] = [...NEW_DEVICES, ...Object.keys(AI_TOOLS), ...CONSOLES];
export const pickAllowed = (id: ProgrammeId, pick: string) =>
  id === "new-device" ? (NEW_DEVICES as readonly string[]).includes(pick)
    : id === "first-ai-app" ? Object.prototype.hasOwnProperty.call(AI_TOOLS, pick)
      : id === "new-console" ? (CONSOLES as readonly string[]).includes(pick) : false;
