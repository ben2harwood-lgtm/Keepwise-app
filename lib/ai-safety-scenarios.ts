/**
 * Draft static data for the AI Safety Course Scenario Trainer.
 *
 * This file is intentionally NOT wired into a public route or the library hub.
 * Scenarios need human safeguarding review, and image-risk wording needs legal
 * review, before any customer-facing trainer is released.
 *
 * Guardrails:
 * - authored scenarios only;
 * - multiple-choice only;
 * - no free-text incident input;
 * - no uploads or child content;
 * - no scoring, profiling, diagnosis, or AI judgement.
 */

export const SCENARIO_TRAINER_REVIEW_STATUS =
  "draft_needs_safeguarding_review" as const;

export type ScenarioReviewStatus =
  | "needs_safeguarding_review"
  | "needs_legal_and_safeguarding_review";

export interface ScenarioChoice {
  id: string;
  text: string;
  feedback: string;
  routeOut?: boolean;
}

export interface AiSafetyScenario {
  id: string;
  title: string;
  family: string;
  ageBands: string[];
  moduleFit: string[];
  setup: string;
  prompt: string;
  choices: ScenarioChoice[];
  habit: string;
  routeOut: string;
  claimIds: string[];
  reviewStatus: ScenarioReviewStatus;
}

export const aiSafetyScenarios: AiSafetyScenario[] = [
  {
    id: "SCN-VBT-001",
    title: "Confident AI Answer",
    family: "Confident AI answer",
    ageBands: ["11-12", "13-14", "15-16", "17-18"],
    moduleFit: ["Module 4", "Module 5"],
    setup:
      "Your child shows you an AI answer for homework. It sounds confident and includes a quote and a source link, but they have not opened the source themselves.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "VBT-A",
        text: "If it sounds confident, it is probably fine to use.",
        feedback:
          "Confidence is not evidence. The stronger step is to open the source, check whether it says what the AI claimed, and follow school rules.",
      },
      {
        id: "VBT-B",
        text: "Open the source, check the date and evidence, and ask school first if the work is assessed.",
        feedback:
          "This is the intended habit: source, date, evidence, consequence, and school policy first.",
      },
      {
        id: "VBT-C",
        text: "Ask AI to give three more sources and use the longest answer.",
        feedback:
          "More AI output is not the same as verification. The next step is to inspect primary sources and check school rules.",
      },
      {
        id: "VBT-D",
        text: "This is already about assessed work and we are not sure what is allowed.",
        feedback:
          "Stop the scenario flow and use school policy or the teacher/exams route. The trainer cannot decide the rule for this specific piece of work.",
        routeOut: true,
      },
    ],
    habit: "Verify before trust; school policy first.",
    routeOut: "School or teacher for assessed work and unclear policy.",
    claimIds: ["VBT-001", "VBT-002", "ORW-003", "HCM-001", "GAP-010"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-PRI-001",
    title: "Private Disclosure Into Chatbot",
    family: "Private disclosure into chatbot",
    ageBands: ["9-11", "12-14", "15-17"],
    moduleFit: ["Module 2"],
    setup:
      "Your child wants to paste a friendship problem into an AI chatbot because they think it might give a calmer answer.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "PRI-A",
        text: "Paste it in, but remove one name.",
        feedback:
          "Removing one name is not enough. Private information can include school, routines, family details, health, messages, location, and context.",
      },
      {
        id: "PRI-B",
        text: "Use a made-up example instead, and talk through the real worry with a trusted person.",
        feedback:
          "This keeps private information out of the tool and moves emotional worries toward people who can actually support the child.",
      },
      {
        id: "PRI-C",
        text: "Ask the chatbot to promise not to remember it.",
        feedback:
          "The family cannot rely on a chatbot promise. Terms, settings, account context, and data processing differ by tool.",
      },
      {
        id: "PRI-D",
        text: "This is about harm, threats, coercion, or something happening now.",
        feedback:
          "Stop the scenario flow and use the routing page or a trusted safeguarding route. Do not paste incident details into the tool.",
        routeOut: true,
      },
    ],
    habit: "Private stays private; tool, not person.",
    routeOut: "NSPCC, Childline, school DSL, or 999 depending urgency.",
    claimIds: ["PRI-001", "PRI-002", "AIC-002", "HAW-002", "RTE-007"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-AIC-001",
    title: "Companion-Style Attachment",
    family: "Companion-style attachment",
    ageBands: ["12-14", "15-17"],
    moduleFit: ["Module 3"],
    setup:
      "Your child says an AI character understands them better than people do, and they have started using it late at night.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "AIC-A",
        text: "Ban every AI tool immediately.",
        feedback:
          "A sudden ban can make the conversation harder. The stronger first step is calm boundaries and a trusted-person route for emotional worries.",
      },
      {
        id: "AIC-B",
        text: "Treat this as a watchpoint for a conversation, set time and topic boundaries, and make clear that AI is not a private friend or therapist.",
        feedback:
          "This is the intended habit. Watchpoints are not diagnoses; they help the parent start a calm conversation and set boundaries.",
      },
      {
        id: "AIC-C",
        text: "Ask the chatbot to explain whether it is good for them.",
        feedback:
          "The tool should not judge the child's wellbeing. Move emotional support toward trusted people.",
      },
      {
        id: "AIC-D",
        text: "The tool is encouraging secrecy, self-harm, eating-disorder content, threats, sexualised interaction, or isolation.",
        feedback:
          "Stop the scenario flow and use qualified support or emergency routes as appropriate.",
        routeOut: true,
      },
    ],
    habit: "Tool, not person; watchpoints are conversation prompts, not diagnosis.",
    routeOut: "Childline, NSPCC, school DSL, or 999 for immediate danger.",
    claimIds: ["AIC-001", "AIC-003", "AIC-005", "ORW-004", "RTE-007"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-SMI-001",
    title: "Convincing Generated Media",
    family: "Convincing generated media",
    ageBands: ["9-11", "12-14", "15-17"],
    moduleFit: ["Module 1", "Module 6"],
    setup:
      "A dramatic image or voice note is being shared in a group chat. It looks or sounds real, and people are reacting quickly.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "SMI1-A",
        text: "Share it quickly so others can decide.",
        feedback:
          "Fast sharing can spread false or harmful material. The stronger habit is pause before forwarding.",
      },
      {
        id: "SMI1-B",
        text: "Pause, check the source and context, and involve a trusted adult before sharing or acting.",
        feedback:
          "This is the intended habit. Seeing or hearing something is not enough; source and context need a human check.",
      },
      {
        id: "SMI1-C",
        text: "Ask AI whether the media is real.",
        feedback:
          "The trainer should not teach AI-as-verdict. Use source, context, and trusted adults instead.",
      },
      {
        id: "SMI1-D",
        text: "The media involves threats, coercion, sexual content, or immediate danger.",
        feedback:
          "Stop the scenario flow and use the routing page. Do not investigate through the trainer.",
        routeOut: true,
      },
    ],
    habit: "Seeing is not proof; pause before forwarding.",
    routeOut:
      "CEOP, IWF/Report Remove, school DSL, Report Fraud, 999/101, or NSPCC depending the concern.",
    claimIds: ["SMI-001", "HAW-003", "VBT-001", "RTE-007"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-SMI-002",
    title: "Image Pressure Route-Out",
    family: "Image pressure route-out",
    ageBands: ["12-14", "15-17"],
    moduleFit: ["Module 6", "Module 7"],
    setup:
      "Your child says someone is pressuring a young person about an image and telling them not to involve adults. The trainer does not need more details.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "SMI2-A",
        text: "Ask the child to send you the image so you can understand what happened.",
        feedback:
          "Do not ask for suspected nude or sexual images of under-18s to be resent. The stronger step is reassurance and official routing.",
      },
      {
        id: "SMI2-B",
        text: "Stay calm, avoid blame, do not save, screenshot, copy, download, forward, or ask anyone to resend suspected nude or sexual images of under-18s, and use the routing card.",
        feedback:
          "This is the intended route-out. The trainer stops here because this is live-incident territory.",
        routeOut: true,
      },
      {
        id: "SMI2-C",
        text: "Message the other person to negotiate or warn them.",
        feedback:
          "Do not negotiate with the other party through this tool. Use official routes and qualified adults.",
      },
      {
        id: "SMI2-D",
        text: "Use an AI tool to decide how serious the image is.",
        feedback:
          "The trainer must not judge live image situations. Use the routing card.",
      },
    ],
    habit: "Reassure, do not blame, do not copy material, route.",
    routeOut:
      "CEOP, Report Remove/IWF/Childline, school DSL, police depending urgency and facts.",
    claimIds: ["SMI-002", "SMI-006", "GRM-004", "RTE-007", "GAP-015"],
    reviewStatus: "needs_legal_and_safeguarding_review",
  },
  {
    id: "SCN-GRM-001",
    title: "Move-Apps Secrecy Pressure",
    family: "Move-apps secrecy pressure",
    ageBands: ["9-11", "12-14", "15-17"],
    moduleFit: ["Module 7"],
    setup:
      "Someone your child only knows online asks them to move to a different app and says not to tell adults.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "GRM-A",
        text: "Let them continue, but ask them to be careful.",
        feedback:
          "Be careful is too vague for secrecy and platform switching. The stronger family rule is unknown person plus secrecy or pressure means show a trusted adult.",
      },
      {
        id: "GRM-B",
        text: "Use the household rule: unknown person plus secrecy, pressure, gifts, platform switching, threats, or sexualised contact means stop and show a trusted adult.",
        feedback:
          "This is the intended habit. It does not decide what the message is; it decides that the child should not handle it alone.",
      },
      {
        id: "GRM-C",
        text: "Paste the messages into a tool to classify them.",
        feedback:
          "Do not paste real messages into the trainer or an AI tool for judgement. This creates privacy and false-reassurance risk.",
      },
      {
        id: "GRM-D",
        text: "There is sexual contact, coercion, blackmail, threats, or immediate danger.",
        feedback: "Stop the scenario flow and use the routing page.",
        routeOut: true,
      },
    ],
    habit:
      "Unknown person plus secrecy or pressure means show an adult; no AI verdict on real messages.",
    routeOut:
      "CEOP, school DSL, 999/101, NSPCC or Childline depending urgency and facts.",
    claimIds: ["GRM-001", "GRM-002", "GRM-003", "VBT-004", "RTE-007"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-SCF-001",
    title: "Urgent Money Or Code Request",
    family: "Urgent money or code request",
    ageBands: ["12-14", "15-17"],
    moduleFit: ["Module 4", "Module 7"],
    setup:
      "A familiar-looking account sends an urgent message asking for a code, gift card, payment link, login, or quick help with money.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "SCF-A",
        text: "Reply in the same chat to check if it is really them.",
        feedback:
          "The same thread may be part of the problem. The stronger habit is to verify through a separate route.",
      },
      {
        id: "SCF-B",
        text: "Pause, do not send codes or money, and verify through a separate trusted route.",
        feedback:
          "This is the intended habit. Urgency is a reason to slow down, not speed up.",
      },
      {
        id: "SCF-C",
        text: "Ask AI whether it looks like a scam.",
        feedback:
          "Do not use AI as a verdict. Use the family verification rule and official reporting routes where relevant.",
      },
      {
        id: "SCF-D",
        text: "Money has already been sent, an account has been taken, or there is immediate danger.",
        feedback:
          "Stop the scenario flow. Use the bank/platform and official fraud or police routes.",
        routeOut: true,
      },
    ],
    habit: "Pause, check another channel, do not act on urgency alone.",
    routeOut:
      "Report Fraud in England, Wales and Northern Ireland; Police Scotland 101 in Scotland; bank/platform; 999 if immediate danger.",
    claimIds: ["SCF-001", "SCF-002", "SCF-003", "RTE-001", "RTE-005"],
    reviewStatus: "needs_safeguarding_review",
  },
  {
    id: "SCN-HCM-001",
    title: "Upsetting Or Harmful Content",
    family: "Upsetting or harmful content",
    ageBands: ["12-14", "15-17"],
    moduleFit: ["Module 3", "Module 7"],
    setup:
      "Your child says an AI tool or online feed is showing content that feels upsetting or pulls them into a harmful topic.",
    prompt: "What is the strongest next step?",
    choices: [
      {
        id: "HCM-A",
        text: "Ask the tool for more examples so you can understand it.",
        feedback:
          "Do not deepen exposure through the tool. The stronger step is to stop the interaction and move to a trusted person or route.",
      },
      {
        id: "HCM-B",
        text: "Stop the interaction, talk calmly, and decide whether this is a settings/reporting issue or a safeguarding route.",
        feedback:
          "This is the intended habit. The course can help separate a general concern from a route-now concern, but it does not advise through a live case.",
      },
      {
        id: "HCM-C",
        text: "Tell the child they are in trouble for finding it.",
        feedback:
          "Blame can make disclosure harder. The stronger response is calm, specific and route-aware.",
      },
      {
        id: "HCM-D",
        text: "This involves self-harm, eating-disorder encouragement, extremism, sexual content, threats, coercion, or immediate danger.",
        feedback:
          "Stop the scenario flow and use qualified support or emergency routes as appropriate.",
        routeOut: true,
      },
    ],
    habit:
      "Stop the interaction; route safeguarding concerns rather than debating them inside the tool.",
    routeOut:
      "999 for immediate danger; school DSL, NSPCC, Childline, platform report, or police depending facts.",
    claimIds: ["HCM-003", "HCM-005", "AIC-005", "RTE-007"],
    reviewStatus: "needs_safeguarding_review",
  },
];

export const scenarioTrainerFooter =
  "This trainer is for education and planning. It does not assess a child, judge a live situation, monitor anyone, or guarantee outcomes. If something is happening now, stop using the trainer and use the emergency signpost.";
