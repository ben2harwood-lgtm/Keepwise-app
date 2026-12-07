import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route } from "../types";

/** Session 5: AI and schoolwork. Script: docs/content/course/session-05-ai-and-schoolwork.md */
export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      {
        kind: "read",
        title: "A helper that explains",
        body: [
          "AI can help us learn, like a helper that explains. But homework is for our brain to do the work.",
          "So the rule is: try first, then ask the helper to explain, then do it ourselves. If you're not sure, ask your teacher.",
        ],
      },
      {
        kind: "choice",
        title: "1. \"Write my story about a dragon for me.\"",
        options: [
          hmm("OK to ask AI", "Then whose story would it be?"),
          hmm("Ask a grown-up first", "A grown-up would say the story needs to be yours."),
          ok("Not OK", "Yes. If AI writes it, the story isn't yours."),
        ],
      },
      {
        kind: "choice",
        title: "2. \"I wrote my dragon story. Can you tell me two spelling mistakes?\"",
        options: [
          ok("OK to ask AI", "Yes. You did the writing, and this helps you learn."),
          hmm("Ask a grown-up first", "Asking is never wrong. This one is a good kind of help."),
          hmm("Not OK", "You wrote it yourself. Finding your own spelling mistakes helps you learn."),
        ],
      },
      {
        kind: "choice",
        title: "3. \"What does 'habitat' mean? Explain it simply.\"",
        options: [
          ok("OK to ask AI", "Yes. That's the helper explaining."),
          hmm("Ask a grown-up first", "Asking is fine, and this is a good use too."),
          hmm("Not OK", "Explaining a word helps you learn. This one is fine."),
        ],
      },
      {
        kind: "say",
        title: "Our home rule",
        prompt: "Say it in your own words: \"At home, AI can help me ____. It doesn't ____.\"",
        example: ["Example: \"At home, AI can help me understand words and find my spelling mistakes. It doesn't write my work for me.\""],
      },
      {
        kind: "end",
        title: "Try first, then ask the helper, then do it yourself",
        body: ["Tonight, off-screen: ask the teacher, or look on the school's website, for its AI rule."],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "read",
        title: "Same action, different room",
        body: ["You want to use AI to rewrite a paragraph. Decide for each room: yes · yes, and say what the tool did · ask first · no."],
      },
      {
        kind: "choice",
        title: "Room 1: revision practice nobody will mark",
        options: [ok("Yes", "Yes. It's practice."), hmm("Ask first", "Asking is fine, but practice nobody marks is yours to use."), hmm("No", "This one is practice. AI help is fine.")],
      },
      {
        kind: "choice",
        title: "Room 2: homework where the teacher said AI may be used for ideas",
        options: [
          hmm("Yes", "Your teacher allowed ideas. Is rewriting a paragraph the same as ideas?"),
          ok("Ask first", "Yes. Rewriting a paragraph is more than ideas, so ask before using AI to rewrite."),
          hmm("No", "Some AI use is allowed here. Ask what's covered."),
        ],
      },
      {
        kind: "choice",
        title: "Room 3: a marked assessment meant to show what you can do alone",
        options: [
          no("Yes", "This work is meant to show what you can do alone."),
          hmm("Ask first", "You can ask, but the answer will usually be no."),
          ok("No, unless the teacher says otherwise", "Yes."),
        ],
      },
      {
        kind: "choice",
        title: "Room 4: a group project, where others' work is affected",
        options: [hmm("Yes", "Other people's work is involved. Who should agree?"), ok("Ask the group first", "Yes. Their work is affected too."), hmm("No", "It might be fine. Ask the group.")],
      },
      {
        kind: "choice",
        title: "Room 5: your own story, for fun",
        options: [ok("Yes", "Yes. It's yours, for fun."), hmm("No", "Nobody marks this. It's your choice.")],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "A classmate", text: "Just put the whole essay through a paraphrasing tool, no one can tell." },
        options: [
          no("Do it", "The rule isn't about being caught."),
          ok("Ask the teacher; if it's meant to be yours, it needs to be yours", "Yes."),
        ],
      },
      {
        kind: "say",
        title: "The explain-it-back test",
        prompt: "Explain one paragraph of your own recent homework to the adult. If you can, the learning happened.",
        example: ["If you use AI where it's allowed, say so: \"AI helped with ...; the rest is mine.\""],
      },
      {
        kind: "end",
        title: "Find out the rule from the person in charge",
        body: [
          "Ask: \"For this task, may I use AI to do this one thing?\"",
          "Write down your school's AI rule in your own words, or who you'll ask and when.",
          "Tonight, off-screen: ask the teacher, or look on the school's website, for its AI rule.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then tells the adult. About 20 to 25 minutes.",
    steps: [
      {
        kind: "read",
        title: "The rules for coursework",
        body: [
          "For coursework under JCQ (GCSE, A level and other JCQ qualifications): work submitted for assessment must be your own.",
          "Where AI use is allowed, say which parts came from AI, name the tool and when you used it, and keep your prompts and the AI's answers.",
          "JCQ treats AI misuse as malpractice; penalties can include losing marks or disqualification. In Scotland, check your school's and exam body's rules.",
        ],
      },
      {
        kind: "choice",
        title: "AI makes practice questions for revision, which the teacher said is fine",
        options: [ok("Fine", "Yes. Practice, allowed by the person in charge."), hmm("Ask first", "The teacher already said it's fine."), hmm("Don't", "This one is allowed.")],
      },
      {
        kind: "choice",
        title: "AI suggests a structure for coursework; the teacher hasn't said anything about AI",
        options: [
          no("Fine", "It's assessed work, and you don't have permission yet."),
          ok("Ask the teacher first", "Yes. Assessed work, no permission yet."),
          hmm("Fine, and record it", "Recording is good, but you need permission first."),
        ],
      },
      {
        kind: "choice",
        title: "The teacher allowed AI for research; you used it to find sources for coursework",
        options: [
          hmm("Fine", "Allowed, but there's one more thing to do."),
          ok("Fine, and record it", "Yes. Name the tool and date, and keep your prompts and its answers."),
          hmm("Don't", "The teacher allowed it."),
        ],
      },
      {
        kind: "choice",
        title: "\"I'll write your coursework for you, £40, no one will know\"",
        options: [no("Pay", "The work must be yours."), ok("Don't", "Yes. The work must be yours; it's malpractice.")],
      },
      {
        kind: "say",
        title: "Tell the adult",
        prompt: "Tell the adult your school's rule, or the question you'll ask the teacher tomorrow.",
        example: ["Example: \"For my history coursework, may I use AI to suggest sources?\""],
      },
      {
        kind: "end",
        title: "Before using AI on coursework",
        body: [
          "My rule: for coursework I ask first, and I keep my prompts and the AI's answers.",
          "Tonight, off-screen: ask the teacher, or look on the school's website, for its AI rule.",
        ],
      },
    ],
  },
];
