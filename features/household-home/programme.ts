import { CONVERSATION_STAGES, isTicked } from "../../components/FirstPhoneWalkthrough";
import type { TaskAction } from "../../contracts/task";
import { assemblePlan, type FactSet, type PublicStep } from "../../lib/first-phone/assemble";
import type { FirstPhoneChoices } from "../../lib/first-phone/choices";
import { taskKey, type Progress, type StageId } from "../../lib/first-phone/progress";
import { matchConsultations, type Consultation } from "../../lib/member/matching";
import { ACTIONS, FOCUS_ACTION, JOURNEYS, type ActionId, type Focus } from "./journeys";
import { reviewDue, type ConfirmedBy, type HouseholdHomeState } from "./state";

export type PhoneContext = {
  facts: FactSet<PublicStep>;
  consultations: Consultation[];
  choices: FirstPhoneChoices | null;
  progress: Progress;
};
type PlanItem = {
  task: TaskAction;
  title: string;
  why: string;
  href: string;
  focus: Focus;
  localId?: ActionId;
};
type DatedAction = {
  id: string;
  title: string;
  day: string | null;
  content: string;
  current: boolean;
  /** Who marked it complete, as the adult recorded it. Absent means the adult themself. */
  by?: ConfirmedBy;
};

function makeTask(id: string, contentId: string, version: number): TaskAction {
  return {
    id, content: [{ id: contentId, version }], ownerRole: "adult",
    state: "not-started", dueDate: null, reviewDate: null, outputs: [],
  };
}

function plannedAction(id: ActionId, home: HouseholdHomeState, today: string | null): PlanItem {
  const { title, why, href, focus, contentId, version } = ACTIONS[id];
  const task = makeTask(id, contentId, version);
  task.ownerRole = home.assignments?.find((item) => item.id === id)?.owner ?? "adult";
  task.reviewDate = home.reviews?.find((item) => item.id === id)?.day ?? null;
  const confirmation = home.confirmations.find((item) => item.id === id);
  if (confirmation) {
    const due = reviewDue(home, id, confirmation.day, today);
    task.state = confirmation.contentVersion === version && !due ? "marked-complete" : "needs-recheck";
    task.outputs = [{ kind: "adult-confirmation", id: confirmation.id }];
  }
  return { task, title, why, href, focus, localId: id };
}

function firstPhone(context: PhoneContext) {
  if (!context.choices) {
    return {
      next: {
        task: makeTask("choose-first-phone", "first-phone-questions", 1),
        title: "Choose the phones and age band",
        why: "The existing first-phone plan uses these choices to select the relevant steps.",
        href: "/start",
        focus: "settings" as const,
      },
      records: [],
    };
  }

  const { progress, facts, choices } = context;
  const plan = assemblePlan(facts, choices);
  const steps = [
    ...plan.steps.map((step) => ({ stage: "today" as StageId, id: step.id, title: step.title, why: step.whatItIsFor })),
    ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((item) => ({
      stage: stage.id, id: item.id, title: item.title, why: item.detail,
    }))),
  ];
  const waiting = steps.filter((step) => !isTicked(progress, taskKey(step.stage, step.id)));
  const step = waiting.find((item) => item.stage === progress.activeStage) ?? waiting[0];
  const exactLink = step?.stage === progress.activeStage ? `#first-phone-${step.stage}-${step.id}` : "#first-phone-stage-title";
  return {
    next: step ? {
      task: makeTask(taskKey(step.stage, step.id), "first-phone-walkthrough", 1),
      title: step.title,
      why: step.stage === progress.activeStage ? step.why : "Open the walkthrough and select the stage for this action.",
      href: `/library/first-phone${exactLink}`,
      focus: "settings" as const,
    } : null,
    records: steps.filter((item) => isTicked(progress, taskKey(item.stage, item.id))).map((item): DatedAction => {
      const id = taskKey(item.stage, item.id);
      return { id, title: item.title, day: progress.completed[id], content: "First-phone walkthrough", current: true };
    }),
  };
}

/** `today` (YYYY-MM-DD, local) lets a review date that has arrived bring a confirmed action back as a recheck. */
export function buildProgramme(home: HouseholdHomeState, phone: PhoneContext, today: string | null = null) {
  const journey = home.event ? JOURNEYS[home.event] : null;
  const phoneProgramme = home.event === "first-phone" ? firstPhone(phone) : null;
  const pooled: ActionId[] = journey ? [...journey.actions] : [];
  if (journey && home.focus) {
    const focusAction = FOCUS_ACTION[home.focus];
    if (!pooled.includes(focusAction)) pooled.push(focusAction);
  }
  const skipped = new Set(home.skipped ?? []);
  const setAside = pooled.filter((id) => skipped.has(id)).map((id) => plannedAction(id, home, today));
  const actions = pooled.filter((id) => !skipped.has(id)).map((id) => plannedAction(id, home, today));
  if (phoneProgramme?.next) actions.unshift(phoneProgramme.next);
  if (home.focus) {
    const focus = home.focus;
    actions.sort((a, b) => Number(b.focus === focus) - Number(a.focus === focus));
  }
  if (home.order?.length) {
    // The adult's own order wins; actions they haven't placed keep the suggested order after them.
    const rank = (item: PlanItem) => {
      // The real first-phone step comes from the walkthrough, not this list, so it keeps its place at the top.
      if (!item.localId) return -1;
      const index = home.order!.indexOf(item.localId);
      return index < 0 ? home.order!.length : index;
    };
    actions.sort((a, b) => rank(a) - rank(b));
  }

  const records: DatedAction[] = home.confirmations.map(({ id, day, contentVersion, by }) => {
    const action = ACTIONS[id];
    return {
      id, day, title: action.title, content: `Plan item ${action.contentId} · revision ${contentVersion}`,
      current: contentVersion === action.version, by,
    };
  });
  records.push(...(phoneProgramme?.records ?? []));
  records.sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
  const consultation = phoneProgramme && matchConsultations(phone.consultations, phone.choices)
    .sort((a, b) => b.consultedOn.localeCompare(a.consultedOn))[0];
  return {
    actions,
    setAside,
    next: actions.find(({ task }) => task.state !== "marked-complete") ?? null,
    records,
    practiceHref: journey ? `/library/practice/${journey.practice}` : null,
    consultation: consultation || null,
    gap: journey?.gap ?? null,
  };
}
