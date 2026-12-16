import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 5: AI and schoolwork. Script: docs/content/course/session-05-ai-and-schoolwork.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.rules,
    title: "The map project",
    lead: "Your grown-up is about to open an AI tool for your map project. What do you say?",
    message: { from: "Homework group", text: "We can get AI to write all the labels for our maps. Everyone’s doing it." },
    options: [
      hmm("“Let it write the labels.”", "Do you know what help the teacher agreed to?"),
      hmm("“Let it write half of them.”", "Who decides how much help is allowed?"),
      ok("“Let’s wait before we use it.”", "You can ask what the rules are for this particular project."),
    ],
  },
  {
    kind: "contacts",
    ...help.teacher,
    title: "Who sets the rules for the map?",
    lead: "Where should your grown-up send the question about labels?",
    contacts: [
      hmm("The homework group chat", "Other families may be wondering too. Who set the task?"),
      ok("Class teacher (already saved in the school app)", "The teacher says, “You can use AI to explain map symbols. Write your own labels.” Try explaining one symbol to your grown-up first."),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.rules,
    title: "A week later",
    lead: "Your grown-up has an idea for your music homework. What do you say?",
    message: { from: "A suggestion at home", text: "How about we get AI to quiz us on the names of the instruments?" },
    options: [
      ok("“Let’s find out if that’s allowed.”", "The rule for a quiz might be different from the rule for written work."),
      hmm("“Start the quiz now.”", "Do we know what the music teacher has agreed to?"),
      hmm("“AI is banned for all homework.”", "Some teachers allow help with practice. Who could tell you?"),
    ],
  },
  {
    kind: "contacts",
    ...help.teacher,
    title: "Where will you ask about the quiz?",
    lead: "Pick a contact for your grown-up.",
    contacts: [
      ok("Music teacher (already saved in the school app)", "The teacher says, “Practice questions are fine. Give your own answers.” Try naming an instrument and explaining how it makes a sound."),
      hmm("The AI tool’s help chat", "The tool can explain how it works. Who decides what’s allowed for music?"),
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Sit side by side. The adult reads aloud. About 15 minutes.",
    steps: [
      ...OPENING,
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
        ...help.own,
        title: "1. \"Write my story about a dragon for me.\"",
        options: [
          hmm("OK to ask AI", "Then whose story would it be?"),
          hmm("Ask a grown-up first", "A grown-up would say the story needs to be yours."),
          ok("Not OK", "Yes. If AI writes it, the story isn't yours."),
        ],
      },
      {
        kind: "choice",
        ...help.practice,
        title: "2. \"I wrote my dragon story. Can you tell me two spelling mistakes?\"",
        options: [
          ok("OK to ask AI", "Yes. You did the writing, and this helps you learn."),
          hmm("Ask a grown-up first", "Asking is never wrong. This one is a good kind of help."),
          hmm("Not OK", "You wrote it yourself. Finding your own spelling mistakes helps you learn."),
        ],
      },
      {
        kind: "choice",
        ...help.practice,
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
      ...WEEK_LATER,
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
        kind: "choice",
        ...help.rules,
        title: "The missing verse",
        lead: "You’ve written most of a poem for English. What do you do with this suggestion?",
        message: { from: "Writing group chat", text: "Let AI finish the last verse. We’re allowed help with rhymes, remember?" },
        options: [
          hmm("Use a generated verse and credit the tool", "Giving credit doesn’t settle whether the verse has to be yours."),
          ok("Keep my draft and find out what help is allowed", "Asking for a rhyme and handing in a whole verse are different tasks."),
          hmm("Change a few words in the suggested verse", "Who would have chosen the images and written the lines?"),
        ],
      },
      {
        kind: "contacts",
        ...help.teacher,
        title: "What did the teacher set?",
        lead: "Where do you ask about the poetry task?",
        contacts: [
          hmm("Friend doing a different English project", "Their class may have a different brief."),
          ok("English department (already saved)", "Your teacher says, “You can use the class rhyme list. Write every line yourself, without AI.” Read your draft aloud and try your own ending."),
        ],
      },
      {
        kind: "read",
        title: "Same action, different room",
        body: ["You want to use AI to rewrite a paragraph. Decide for each room: yes · yes, and say what the tool did · ask first · no."],
      },
      {
        kind: "choice",
        ...help.practice,
        title: "Room 1: revision practice nobody will mark",
        options: [ok("Yes", "Yes. It's practice."), hmm("Ask first", "Asking is fine, but practice nobody marks is yours to use."), hmm("No", "This one is practice. AI help is fine.")],
      },
      {
        kind: "choice",
        ...help.rules,
        title: "Room 2: homework where the teacher said AI may be used for ideas",
        options: [
          hmm("Yes", "Your teacher allowed ideas. Is rewriting a paragraph the same as ideas?"),
          ok("Ask first", "Yes. Rewriting a paragraph is more than ideas, so ask before using AI to rewrite."),
          hmm("No", "Some AI use is allowed here. Ask what's covered."),
        ],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Room 3: a marked assessment meant to show what you can do alone",
        options: [
          no("Yes", "This work is meant to show what you can do alone."),
          hmm("Ask first", "You can ask, but the answer will usually be no."),
          ok("No, unless the teacher says otherwise", "Yes."),
        ],
      },
      {
        kind: "choice",
        ...help.group,
        title: "Room 4: a group project, where others' work is affected",
        options: [hmm("Yes", "Other people's work is involved. Who should agree?"), ok("Ask the group first", "Yes. Their work is affected too."), hmm("No", "It might be fine. Ask the group.")],
      },
      {
        kind: "choice",
        ...help.practice,
        title: "Room 5: your own story, for fun",
        options: [ok("Yes", "Yes. It's yours, for fun."), hmm("No", "Nobody marks this. It's your choice.")],
      },
      {
        kind: "choice",
        ...help.own,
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
        kind: "choice",
        ...help.rules,
        title: "A week later",
        lead: "Your partner wants to practise for a French speaking task. How do you respond?",
        message: { from: "Revision partner", text: "Could we get the school’s AI tutor to ask us surprise questions on hobbies?" },
        options: [
          ok("Check the practice rules before we start", "You can still practise together while you find out."),
          hmm("Get it to write our replies as well", "You’d be rehearsing someone else’s sentences."),
          hmm("Tell my partner no practice tools are allowed", "The teacher might allow some kinds of practice."),
        ],
      },
      {
        kind: "contacts",
        ...help.teacher,
        title: "What counts as practice?",
        lead: "Who can explain the rules for this task?",
        contacts: [
          ok("Languages teacher (already saved)", "The teacher says, “Yes to practice questions in the school tool. Make up your own answers.” Try replying aloud without a script."),
          hmm("Pupil who sat last term’s test", "They can describe their test. You need the instructions for yours."),
        ],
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
        kind: "choice",
        ...help.rules,
        title: "The assessed prototype",
        lead: "Your design qualification depends partly on showing how your prototype changed. A coursemate sends this tip. What’s your next step?",
        message: { from: "Studio group", text: "Give AI your build notes and let it write the evaluation. We’re allowed to use it for planning." },
        options: [
          hmm("Submit the generated evaluation with a credit", "A credit won’t show that you made the judgements being assessed."),
          hmm("Use its conclusions in my own words", "The reasoning would still come from the tool."),
          ok("Draft my own evaluation and check the brief", "You can explain which change worked and why you made it."),
        ],
      },
      {
        kind: "contacts",
        ...help.teacher,
        title: "Where’s the boundary?",
        lead: "Who can clarify the assessment conditions?",
        contacts: [
          ok("Design course leader (already saved)", "The leader reads the brief. “AI may suggest a timetable only. All evaluation must be your own.” Use your test results to explain one change."),
          hmm("Graduate who posted a sample evaluation", "A previous submission can’t tell you this year’s rules."),
        ],
      },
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
        ...help.rules,
        title: "AI makes practice questions for revision, which the teacher said is fine",
        options: [ok("Fine", "Yes. Practice, allowed by the person in charge."), hmm("Ask first", "The teacher already said it's fine."), hmm("Don't", "This one is allowed.")],
      },
      {
        kind: "choice",
        ...help.rules,
        title: "AI suggests a structure for coursework; the teacher hasn't said anything about AI",
        options: [
          no("Fine", "It's assessed work, and you don't have permission yet."),
          ok("Ask the teacher first", "Yes. Assessed work, no permission yet."),
          hmm("Fine, and record it", "Recording is good, but you need permission first."),
        ],
      },
      {
        kind: "choice",
        ...help.rules,
        title: "The teacher allowed AI for research; you used it to find sources for coursework",
        options: [
          hmm("Fine", "Allowed, but there's one more thing to do."),
          ok("Fine, and record it", "Yes. Name the tool and date, and keep your prompts and its answers."),
          hmm("Don't", "The teacher allowed it."),
        ],
      },
      {
        kind: "choice",
        ...help.own,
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
        kind: "choice",
        ...help.rules,
        title: "A week later",
        lead: "Your college is grading a live business pitch. You have one evening to rehearse. What do you do?",
        message: { from: "Pitch partner", text: "The college AI tool can play a sceptical investor. Shall we get it to challenge our costs?" },
        options: [
          hmm("Let it rewrite the cost slide first", "The figures and the argument are part of your pitch."),
          ok("Find out which rehearsal help the course permits", "There’s a difference between facing a question and having a tool answer it."),
          hmm("Drop the rehearsal because AI came up", "You can still challenge each other’s figures."),
        ],
      },
      {
        kind: "contacts",
        ...help.teacher,
        title: "What’s allowed in rehearsal?",
        lead: "Whose answer applies to your pitch?",
        contacts: [
          hmm("Tool provider’s training line", "The provider knows the features. Your course sets the assessment rules."),
          ok("Business tutor (already saved)", "Your tutor says, “Practice questions are allowed. Log the tool use and answer from your own calculations.” Rehearse explaining where your costs came from."),
        ],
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
