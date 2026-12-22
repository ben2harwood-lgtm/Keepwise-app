/** The fuller family check-in, once a year, and its ticks. Shows only once Ben approves every line (KW-352/yearly-check-in). */
export const YEARLY = {
  heading: "Yearly family check-in",
  due: "Time for your yearly family check-in",
  next: "It’s the yearly one, so allow about half an hour.",
  intro: "Once a year your check-in is a fuller one. Allow about half an hour, ideally together.",
  ticks: "Tick each step as you go. Your ticks stay in this browser, so you can stop and come back.",
  done: "Done",
  unsaved: "This browser couldn’t save your ticks, so they may be gone when you come back.",
  usualDue: "Time for your family check-in",
  ageGroup: "One question · About 1 min",
  minutes: "About 30 min · Everyone",
  plan: { title: "Look over your whole plan", text: "Is anything missing, or no longer needed?", link: "Go to your whole plan" },
  phones: { title: "Check each child’s phone again", text: "Phones and apps change in a year. Go through the phone steps again on each one.", link: "Open the phone steps" },
  agreement: { title: "Talk about your family agreement again", text: "Does it still fit? If not, make a new one together.", link: "Open the agreement maker" },
} as const;
