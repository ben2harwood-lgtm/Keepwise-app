/**
 * The personalised household plan: every action the map calls for, and the three for this week.
 *
 * Actions are worked out from the map each time, never stored. Only their compact marks
 * are stored (lib/household/state.ts). An action comes back as a recheck when its review interval passes, or when
 * its guidance changes (its version goes up), so the plan keeps itself current. Copy rules: calm, specific,
 * no "safe", "protected" or "guarantee", no claims about what an app is suitable for at an age.
 */
import { DESIGN_CHANGES, type DesignChanges } from "./design-changes";
import { validDay } from "../../contracts/primitives";
import { approved } from "./copy";
import type { ProgrammeId } from "../programmes/catalogue";
import { getCorrections, type Correction } from "../trust/corrections";
import { CALLBACK_RULE } from "../../components/free-tools/CallbackCard";
import { BANK, PLAN_LANDLINE, SIGNED_999 } from "../free-tools/code-word-fixes";
import { PLAN_SAFETY as P } from "./plan-safety-copy";
import { ACCOUNTS, AI_TOOLS, APPS, CONSOLES, DEVICES, PHONES, isMobile, type AccountId } from "./catalogue";
import { addDays, deviceCheckPerson, isActionKey, isViewer, readMark, personPhrase, type HouseholdMap, type Person, type PersonId } from "./state";

export type Pillar = "spot" | "setup" | "grow";
export type AnswerField = "checksWith" | "recovery" | "account";

export interface Action {
  key: string;
  /** Raise when the guidance behind the action changes: done marks on an older version come back as "updated". */
  v: number;
  title: string;
  why: string;
  steps: string[];
  minutes: number;
  pillar: Pillar;
  people: PersonId[];
  weight: number;
  /** Days until a done action comes back as a recheck. */
  review: number;
  link?: { href: string; label: string };
  /** Answer actions are finished by choosing an answer on the map, not by marking them done. */
  answer?: { person: PersonId; field: AnswerField };
  /** A step-by-step programme that covers the same ground (Team 11, /library/programmes). */
  programme?: ProgrammeId;
}

export type Status = "open" | "later" | "done" | "recheck" | "updated";
export interface PlannedAction extends Action {
  status: Status; doneOn?: string; reviewOn?: string; laterUntil?: string;
  /** Only present when a replacement phone invalidates this check. */
  swapped?: string;
  /** The adult who took it on, if anyone has. */
  owner?: PersonId;
  /** The guide this action links to was corrected or withdrawn after it was done (public correction log, KW166). */
  correction?: Pick<Correction, "id" | "title" | "action" | "what" | "fixedOn">;
}

export interface Plan {
  actions: PlannedAction[];
  thisWeek: PlannedAction[];
  /** Done actions whose next look is due within 30 days, soonest first. */
  comingUp: PlannedAction[];
  done: number;
  total: number;
}

const THIS_WEEK = 3;
const older = (band: string | undefined) => band !== undefined && band !== "5-10";
/** Astra B37 and B38 (26 Dec): the plan's scam, landline and recovery lines (lib/household/plan-safety-copy.ts). Closed: as before. */
const safer = () => approved("plan-safety");
/**
 * The version of an action whose guidance plan-safety corrects: raised when the group opens, so done marks made on the
 * earlier guidance come back as "updated" (Astra R40 J01-13).
 */
const corrected = () => safer() ? 2 : 1;
/** The account action's reason, also the recovery check's while plan-safety is closed (R40 J01-12). */
const ACCOUNT_WHY = "The main account unlocks email, photos and backups. It’s the first thing to know if a phone is lost or taken over.";
/**
 * An instruction to call back: only with the safety wording open, and always after the landline line (PLAN_LANDLINE, the
 * shared words items 5 and 19, CLM-422-964), because the line they rang may still be connected. Closed, nothing (Astra R40 J01-11).
 */
const callBack = (step: string): string[] => safer() ? [PLAN_LANDLINE, step] : [];
/** The bedtime action's name in the household record, also its title while overnight-place is closed (R40 J01-10). */
const bedtimeName = (who: string) => `Check the bedtime schedule on ${who === "you" ? "your" : `${who}’s`} phone`;

const ACCOUNT_STEPS: Record<Exclude<AccountId, "none" | "unsure">, string[]> = {
  apple: [
    "On the iPhone or iPad, open Settings, tap the name at the top, then Sign-In & Security.",
    "Check the trusted phone numbers listed. Each should be one that is still in use.",
    "If someone else would help them get back in, check Recovery Contacts lists them.",
  ],
  google: [
    "Sign in at myaccount.google.com and choose Security.",
    "Check the recovery phone and recovery email. Each should still be in use.",
    "Remove any you no longer recognise.",
  ],
  microsoft: [
    "Sign in at account.microsoft.com and open Security.",
    "Check the email addresses and phone numbers used to prove it’s them.",
    "Remove any that are out of date.",
  ],
};
/**
 * Closed-plan steps never shown: the removal steps remove a method before a replacement works (R40 J01-11), and two menu
 * paths are out of date: Google's section is now Security & sign-in, and Apple lists trusted numbers a level further in,
 * under Two-Factor Authentication (R40 J01-12). The corrected paths open with plan-safety.
 */
const REMOVES = /^Remove any |^Sign in at myaccount\.google\.com and choose Security\.$|^On the iPhone or iPad, open Settings, tap the name at the top, then Sign-In & Security\.$/;
/**
 * Astra B38 J04-B6: removing an old method before a new one works can lock the owner out, and details nobody added are a
 * sign of takeover, not housekeeping. The owner checks privately. Open: the shared abuse question first (R39 J01-1, W2.7),
 * then Astra's R40 J01-12 recovery line and the corrected menu paths. Closed: the steps above without either "Remove any"
 * step (R40 J01-11, J01-12), so nothing pending shows and nothing is removed first.
 */
function accountSteps(account: Exclude<AccountId, "none" | "unsure">): string[] {
  const steps = ACCOUNT_STEPS[account];
  if (!safer()) return steps.filter((step) => !REMOVES.test(step));
  if (account === "apple") return [P.watched, P.privately, P.replaceFirst, P.appleWhere, steps[1], steps[2]];
  return [P.watched, P.privately, P.replaceFirst, account === "google" ? P.googleWhere : steps[0], steps[1], P.notAdded];
}

/** Source dates must come from the editor. No date is inferred from the build or review. */
type Provider = Exclude<AccountId, "none" | "unsure">;
export const twoStepSources: Record<Provider, { href: string; checkedOn?: string; steps: string[] }> = {
  apple: {
    href: "https://support.apple.com/guide/iphone/use-two-factor-authentication-iphd709a3c46/ios",
    steps: ["On your iPhone or iPad, open Settings, tap your name, then Sign-In & Security.",
      "Check Two-Factor Authentication says On.", "If it doesn’t, turn it on and follow the steps.",
      "Make sure the trusted phone number is one that is still in use."],
  },
  google: {
    href: "https://support.google.com/accounts/answer/185839?hl=en",
    steps: ["Open Security & sign-in.", "Under How you sign in to Google, choose 2-Step Verification and follow the prompts."],
  },
  microsoft: {
    href: "https://support.microsoft.com/en-us/accounts-billing/security/how-to-use-two-step-verification-with-your-microsoft-account",
    steps: ["Open Security, then Manage how I sign in.", "Under Additional security, find Two-step verification, choose Turn on and follow the prompts."],
  },
};

export const AGREEMENT_DAYS = 30;

// Astra B07 J02-1 (26 Dec): the title stands on its own on Today, so it says what the practice is (CLM-422-301).
const practiceTitle = () => approved("practise-title") ? "Practise hanging up and calling back on a number you know" : "We practised the callback together";

/** The map's questions already answered: each one is asked (personActions, "answer") only while it is still "unsure". */
function answeredQuestions(map: HouseholdMap): number {
  return map.people.reduce((n, person) => n
    + (person.checksWith !== "unsure" ? 1 : 0)
    + (person.account !== "unsure" && person.devices.some((d) => d !== "landline" && d !== "basic-phone") ? 1 : 0)
    + (person.account !== "unsure" && person.account !== "none" && person.recovery !== "unsure" ? 1 : 0), 0);
}

function personActions(map: HouseholdMap, person: Person, viewer?: PersonId | null): Action[] {
  const label = personPhrase(map, person, viewer);
  const Label = label[0].toUpperCase() + label.slice(1);
  // Whoever is looking at the map reads their own actions in the second person.
  const you = isViewer(map, person, viewer);
  const who = you ? "you" : label;
  const their = you ? "your" : `${label}’s`;
  const people = [person.id];
  const actions: Action[] = [];

  if (person.checksWith === "unsure") actions.push({
    key: `checks:${person.id}`, v: 1, pillar: "spot", people, weight: you ? 92 : person.role === "older" ? 90 : 84, review: 365, minutes: 2,
    title: you ? "Choose who you would check with" : `Choose who ${label} checks with`,
    why: safer() ? P.checksWhy : "Most scams push for speed. Knowing who to call first gives everyone a reason to slow down.",
    steps: [
      "Pick someone who answers quickly and is calm under pressure.",
      `Make sure ${who === "you" ? "you have" : `${who} has`} their number saved under a name they recognise.`,
      // Closed, the old rule is left out: it implied codes or passwords could be given once someone was asked (R40 J01-11).
      ...(safer() ? [P.checksRule, P.neverCodes] : []),
    ],
    answer: { person: person.id, field: "checksWith" },
  });

  if (person.account === "unsure" && person.devices.some((d) => d !== "landline" && d !== "basic-phone")) actions.push({
    key: `account:${person.id}`, v: 1, pillar: "setup", people, weight: 60, review: 365, minutes: 2,
    title: `Note which account ${their} devices sign in with`,
    why: ACCOUNT_WHY,
    // No provider assumed: Windows has local accounts, and Apple and Google sign-in can be skipped at set-up (Astra Q17
    // J01-9). Open, the parent checks which account the device actually uses; closed, the title alone, nothing untrue.
    steps: safer() ? [P.whichAccount] : [],
    answer: { person: person.id, field: "account" },
  });

  if (person.account !== "unsure" && person.account !== "none" && person.recovery === "unsure") actions.push({
    key: `recovery:${person.id}`, v: 1, pillar: "setup", people, weight: you ? 74 : 68, review: 365, minutes: 10,
    title: `Check how ${who} would get back into ${you ? "your" : "their"} ${ACCOUNTS[person.account]}`,
    // Not every account recovers by phone and email (Astra R40 J01-12). Closed, the account action's existing reason,
    // which makes no claim about how an account is recovered.
    why: safer() ? P.recoveryWhy : ACCOUNT_WHY,
    steps: accountSteps(person.account),
    answer: { person: person.id, field: "recovery" },
  });

  // Grown-ups only: a child's account is usually managed through the family's own controls, which the phone check covers.
  // Keeping it to adults also keeps the largest household's marks inside the slice limit.
  const source = person.account !== "unsure" && person.account !== "none" ? twoStepSources[person.account] : null;
  if (person.role !== "child" && source && validDay(source.checkedOn) && approved("provider")) actions.push({
    key: `twostep:${person.id}`, v: 1, pillar: "setup", people, weight: you ? 63 : 59, review: 365, minutes: 5,
    title: `Turn on two-step sign-in for ${their} ${ACCOUNTS[person.account]}`,
    why: "A second step makes it harder to sign in with a stolen password.",
    steps: source.steps,
    link: { href: source.href, label: `Provider instructions · Source checked ${source.checkedOn}` },
  });

  if (person.apps.includes("banking")) actions.push({
    key: `bank:${person.id}`, v: corrected(), pillar: "spot", people, weight: person.role === "older" ? 78 : 72, review: 365, minutes: 5,
    title: you ? "Set your bank-call rule" : `Agree the bank-call rule with ${label}`,
    why: "Calls that claim to be the bank or the police are a common way people are talked into moving money.",
    // Astra B38 J04-B4: the line can stay open on a landline, so the landline line (CLM-422-964) comes before the bank's number
    // and 159, which stay plain text. Closed, no instruction to call back shows at all: the old one called straight back
    // on a line that may still be connected (Astra R40 J01-11, "require the safety wording before these instructions").
    steps: [
      "Your bank or the police will never ask you to move money to a “safe account”.",
      // The shared abuse question after hanging up and before any call to the bank (shared words item 1; CLM-422-401).
      ...(safer() ? [P.bankHangUp, P.watched, PLAN_LANDLINE, BANK] : []),
      "Keep the first-hour steps somewhere you’ll find them.",
    ],
    link: { href: "/first-hour", label: "Open the first-hour steps" },
  });

  if (person.role === "older") {
    actions.push({
      key: `practised:${person.id}`, v: corrected(), pillar: "spot", people, weight: 75, review: 180, minutes: 2,
      title: practiceTitle(),
      why: "Trying a made-up call together makes it easier to pause when a real one comes.",
      steps: [
        "Take turns playing a fictional caller who says, “It’s Sam. I’ve lost my phone. Can you send money now?”",
        // The landline line (CLM-422-964) before every instruction to call back; closed, neither shows (R40 J01-11).
        ...callBack("Practise hanging up. Call back on a number you already know."),
      ],
    });
    if (person.devices.some((d) => d === "landline" || isMobile(d))) actions.push({
      key: `calls:${person.id}`, programme: "relative-online", v: corrected(), pillar: "spot", people, weight: 76, review: 180, minutes: 15,
      title: you ? "Get ready for calls that claim to be family" : `Talk ${label} through calls that claim to be family`,
      why: safer() ? `A voice can now be copied from a short clip. ${P.pause}`
        : "A voice can now be copied from a short clip. A family code word and a callback make a copied voice easy to check.",
      steps: you ? [
        "Know that a call can sound like a family member and still be someone else.",
        ...callBack("If a family member calls asking for money, hang up and call them back on the number you already have."),
        "Keep the code word card by the phone.",
      ] : [
        "Explain that a call can sound like a family member and still be someone else.",
        ...callBack("Agree: if a family member calls asking for money, hang up and call them back on the number you already have."),
        "Give them the code word card to keep by the phone.",
      ],
      link: { href: "/code-word", label: "Make the code word card" },
    });
    actions.push({
      key: `firsthour:${person.id}`, v: corrected(), pillar: "spot", people, weight: 58, review: 365, minutes: 5,
      title: you ? "Keep the first-hour steps to hand" : `Leave the first-hour steps with ${label}`,
      // Astra B38 J04-B5: "the first hour matters most" overstates one order for every emergency.
      why: safer() ? "A printed page means no searching." : "If something does go wrong, the first hour matters most. A printed page means no searching.",
      steps: you ? ["Print the first-hour page, or save it on your phone’s home screen.", "Keep it where you’ll find it."]
        : ["Print the first-hour page, or save it on their phone’s home screen.", "Show them where it is."],
      link: { href: "/first-hour", label: "Open the first-hour steps" },
    });
  }

  if (person.role === "child") {
    // Only a parent's explicit transfer creates this mark. It belongs to the child, not the phone.
    const agreement = `agreement:${person.id}`;
    if (map.marks[agreement]) actions.push({
      key: agreement, v: 1, pillar: "grow", people, weight: 95, review: AGREEMENT_DAYS, minutes: 5,
      title: `${Label}’s first-phone agreement`,
      why: "A month on, does the agreement still work for both of you?",
      steps: ["Look at the last app you considered together.", "Talk through what you would check next time."],
    });
    const hasAi = person.ai.length > 0;
    actions.push({
      key: `pact:${person.id}`, v: 1, pillar: "grow", people, weight: hasAi ? 82 : 52, review: 180, minutes: 15,
      title: `Agree rules for AI with ${label}`,
      why: hasAi
        ? `${Label} already uses ${person.ai.length > 1 ? "AI tools" : AI_TOOLS[person.ai[0]]}. Agree the rules in their words.`
        : "It’s easier to agree the rules before AI tools arrive than after.",
      steps: ["Sit down together for fifteen minutes.", "Agree when to use AI, what to keep private and who to ask for help.", "Write the rules down and put them somewhere you’ll both see them."],
      link: { href: "/guides/ai-and-schoolwork", label: "Read the AI and schoolwork guide" },
    });
    if (hasAi) actions.push({
      key: `ai:${person.id}`, programme: "first-ai-app", v: 1, pillar: "grow", people, weight: 66, review: 180, minutes: 15,
      title: `Look at ${label}’s AI tools together`,
      why: "Seeing how they use it tells you more than any setting.",
      steps: [
        `Ask ${label} to show you how they use ${person.ai.map((id) => AI_TOOLS[id]).join(", ")}.`,
        "Check each tool’s minimum age and which account it’s signed in with.",
        "Agree what never goes into a chatbot: full name, school, photos of themselves, passwords.",
      ],
      link: { href: "/library/platforms/ai-chatbots", label: "Open the AI chatbots guide" },
    });
    if (hasAi && older(person.ageBand)) actions.push({
      key: `school:${person.id}`, v: 1, pillar: "grow", people, weight: 54, review: 365, minutes: 10,
      title: `Check what ${label}’s school allows for AI and homework`,
      why: "Schools and exam boards set their own rules. Knowing them avoids an argument later.",
      steps: ["Read the guide together.", "Find the school’s AI policy, or ask their teacher.", "Add the rule to your pact."],
      link: { href: "/guides/ai-and-schoolwork", label: "Open the AI and schoolwork guide" },
    });
    const phone = person.devices.find((d) => PHONES.includes(d));
    if (phone) actions.push({
      key: `phone:${person.id}`, programme: "new-device", v: 1, pillar: "setup", people, weight: 70, review: 120, minutes: 30,
      title: `Run the phone settings check with ${label}`,
      why: "Settings can change after updates. A check with them there takes half an hour.",
      steps: ["Open the walkthrough with the phone in hand.", "Go through each setting together, ticking as you go."],
      link: { href: "/library/first-phone", label: "Open the set-up walkthrough" },
    }, {
      key: `bedtime:${person.id}`, programme: "new-device", v: approved("overnight-place") ? 2 : 1, pillar: "setup", people, weight: 65, review: 120, minutes: 5,
      // Never where the phone charges overnight (London Fire Brigade; Astra R39 J01-3, R40 J01-10). Closed, the record's
      // existing name for this action, with nothing about the place.
      title: approved("overnight-place") ? `${Label} · Where will the phone stay overnight?` : bedtimeName(label),
      why: "Agreeing a bedtime rule doesn’t change the phone’s settings.",
      steps: ["Choose a place and a time together.", "Check the school-night schedule on the phone."],
      link: phone === "iphone"
        ? { href: "/library/platforms/apple-screen-time", label: "Check the overnight schedule in Screen Time" }
        : { href: "/library/platforms/google-family-link", label: "Check Downtime in Family Link" },
    });
    const tablet = person.devices.find((d) => d === "ipad" || d === "android-tablet");
    // A phone must not hide a tablet check or prune its mark on the next save.
    if (tablet) actions.push({
      key: `tablet:${person.id}`, programme: "new-device", v: 1, pillar: "setup", people, weight: 56, review: 180, minutes: 20,
      title: `Check the ${DEVICES[tablet]} settings with ${label}`,
      why: "A tablet uses the same family controls as a phone.",
      steps: ["Open the guide with the tablet in hand.", "Check content limits, purchases and who can contact them."],
      link: tablet === "ipad"
        ? { href: "/library/platforms/apple-screen-time", label: "Open the Screen Time guide" }
        : { href: "/library/platforms/google-family-link", label: "Open the Family Link guide" },
    });
    if (person.devices.some((d) => CONSOLES.includes(d))) actions.push({
      key: `console:${person.id}`, programme: "new-console", v: 1, pillar: "setup", people, weight: 46, review: 180, minutes: 15,
      title: `Check ${label}’s console settings`,
      why: "Consoles have their own chat, purchase and play-time settings, separate from the phone.",
      steps: ["Open the guide next to the console.", "Check chat, spending and friend requests."],
      link: { href: "/library/platforms/game-consoles", label: "Open the game consoles guide" },
    });
    if (person.devices.includes("school-device")) actions.push({
      key: `schooldev:${person.id}`, ...(person.ageBand === "5-10" || person.ageBand === "11-12" ? { programme: "secondary-school" as const } : {}), v: 1, pillar: "setup", people, weight: 30, review: 365, minutes: 10,
      title: `Understand ${label}’s school device`,
      why: "The school manages it, so some settings are theirs, not yours.",
      steps: ["Read what the school can and can’t see.", "Agree when it’s used at home."],
      link: { href: "/library/platforms/school-devices", label: "Open the school devices guide" },
    });
    for (const app of person.apps) {
      const info = APPS[app];
      if (!info.guide) continue;
      actions.push({
        key: `app:${person.id}:${app}`, v: 1, pillar: "setup", people, weight: info.chat ? 57 : 42, review: 180, minutes: 15,
        title: `Go through ${info.label} with ${label}`,
        why: info.chat ? `${info.label} lets people message ${label}. Check who can, together.` : `Check what ${label} sees on ${info.label}.`,
        steps: ["Open the guide with the app in front of you.", "Ask them to show you their settings.", "Agree one rule and add it to your pact."],
        link: { href: `/library/platforms/${info.guide}`, label: `Open the ${info.label} guide` },
      });
    }
  } else if (person.ai.length > 0) {
    actions.push({
      key: `aiadult:${person.id}`, programme: "first-ai-app", v: 1, pillar: "grow", people, weight: 32, review: 365, minutes: 5,
      title: you ? "Decide what you never paste into an AI tool" : `Agree with ${label} what never goes into an AI tool`,
      why: "Chat tools can keep what you type. Some things are better kept out.",
      steps: ["Bank details, passwords and codes stay out.", "So do other people’s personal details and photos of children."],
      link: { href: "/library/platforms/ai-chatbots", label: "Open the AI chatbots guide" },
    });
  }
  return actions;
}

function householdActions(map: HouseholdMap): Action[] {
  const actions: Action[] = [];
  const everyone = map.people.map(({ id }) => id);
  if (map.people.length > 1) actions.push({
    key: "codeword", v: corrected(), pillar: "spot", people: everyone, weight: 100, review: 180, minutes: 10,
    title: "Agree a family code word and the callback rule",
    why: safer() ? `AI can copy a voice from a short clip. ${P.pause}`
      : "AI can copy a voice from a short clip. A code word nobody could guess, plus calling back, makes a fake easy to check.",
    steps: [
      "Choose a word or phrase nobody could find on social media.",
      // The shared callback rule (the code word card), which holds even when a caller knows the word (Astra B38 J04-B3),
      // after Ben's signed landline line. Closed, neither shows (R40 J01-11): the card itself holds the rule.
      ...callBack(CALLBACK_RULE),
      "Make the card and give one to each person.",
    ],
    link: { href: "/code-word", label: "Make the code word card" },
  });
  actions.push({
    key: "firsthour", v: corrected(), pillar: "spot", people: [map.people[0].id], weight: 48, review: 365, minutes: 5,
    title: "Read the first-hour steps once",
    // After the 999 line, the shared abuse question, then the bank line's continuation (Astra R39 J01-1, W2.11).
    why: safer() ? `${SIGNED_999} ${P.watched} ${P.firstHour}` : "If someone in the family is scammed, you’ll know the order: bank, accounts, evidence, report.",
    steps: ["Read the page through once.", "Save it to your phone’s home screen."],
    link: { href: "/first-hour", label: "Open the first-hour steps" },
  });
  if (map.shared.includes("router")) actions.push({
    key: "router", v: corrected(), pillar: "setup", people: everyone, weight: 36, review: 365, minutes: 20,
    title: "Check the home broadband router",
    // Home broadband filters don't cover mobile data (Astra R40 J01-14). Closed, no promise about which devices a filter
    // covers, only the existing line's second half, also the corrected line's last sentence (Astra Q17 J01-10).
    why: safer() ? P.router : "The router’s admin password is often left as it came.",
    steps: ["Find the admin page address on the router’s label.", "Follow the guide for your provider."],
    link: { href: "/library/platforms/broadband-router", label: "Open the broadband router guide" },
  });
  return actions;
}

/**
 * A short name for any action key, worked out from the key alone, so the household record can name an action the
 * current plan no longer holds (answered, or its device or app since removed). The live title is used when there is one.
 */
const own = (record: object, key: string | undefined) => key !== undefined && Object.prototype.hasOwnProperty.call(record, key);

export function actionName(map: HouseholdMap, key: string, live?: ReadonlyMap<string, string>, viewer?: PersonId | null): string | null {
  // History never encoded the original provider or tablet model.
  if (key.startsWith("twostep:") && (!approved("provider") || !live?.has(key))) return null;
  const current = /^(twostep|tablet):/.test(key) ? undefined : live?.get(key);
  if (current) return current;
  // Only the fixed grammar: a household kind, "<kind>:<person>" or "app:<person>:<app>" (isActionKey rejects the rest).
  if (!isActionKey(key)) return null;
  const [kind, id, app] = key.split(":");
  if (id === undefined) {
    const household: Record<string, string> = {
      codeword: "Agree a family code word and the callback rule", firsthour: "Read the first-hour steps once", router: "Check the home broadband router",
    };
    return own(household, kind) ? household[kind] : null;
  }
  const person = map.people.find((p) => p.id === id);
  if (!person) return null;
  const who = personPhrase(map, person, viewer);
  const you = who === "you";
  const whose = you ? "your" : `${who}’s`;
  if (kind === "app") return own(APPS, app) ? (you ? `Go through your ${APPS[app as keyof typeof APPS].label} settings` : `Go through ${APPS[app as keyof typeof APPS].label} with ${who}`) : null;
  const names: Record<string, string> = {
    checks: you ? "Choose who you would check with" : `Choose who ${who} checks with`,
    account: `Note which account ${whose} devices sign in with`,
    recovery: `Check how ${who} would get back into ${you ? "your" : "their"} main account`,
    twostep: `Turn on two-step sign-in for ${whose} main account`,
    bank: you ? "Set your bank-call rule" : `Agree the bank-call rule with ${who}`,
    practised: practiceTitle(),
    calls: you ? "Get ready for calls that claim to be family" : `Talk ${who} through calls that claim to be family`,
    firsthour: you ? "Keep the first-hour steps to hand" : `Leave the first-hour steps with ${who}`,
    agreement: `Review the first-phone agreement with ${who}`,
    pact: `Make the Family AI and Trust Pact with ${who}`,
    ai: `Look at ${whose} AI tools together`,
    school: `Check what ${whose} school allows for AI and homework`,
    phone: `Run the phone settings check with ${who}`,
    bedtime: bedtimeName(who),
    tablet: `Check the tablet settings with ${who}`,
    console: `Check ${whose} console settings`,
    schooldev: `Understand ${whose} school device`,
    aiadult: you ? "Decide what you never paste into an AI tool" : `Agree with ${who} what never goes into an AI tool`,
  };
  return own(names, kind) ? names[kind] : null;
}

/** `viewer` is the person on the map who is looking at it (household sharing); left out, it is the "you" entry. */
export function allActions(map: HouseholdMap, viewer?: PersonId | null): Action[] {
  return [...householdActions(map), ...map.people.flatMap((person) => personActions(map, person, viewer))];
}

/** `actions` is for tests that need a newer guidance version than the live one. */
/** The page a link points at, without any #section or ?query. */
const pageOf = (href: string) => href.split(/[?#]/)[0];

export function withdrawnGuide(href: string, today: string, corrections: readonly Correction[] = getCorrections()) {
  const latest = corrections.filter(c => c.page === pageOf(href) && c.fixedOn <= today)
    .sort((a, b) => b.fixedOn.localeCompare(a.fixedOn))[0];
  return latest?.action === "withdrawn" ? latest : undefined;
}

/**
 * `actions` is for tests that need a newer guidance version than the live one; `corrections` is the public
 * correction log (newest first), so a done action whose guide was corrected since comes back as "updated".
 */
export function buildPlan(map: HouseholdMap, today: string, actions = allActions(map), corrections: readonly Correction[] = getCorrections(),
  design: DesignChanges = DESIGN_CHANGES): Plan {
  const correctionFor = (action: Action, doneOn: string) =>
    action.link ? corrections.find((c) => c.page === pageOf(action.link!.href) && c.fixedOn > doneOn && c.fixedOn <= today) : undefined;
  // A withdrawn guide is flagged on every action that links to it, done or not, so nobody is sent to it.
  // Decided by the latest entry for that page: a guide restored by a later correction is no longer withdrawn.
  const withdrawnFor = (action: Action) => action.link && withdrawnGuide(action.link.href, today, corrections);
  const note = (fix: Correction | undefined) => fix && { correction: { id: fix.id, title: fix.title, action: fix.action, what: fix.what, fixedOn: fix.fixedOn } };
  const planned = actions.map((action): PlannedAction => {
    const mark = readMark(map.marks[action.key]);
    const result = plan(action, mark);
    return mark?.owner ? { ...result, owner: mark.owner } : result;
  });
  function plan(action: Action, mark: ReturnType<typeof readMark>): PlannedAction {
    const { done, reopen, until } = mark ?? {};
    const deferred = until && until > today ? until : undefined;
    const withdrawn = note(withdrawnFor(action)) ?? {};
    const id = deviceCheckPerson(action.key);
    const swapped = id && map.people.find(p => p.id === id)?.swapped;
    if (done) {
      const reviewOn = addDays(done.day, action.review);
      const fix = correctionFor(action, done.day);
      const newPhone = swapped && done.day < swapped ? swapped : undefined;
      const status: Status = done.v < action.v || fix || newPhone ? "updated" : reviewOn <= today ? "recheck" : "done";
      const why = { ...(note(fix) ?? withdrawn), ...(newPhone && { swapped: newPhone }) };
      // "Not this week" on a recheck sets it aside without losing when it was last done.
      if (status !== "done" && deferred) return { ...action, status: "later", doneOn: done.day, reviewOn, laterUntil: deferred, ...why };
      return { ...action, status, doneOn: done.day, reviewOn, ...why };
    }
    if (reopen) {
      const why = { ...withdrawn, swapped: swapped || reopen.day };
      return deferred ? { ...action, status: "later", laterUntil: deferred, ...why } : { ...action, status: "updated", ...why };
    }
    if (deferred) return { ...action, status: "later", laterUntil: deferred, ...withdrawn };
    return { ...action, status: "open", ...withdrawn };
  }
  const due = (action: PlannedAction) => action.status === "open" || action.status === "recheck" || action.status === "updated";
  const rank = (action: PlannedAction) => action.weight + (action.status === "open" ? 0 : 100);
  // One action of each kind first (a code word, a pact, an app check...), so the week isn’t three of the same.
  const ranked = planned.filter(due).sort((a, b) => rank(b) - rank(a));
  const kind = (a: Action) => a.key.split(":")[0];
  const varied = ranked.filter((a, i) => ranked.findIndex((b) => kind(b) === kind(a)) === i);
  const thisWeek = [...varied, ...ranked.filter((a) => !varied.includes(a))].slice(0, THIS_WEEK);
  const soon = addDays(today, 30);
  const comingUp = planned.filter((a) => a.status === "done" && a.reviewOn! <= soon).sort((a, b) => a.reviewOn!.localeCompare(b.reviewOn!));
  // A question on the map (who someone checks with, their main account, how they get back in) leaves the plan once
  // answered. With design.answeredCounts on it still counts, as done, so answering it moves the count on instead of
  // taking one off the total. Off: the approved count, the plan's own steps.
  const answered = design.answeredCounts ? answeredQuestions(map) : 0;
  return {
    actions: planned, thisWeek, comingUp,
    done: planned.filter((a) => a.status === "done").length + answered,
    total: planned.length + answered,
  };
}

/* ---------- Keeping it current ---------- */

/** About a quarter. The check-in is due this long after the last one, or after the map was made. */
export const CHECK_IN_DAYS = 91;
/** A child's age band is confirmed once a year. */
export const BAND_DAYS = 365;

export interface CheckInState { last: string | null; dueOn: string; due: boolean; count: number }

export function checkInState(map: HouseholdMap, today: string): CheckInState {
  const last = map.checkIns.at(-1) ?? null;
  const dueOn = addDays(last ?? map.madeOn, CHECK_IN_DAYS);
  return { last, dueOn, due: dueOn <= today, count: map.checkIns.length };
}

/** Same month and day `years` later. 29 February becomes 28 February in a year without one. */
export function anniversary(day: string, years: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y + years, m, 0)).getUTCDate();
  return `${String(y + years).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** The yearly check-in can come this many days before the plan's anniversary, so a quarter that ends just short of it still counts. */
export const YEARLY_LEAD_DAYS = 45;

/**
 * Is a check-in done on `day` the fuller, yearly one? True for the first check-in around each anniversary of the plan.
 * Worked out from the dates the plan already keeps, so there is never a second date and every adult sees the same.
 */
export function yearlyCheckIn(map: Pick<HouseholdMap, "madeOn" | "checkIns">, day: string): boolean {
  const from = (years: number) => addDays(anniversary(map.madeOn, years), -YEARLY_LEAD_DAYS);
  let years = Math.max(0, Number(day.slice(0, 4)) - Number(map.madeOn.slice(0, 4)) + 1);
  while (years > 0 && from(years) > day) years -= 1;
  const last = map.checkIns.at(-1);
  return years > 0 && (last === undefined || last < from(years));
}

export function bandsToConfirm(map: HouseholdMap, today: string): Person[] {
  return map.people.filter((p) => p.role === "child" && p.bandOn !== undefined && addDays(p.bandOn, BAND_DAYS) <= today);
}

/** Actions due another look: past their review date, or their guidance changed since they were done. */
export function rechecks(plan: Plan): PlannedAction[] {
  return plan.actions.filter((a) => a.status === "recheck" || a.status === "updated");
}

/** The next scheduled event, even when the weekly list is empty. */
export function nextReview(map: HouseholdMap, plan: Plan, today: string) {
  const check = checkInState(map, today);
  const dates = [check.dueOn, ...map.people.flatMap(p => p.bandOn ? [addDays(p.bandOn, BAND_DAYS)] : [])];
  const reviewDue = dates.some(date => date <= today);
  const deferred = plan.actions.filter(a => a.status === "later");
  const returns = plan.actions.flatMap(a => a.laterUntil ?? (a.status === "done" && a.reviewOn ? a.reviewOn : []));
  return { reviewDue, deferred: deferred.length, next: [...dates, ...returns].sort()[0] };
}
