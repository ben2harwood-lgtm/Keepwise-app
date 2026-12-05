export const checkedOn = "2026-11-27";
export const sources = {
  "dfe-ai-education": ["Department for Education guidance for England", "https://www.gov.uk/government/publications/generative-artificial-intelligence-in-education/generative-artificial-intelligence-ai-in-education"],
  "ofqual-assessments": ["Ofqual guidance on exams and assessments in England", "https://www.gov.uk/government/publications/what-people-working-in-schools-and-colleges-need-to-know-before-exams-and-assessments/what-people-working-in-schools-and-colleges-need-to-know-before-exams-and-assessments"],
  "openai-uk-terms": ["OpenAI terms for UK users", "https://openai.com/policies/eu-terms-of-use/"],
  "openai-parent-controls": ["OpenAI parental controls", "https://help.openai.com/en/articles/12315553-managing-parental-controls-in-chatgpt"],
  "openai-privacy-center": ["OpenAI ChatGPT privacy controls", "https://help.openai.com/en/articles/20001488-privacy-center-in-chatgpt"],
  "google-gemini-accounts": ["Google Gemini account requirements", "https://support.google.com/gemini/answer/13278668?hl=en-GB"],
  "google-gemini-supervised": ["Google Gemini supervised account guidance", "https://support.google.com/gemini/answer/16109150?hl=en-GB"],
  "google-gemini-privacy": ["Google Gemini privacy information", "https://support.google.com/gemini/answer/13594961?hl=en-GB"],
  "snap-terms": ["Snap terms of service", "https://www.snap.com/terms"],
  "snap-my-ai": ["Snapchat support for My AI", "https://help.snapchat.com/hc/en-gb/articles/13266788358932-What-is-My-AI-on-Snapchat-and-how-do-I-use-it"],
  "snap-parent-controls": ["Snapchat Family Centre My AI controls", "https://help.snapchat.com/hc/en-gb/articles/22628526282772-How-do-I-limit-my-teen-s-access-to-My-AI"],
  "ico-data-minimisation": ["ICO guidance on data minimisation", "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/smart-data-schemes-and-data-protection/data-minimisation/"],
  "ofcom-source-checking": ["Ofcom research on assessing online content", "https://www.ofcom.org.uk/siteassets/resources/documents/research-and-data/media-literacy-research/online-safety/helping-users-to-assess-content-online-technical-paper.pdf?v=412848"],
} as const;
export type SourceId = keyof typeof sources;

export const schoolTasks = {
  homework: "Homework",
  coursework: "Assessed coursework",
} as const;
export const schoolInstructions = {
  missing: "I have no clear instruction for this task",
  conflicting: "The instructions are unclear or conflict",
  prohibited: "The school says to complete this task without AI",
  bounded: "The school explicitly permits a specific use for this task",
} as const;
export const schoolSupports = {
  unspecified: "The permitted help is still unclear",
  hint: "One hint for a step",
  practice: "An unrelated practice example",
  feedback: "Feedback on a draft",
} as const;
export type SchoolTask = keyof typeof schoolTasks;
export type SchoolInstruction = keyof typeof schoolInstructions;
export type SchoolSupport = keyof typeof schoolSupports;

export function schoolRule(task: SchoolTask, instruction: SchoolInstruction, support: SchoolSupport) {
  const taskLabel = task === "coursework" ? "For this assessed coursework" : "For this homework";
  if (instruction === "prohibited") return `${taskLabel}, follow the school’s instruction and work without AI.`;
  if (instruction !== "bounded" || support === "unspecified") {
    return `${taskLabel}, pause AI use and ask the teacher what is allowed for this exact task.`;
  }
  if (task === "coursework") {
    return "Check the exact use with the teacher against the assessment rules. Follow the school’s instructions on permitted tools, original work and acknowledgement before using AI.";
  }
  return `For this homework, the instruction you selected covers only ${schoolSupports[support].toLowerCase()}. Follow any limits and acknowledgement instructions from the teacher.`;
}

export const familyChoices = {
  privacy: {
    label: "What stays out of prompts?",
    options: { fictional: "Use fictional examples or general questions.", noUploads: "Keep files and images off the service. Use invented practice material." },
  },
  attribution: {
    label: "How will we describe AI help?",
    options: { note: "Keep a note of what the tool helped with and follow the school’s acknowledgement rules.", explain: "Explain what we made ourselves and what AI contributed whenever we share it." },
  },
  reliance: {
    label: "What will we do before relying on an answer?",
    options: { source: "Check important claims against the original source with an adult.", pause: "Leave an uncertain answer open and ask a trusted person before acting." },
  },
  review: {
    label: "When will we revisit the rules?",
    options: { term: "Revisit these rules at the start of next term.", change: "Revisit these rules when the task, app or account changes." },
  },
} as const;

export const serviceFields = {
  purpose: "What it does",
  eligibility: "Age and account rules",
  controls: "Family controls",
  privacy: "Data and privacy",
} as const;
type ServiceField = keyof typeof serviceFields;
export type Service = { id: string; name: string; format: "assistant" | "in-app"; guide: string;
  facts: Record<ServiceField, { text: string; source: SourceId }> };

export const services: readonly Service[] = [
  { id: "chatgpt", name: "ChatGPT", format: "assistant", guide: "/library/platforms/ai-chatbots", facts: {
    purpose: { text: "General assistant for tasks such as learning, writing and creating.", source: "openai-uk-terms" },
    eligibility: { text: "OpenAI’s UK terms require at least 13 or the applicable local minimum age, and parent or guardian permission for under-18s.", source: "openai-uk-terms" },
    controls: { text: "A linked guardian can manage selected teen settings, including quiet hours. Linking does not give access to conversations.", source: "openai-parent-controls" },
    privacy: { text: "Eligible personal accounts can choose whether content is used to improve models. Workspaces can have separate controls.", source: "openai-privacy-center" },
  } },
  { id: "gemini", name: "Gemini Apps", format: "assistant", guide: "/library/platforms/ai-chatbots", facts: {
    purpose: { text: "General assistant for writing, planning and learning.", source: "google-gemini-accounts" },
    eligibility: { text: "Google’s UK help lists 13 or the applicable local age for personal or enabled school accounts. Admins must enable school access.", source: "google-gemini-accounts" },
    controls: { text: "Google’s UK guidance says Gemini Apps are unavailable for supervised accounts in the UK. Family Link controls described for other regions do not establish UK availability.", source: "google-gemini-supervised" },
    privacy: { text: "Data handling can depend on activity settings, device permissions and which apps are connected. Read the notice for the account and feature you intend to use.", source: "google-gemini-privacy" },
  } },
  { id: "my-ai", name: "Snapchat My AI", format: "in-app", guide: "/library/platforms/snapchat", facts: {
    purpose: { text: "A chatbot that answers questions inside Snapchat.", source: "snap-my-ai" },
    eligibility: { text: "Snap’s terms give 13 as the Snapchat minimum, or an older minimum depending on where you live.", source: "snap-terms" },
    controls: { text: "A parent enrolled in Family Centre can choose whether My AI replies to their teen.", source: "snap-parent-controls" },
    privacy: { text: "Snap says content shared with My AI is retained until the user deletes it.", source: "snap-my-ai" },
  } },
];

export const contextChecks = {
  home: "For home projects, choose a task you can try with fictional material. Check the account rules and what the service keeps before sharing anything.",
  school: "Ask the teacher whether this exact task, tool and account are allowed. A school account or an available feature does not establish permission.",
  chat: "Discuss why the feature is there, what it remembers and who to ask if a reply worries you. Check whether controls fit the actual account.",
} as const;

export const permissionChecks = {
  read: ["Read", "Check which files, messages or contacts it can see. Look for a way to limit it to the one item you need."],
  change: ["Change", "Check whether it can edit or delete the original. Prefer a draft or copy you can review."],
  send: ["Send", "Check whether it can contact anyone or post publicly. Keep sending as a separate adult decision."],
  spend: ["Spend", "Check whether it can buy, subscribe or use credits. Keep payment and approval separate."],
} as const;
export type Permission = keyof typeof permissionChecks;
export type PermissionState = "unknown" | "requested" | "not-shown";
export type PermissionChoices = Partial<Record<Permission, PermissionState>>;

export function permissionOutcome(choices: PermissionChoices) {
  const keys = Object.keys(permissionChecks) as Permission[];
  if (keys.some((key) => choices[key] === undefined || choices[key] === "unknown")) {
    return "Pause and check the missing scope in the provider’s permission screen and help.";
  }
  if (keys.some((key) => choices[key] === "requested")) {
    return "Check which requests the task actually needs. Decline unrelated access or use a narrower option if one is available.";
  }
  return "None of the four permissions were shown in your example. Check the provider’s settings and connected apps for any access already granted.";
}
