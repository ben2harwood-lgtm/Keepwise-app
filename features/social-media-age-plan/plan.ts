/** Turns one child's age group and apps into a dated plan. Pure: no network, no storage, and the day is passed in. */
import { addDays, formatDay } from "../../lib/first-phone/assemble";
import {
  CHECK_DAYS, expectedApps, isExpected, otherApps,
  type AppId, type ExpectedApp, type OtherApp, type RuleStage, type Rules, type SourceId,
} from "./rules";

/** How old the child will be on the day the rules are due to start. An age group, never a birthday. */
export const AGES = ["under-13", "13-15", "16-17"] as const;
export type Age = (typeof AGES)[number];
export const AGE_LABELS: Record<Age, string> = {
  "under-13": "12 or under",
  "13-15": "13 to 15",
  "16-17": "16 or over",
};

export const STEP_IDS = ["talk", "touch", "copies", "checks", "list", "accounts", "start", "review"] as const;
export type StepId = (typeof STEP_IDS)[number];

export interface CopyLink { app: ExpectedApp; name: string; href: string; note: string }
export interface PlanStep {
  id: StepId;
  day: string;
  /** "by" is a day to finish something. "on" is a day something is due to happen. "planned" is that day while it still depends on Parliament. */
  when: "by" | "on" | "planned";
  title: string;
  /** Used in the calendar file instead of the title, where the title alone would say too much or sound settled. */
  calendarTitle?: string;
  body: string[];
  say?: string;
  links?: CopyLink[];
  /** Safeguarding line, shown with the official help link. */
  warning?: string;
}
export interface Notice { tone: "info" | "caution"; title: string; text: string }
export interface Plan {
  notices: Notice[];
  summary: string;
  covered: string[];
  others: { id: OtherApp; name: string; line: string }[];
  steps: PlanStep[];
  later: string[];
  unsettled: string[];
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** What the reader must know before any date. Our own page going out of date comes first. */
export function noticesFor(rules: Rules, today: string): Notice[] {
  const starts = formatDay(rules.starts);
  const checked = formatDay(rules.checkedOn);
  const begun = today >= rules.starts;
  const notices: Notice[] = [];
  if (rules.stage !== "stopped" && (daysBetween(rules.checkedOn, today) > CHECK_DAYS || rules.stage === "draft" && begun)) {
    notices.push({
      tone: "caution", title: "This page may be out of date",
      text: `We last checked the rules on ${checked}. Look at Parliament’s page, linked below, before you rely on a date here.`,
    });
  }
  if (rules.stage === "stopped") {
    notices.push({
      tone: "caution", title: "These rules aren’t going ahead as planned",
      text: `We checked on ${checked}. We’ve taken the dates away so that nobody plans around them.`,
    });
  } else if (rules.stage === "law") {
    notices.push(begun
      ? { tone: "info", title: `The rules started on ${starts}`, text: "The duty is on the companies that run the apps, not on you or your child. If your child has turned 16 since then, choose “16 or over”." }
      : { tone: "info", title: `This is now law, and starts on ${starts}`, text: "The duty is on the companies that run the apps, not on you or your child." });
  } else if (!begun) {
    notices.push({
      tone: "info", title: "This isn’t law yet, so the date could change",
      text: `The government has put draft rules to Parliament, and both Houses still have to approve them. If they do, the rules start on ${starts}. The start date and the date for Ofcom’s list come from the draft. The other dates are our suggestions. Any of them could change.`,
    });
  }
  return notices;
}

function summaryFor(age: Age, covered: string[], others: OtherApp[], stage: RuleStage): string {
  const draft = stage === "draft";
  if (age === "16-17") {
    if (!covered.length && (others.includes("other") || others.includes("youtube-kids"))) {
      return "We can’t tell yet whether these rules will affect the apps you picked. If they do, your teenager may be asked to show they’re 16 or over.";
    }
    return covered.length
      ? `These rules ${draft ? "wouldn’t" : "won’t"} stop your teenager having an account, but they may be asked to show they’re 16 or over.`
      : "These rules are about accounts for under-16s, so there’s little for you to do.";
  }
  if (covered.length) {
    return `If these apps are covered, your child ${draft ? "would" : "will"} not normally be able to use an account on them until they turn 16.`;
  }
  if (others.includes("other") || others.includes("youtube-kids")) {
    return "We can’t tell yet whether these rules will affect the apps you picked. The steps below help you find out.";
  }
  if (others.length) return "The apps you picked aren’t on the government’s expected list, so there’s little for you to do now.";
  return "With no social media accounts to sort out, the main thing is to talk about what’s planned.";
}

export function buildPlan(age: Age, apps: readonly AppId[], today: string, rules: Rules): Plan {
  const { stage, starts, listDue, consultationEnds } = rules;
  const law = stage === "law";
  const begun = today >= starts;
  const expected = apps.filter(isExpected);
  const others = apps.filter((id): id is OtherApp => !isExpected(id));
  const covered = expected.map((id) => expectedApps[id].name);
  const hasAccounts = expected.length > 0;
  const mayBeCovered = hasAccounts || others.includes("other") || others.includes("youtube-kids");
  const older = age === "16-17";
  const steps: PlanStep[] = [];

  if (stage !== "stopped") {
    if (older && mayBeCovered) {
      steps.push({
        id: "checks", when: "by", day: addDays(starts, -115), title: "Agree how to handle age checks",
        calendarTitle: "Talk about it early",
        body: [
          "Apps may check age in different ways, such as a face scan that estimates age, photo ID, a bank check or a digital ID. Not everyone will have to upload ID.",
          "Always start an age check inside the app or on its own website. If a message or pop-up asks for ID or a photo, close it and open the app yourself.",
          "If your teenager turns 16 close to the start date, look at the birthday on each account together. Correct it if it’s wrong.",
        ],
      });
    }
    if (!older) {
      steps.push({
        id: "talk", when: "by", day: addDays(starts, -115), title: "Talk about it early",
        body: [
          age === "under-13" && !hasAccounts
            ? "If your child is looking forward to joining an app at 13, tell them now that the age may be 16."
            : "Tell your child what’s planned and when. Ask what they’d miss most, and listen before you try to fix it.",
          "Using social media under 16 won’t be a crime. Neither you nor your child would be breaking the law.",
        ],
        say: "You can always tell me if something goes wrong online, even on an app you’re not meant to use.",
      });
    }
    if (!older && mayBeCovered) {
      steps.push({
        id: "touch", when: "by", day: addDays(starts, -87), title: "Plan how they’ll keep in touch",
        body: [
          "List the friends, family and groups your child only reaches through these apps. Agree another way for each one, such as calls, meeting up or a family chat.",
          "Ask clubs and teams how they’ll share news with under-16s.",
          "If your child has two homes, or other adults look after them, agree the plan together.",
          "If your child gets support from an online group, ask the group what it plans to do. Give this step extra time.",
        ],
      });
    }
    if (hasAccounts) {
      steps.push({
        id: "copies", when: "by", day: addDays(starts, -56), title: "Save what matters to them",
        body: [
          older
            ? "An age check can get it wrong. A copy of their photos and messages means less to lose if an account is paused by mistake."
            : "Choose the photos, messages and contacts your child wants to keep. Then ask each app for a copy, together.",
          ...(age === "under-13" ? ["Many social media apps already ask users to be 13 or over, so an account could be closed sooner."] : []),
          "Start early. Some apps take up to 30 days, and some only keep the file ready for a few days.",
          "Other people’s messages and photos are private too, so don’t pass them on.",
          ...(begun ? ["If an account is already closed or paused, ask the app for a copy anyway. The rules don’t stop an app letting a child get or delete their own data."] : []),
        ],
        links: expected.map((app) => ({ app, name: expectedApps[app].name, ...expectedApps[app].copy })),
        warning: "If you know or suspect an account holds a nude or sexual picture or video of anyone under 18, don’t download, copy or share it. Get help first.",
      });
    }
    steps.push({
      id: "list", when: law ? "on" : "planned", day: listDue, title: "Check Ofcom’s list of apps",
      body: [
        `Ofcom ${today > listDue ? "was" : "is"} due to publish its first list of large apps by ${formatDay(listDue)}. Compare it with the apps your ${older ? "teenager" : "child"} uses.`,
        "A smaller app can be covered without being on that list. If you’re not sure, look at the app’s own help pages.",
      ],
    });
    if (!older && mayBeCovered) {
      steps.push({
        id: "accounts", when: "by", day: addDays(starts, -12), title: "Find out what each app will do",
        body: [
          "The rules cover accounts children already have. Apps don’t have to delete them, so each app decides. It might close the account, pause it until 16 or limit what it does.",
          "Read about it inside the app or on its own website. If a message asks your child to prove their age or share ID, don’t tap the link. Open the app yourself and check.",
        ],
      });
    }
    if (mayBeCovered) {
      steps.push({
        id: "start", when: law ? "on" : "planned", day: starts, title: law ? "The rules start" : "The rules are due to start",
        ...(law ? {} : { calendarTitle: "Planned start of the rules (check the date)" }),
        body: [...(law ? [] : ["This date depends on Parliament approving the rules."]), ...(older
          ? ["If an app wrongly decides your teenager is under 16, follow the app’s own steps to challenge it."]
          : [
              `From this day, covered apps ${law ? "have" : "would have"} to stop under-16s normally using an account.`,
              "Don’t lend your child your account or ID to get past an age check. The app could then treat them as an adult.",
              "Some videos and posts can still be seen without an account.",
            ])],
      });
    }
    if (!older) {
      steps.push({
        id: "review", when: "by", day: addDays(starts, 28), title: "See how it’s going",
        body: [
          "Ask who they’re missing and what has replaced the time.",
          "If they’ve moved to a new app, look at it together: who can contact them, and what they share.",
          "Be careful if someone is urging your child to move to an app or private group you don’t know.",
        ],
      });
    }
  }

  return {
    notices: noticesFor(rules, today),
    summary: stage === "stopped" ? "There’s nothing you need to do for now." : summaryFor(age, covered, others, stage),
    covered,
    others: others.map((id) => ({ id, ...otherApps[id] })),
    steps,
    later: stage === "stopped" ? [] : older
      ? [
          "The government plans safer starting settings for 16 and 17-year-olds later in 2027. These include no autoplay, a night-time break from midnight to 6am, and no contact from strangers unless they turn it on.",
          "Ask which of those settings your teenager would want to keep.",
        ]
      : [
          "When your child turns 16, this limit stops applying to them. An old account may not come back by itself, because that depends on the app.",
          "The government plans more limits for under-16s later in 2027: on strangers contacting them, sharing their location with strangers and livestreaming, including in games.",
        ],
    unsettled: stage === "stopped" ? [] : [
      ...(stage === "draft" ? ["Whether Parliament will approve the rules, and when it will vote."] : []),
      ...(today <= listDue ? ["Which apps are covered. The government has named the ones it expects, but each company has to decide whether its app fits the rules."] : []),
      "What each app will do with accounts that under-16s already have.",
      ...(today <= consultationEnds
        ? [`How age checks will work in practice. Ofcom’s guidance is a draft, open for comments until ${formatDay(consultationEnds)}.`]
        : ["How each app will check ages."]),
      "When the extra limits planned for later in 2027 will start.",
    ],
  };
}

export const sourceOrder: readonly SourceId[] = [
  "parliament-timeline", "draft-regulations", "explanatory-memorandum", "government-announcement",
  "kids-online-safety-changes", "kids-online-safety-parents", "kids-online-safety-young-people",
  "ofcom-consultation", "government-fact-sheet",
];
