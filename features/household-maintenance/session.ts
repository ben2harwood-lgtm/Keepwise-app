import { validDay } from "../../contracts/primitives";
import { ACTIONS, FOCUS_ACTION, JOURNEYS, type ActionId } from "../household-home/journeys";
import type { HouseholdHomeState } from "../household-home/state";
import type { DatedNotice } from "../household-changes/changes";
import { GOALS, type Goal, type Preferences } from "./state";

export const GOAL_LABELS: Record<Goal, string> = {
  notifications: "Notification preferences",
  permissions: "Permissions review",
  recheck: "Practical recheck",
};

type SessionItem = {
  id: string;
  goal: Goal;
  title: string;
  why: string;
  action: string;
  href?: string;
};

const goalItems: Record<Goal, SessionItem> = {
  notifications: {
    id: "goal-notifications", goal: "notifications", title: "Practise a quiet reminder preference",
    why: "You chose notification preferences.",
    action: "Use the quiet preference on this page and compare the session with and without the fictional update.",
  },
  permissions: {
    id: "goal-permissions", goal: "permissions", title: "Rehearse one app permission decision",
    why: "You chose to review permissions.",
    action: "Choose an answer in the fictional app permission conversation.",
    href: "/library/practice/app-asks-permissions",
  },
  recheck: {
    id: "goal-recheck", goal: "recheck", title: "Try a backup sample recheck",
    why: "You chose a practical recheck.",
    action: "Open the backup practice and compare a practice file.",
    href: "/library/x/backup-restore-drill",
  },
};

const goalForAction: Partial<Record<ActionId, Goal>> = {
  "chat-boundaries": "notifications",
  "app-decision": "permissions",
  "photo-privacy": "permissions",
  "screen-routine": "recheck",
};

export function compileSession(
  preferences: Preferences, home: HouseholdHomeState | null, examples: boolean, day: string,
  matchedNotices: readonly DatedNotice[] = [],
): SessionItem[] {
  const items: SessionItem[] = [];
  const chosen = (goal: Goal) => preferences.goals.includes(goal);
  if (examples && !preferences.quiet && chosen("notifications") && validDay(day) && day >= "2026-11-27") {
    items.push({
      ...goalItems.notifications,
      id: "fixture-source-change-2026-11-27",
      title: "Revisit a fictional notification choice",
      why: "In the example, the notification guide changed on 27 November 2026. You chose this topic.",
      action: "Compare the fictional choices: a single weekly summary or a notice after each activity. Choose which you would keep.",
    });
  }
  if (examples && chosen("recheck") && validDay(day) && day > "2026-11-24") {
    items.push({
      ...goalItems.recheck,
      id: "fixture-sample-recheck-2026-11-24",
      why: "The fictional sample matched on 27 October 2026 and was due for a recheck on 24 November 2026.",
    });
  }
  if (home?.event) {
    const ids: ActionId[] = [...JOURNEYS[home.event].actions];
    if (home.focus) ids.push(FOCUS_ACTION[home.focus]);
    for (const id of new Set(ids)) {
      const goal = goalForAction[id];
      if (!goal || !chosen(goal)) continue;
      const entry = ACTIONS[id];
      const notice = preferences.quiet ? undefined : matchedNotices.find((item) =>
        item.affected.id === entry.contentId && item.affected.version === entry.version &&
        validDay(day) && item.date <= day && day <= item.reviewBy);
      if (notice) {
        items.unshift({
          id: `change-${notice.id}`, goal, title: "Review the current household briefing",
          why: `${notice.kind[0].toUpperCase()}${notice.kind.slice(1)} dated ${notice.date} for “${entry.title}”.`,
          action: "Open the household briefing for the current guidance.",
          href: "/library/x/household-changes",
        });
        continue;
      }
      const confirmation = home.confirmations.find((item) => item.id === id);
      if (confirmation?.contentVersion === entry.version) continue;
      items.push({
        id: `home-${id}-${entry.version}-${confirmation ? "recheck" : "open"}`,
        goal, title: entry.title, href: entry.href,
        why: confirmation
          ? `You marked an earlier revision complete on ${confirmation.day}. Your household plan has a newer revision.`
          : "This action is open in your household plan and fits one of your selected goals.",
        action: entry.why,
      });
    }
  }
  items.push(...GOALS.filter(chosen).map((goal) => goalItems[goal]));
  // Use at most one action per chosen goal. A dated trigger or household action takes priority over a general exercise.
  return GOALS.flatMap((goal) => {
    const item = items.find((candidate) => candidate.goal === goal);
    return item ? [item] : [];
  });
}

export function sessionText(
  preferences: Preferences, actions: SessionItem[], completed: readonly string[], examples: boolean, day: string,
): string {
  return [
    "Household maintenance session",
    `Created locally on ${day}.`,
    `Goals: ${preferences.goals.map((goal) => GOAL_LABELS[goal]).join(", ") || "None selected"}.`,
    `Fictional examples: ${examples ? "Included when relevant" : "Off"}.`,
    `Source-change notices in this session: ${preferences.quiet ? "Quiet" : "Show relevant notices when matching is selected"}.`,
    "",
    ...actions.flatMap((item) => [
      item.title, item.why, item.action,
      completed.includes(item.id) ? "Marked complete by you." : "Open.", "",
    ]),
    "Known gaps: items labelled fictional are examples. Current device and provider conditions remain unknown.",
    "A session mark records what you chose here. Your household action record remains separate.",
    "",
  ].join("\n");
}
