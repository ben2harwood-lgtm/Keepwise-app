/** Next inlines this list from the reviewed register at build time. Default closed outside Next. */
export type CopyGroup = "dashboard" | "app-guides" | "times" | "child" | "provider" | "directory" | "w3-birthday" | "w3-school"
  | "w3-carer" | "w3-two-homes" | "w3-due" | "w3-lesson" | "w3-look-closer" | "notice" | "sharing-details" | "menu"
  | "storage" | "relative" | "yearly-check-in" | "search" | "household-page" | "problem-line" | "times-step" | "plurals"
  | "practise-title" | "restore-answers" | "remove-confirm" | "holiday-times"
  | "restore-date" | "worries-help"
  | "restore-recheck" | "restore-kept"
  | "library-999" | "calendar-words" | "clear-words" | "restore-no-map" | "carer-safety" | "two-homes-safety" | "lesson-words"
  | "plan-safety" | "overnight-place" | "clear-scope" | "typing-privacy" | "programme-landline" | "travel-ni" | "travel-message" | "clear-kept"
  | "clear-changed" | "restore-old-browser" | "plan-reminders" | "tool-sheet" | "clear-unknown";
export function approved(group: CopyGroup) {
  return process.env.KEEPWISE_DASHBOARD_COPY?.split(",").includes(group) === true;
}
