import { quizQuestions, scoreToResult } from "./quiz-data";

// Bump when selection rules or the reused question weights change.
export const QUIZ_RESULT_VERSION = "readiness-1";
export interface QuizState { step: number; answers: (number | null)[] }
export type QuizAction =
  | { type: "choose"; question: number; index: number }
  | { type: "back" }
  | { type: "edit"; question: number }
  | { type: "reset" };
export function initialQuizState(): QuizState {
  return { step: 0, answers: quizQuestions.map(() => null) };
}
export function validAnswer(question: number, index: unknown): index is number {
  return Number.isInteger(index) && typeof index === "number" && index >= 0 &&
    index < (quizQuestions[question]?.a.length ?? 0);
}
export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case "reset": return initialQuizState();
    case "back": return { ...state, step: Math.max(0, state.step - 1) };
    case "edit": return Number.isInteger(action.question) && action.question >= 0 &&
      action.question < quizQuestions.length ? { ...state, step: action.question } : state;
    case "choose": {
      // Ignore a stale click from a question that has already advanced.
      if (action.question !== state.step || !validAnswer(state.step, action.index)) return state;
      const answers = [...state.answers];
      answers[state.step] = action.index;
      const missing = answers.findIndex((answer, question) => !validAnswer(question, answer));
      return { answers, step: missing < 0 && state.step === quizQuestions.length - 1
        ? quizQuestions.length : Math.min(state.step + 1, quizQuestions.length - 1) };
    }
  }
}

// Short actions reused from existing playbooks; no separate guidance catalogue.
function firstAction(question: number): string {
  switch (question) {
    case 1: return "Keep phones outside the bedroom overnight unless needed for calls, alarms, health monitoring or accessibility.";
    case 2: return "Review and tighten location permissions and contact settings together.";
    case 3: return "Agree they can come to you if something goes wrong and they will not lose the device.";
    case 4: return "Make clear that if a young person is targeted, they can come to you and it will not be treated as their fault.";
    case 5: return "Review privacy and stranger-contact settings on the apps they use.";
    case 6: return "Make sure they know where to turn for real support — you, a trusted adult, or a helpline — when something matters.";
    default: return 'Thank them for telling you. "I’m really glad you told me."';
  }
}
export function quizSnapshot(answers: unknown) {
  if (!Array.isArray(answers) || answers.length !== quizQuestions.length ||
      quizQuestions.some((_, question) => !validAnswer(question, answers[question]))) return null;
  const selections = quizQuestions.map((question, index) => ({
    question: index, prompt: question.q, label: question.a[answers[index]][0],
    points: question.a[answers[index]][1],
  }));
  const score = selections.reduce((sum, selection) => sum + selection.points, 0);
  const priorities = selections.filter((selection) => selection.question > 0 && selection.points > 0)
    .sort((a, b) => b.points - a.points || a.question - b.question).slice(0, 3);
  return {
    version: QUIZ_RESULT_VERSION, score, result: scoreToResult(score), selections,
    actions: priorities.map((selection) => ({ ...selection, action: firstAction(selection.question) })),
  };
}
