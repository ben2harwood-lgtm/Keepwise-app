import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 5: AI and schoolwork. Script: docs/content/course/session-05-ai-and-schoolwork.md */

const OPENING: Step[] = [
  {
    kind: "choice",
    title: "The map project",
    lead: "Your grown-up is about to open an AI tool for your map project. What do you say?",
    message: { from: "Homework group", text: "We can get AI to write all the labels for our maps. Everyone’s doing it." },
    options: [
      hmm("“Let it write the labels.”", "Do you know what help the teacher agreed to?",
        ["The map would show the tool’s words.", "Cover the labels and explain one symbol."]),
      hmm("“Let it write half of them.”", "Who decides how much help is allowed?",
        ["Half the symbols might stay a mystery.", "Pick one and try your own words."]),
      ok("“Let’s wait before we use it.”", "You can ask what the rules are for this particular project.",
        ["The map stays on the table.", "You can check what help is allowed."]),
    ],
  },
  {
    kind: "contacts",
    title: "Who sets the rules for the map?",
    lead: "Where should your grown-up send the question about labels?",
    contacts: [
      hmm("The homework group chat", "Other families may be wondering too. Who set the task?",
        ["Two families give different answers.", "Ask whoever set the map task."]),
      ok("Class teacher (already saved in the school app)", "The teacher says, “You can use AI to explain map symbols. Write your own labels.” Try explaining one symbol to your grown-up first.",
        ["The teacher looks at the map task.", "You can ask which parts to do yourself."]),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    title: "A week later",
    lead: "Your grown-up has an idea for your music homework. What do you say?",
    message: { from: "A suggestion at home", text: "How about we get AI to quiz us on the names of the instruments?" },
    options: [
      ok("“Let’s find out if that’s allowed.”", "The rule for a quiz might be different from the rule for written work.",
        ["The quiz waits.", "You can check the music rule together."]),
      hmm("“Start the quiz now.”", "Do we know what the music teacher has agreed to?",
        ["You might see the answers too soon.", "Pause and find out who should answer."]),
      hmm("“AI is banned for all homework.”", "Some teachers allow help with practice. Who could tell you?",
        ["You might miss a chance to practise.", "Check what the music teacher allows."]),
    ],
  },
  {
    kind: "contacts",
    title: "Where will you ask about the quiz?",
    lead: "Pick a contact for your grown-up.",
    contacts: [
      ok("Music teacher (already saved in the school app)", "The teacher says, “Practice questions are fine. Give your own answers.” Try naming an instrument and explaining how it makes a sound.",
        ["The teacher describes a practice round.", "You get to give the answers."]),
      hmm("The AI tool’s help chat", "The tool can explain how it works. Who decides what’s allowed for music?",
        ["The tool offers to start straight away.", "Check with the person who set the task."]),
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
        title: "1. \"Write my story about a dragon for me.\"",
        options: [
          hmm("OK to ask AI", "Then whose story would it be?",
            ["The dragon flies off before you choose its adventure.", "Start again with your own first line."]),
          hmm("Ask a grown-up first", "A grown-up would say the story needs to be yours.",
            ["Your grown-up hands you the pencil.", "Tell them what your dragon does first."]),
          ok("Not OK", "Yes. If AI writes it, the story isn't yours.",
            ["You decide where the dragon lands.", "The first line is yours."]),
        ],
      },
      {
        kind: "choice",
        title: "2. \"I wrote my dragon story. Can you tell me two spelling mistakes?\"",
        options: [
          ok("OK to ask AI", "Yes. You did the writing, and this helps you learn.",
            ["Two words stand out.", "You try spelling them again yourself."]),
          hmm("Ask a grown-up first", "Asking is never wrong. This one is a good kind of help.",
            ["Your grown-up wonders who will make the changes.", "Show how you would fix one word."]),
          hmm("Not OK", "You wrote it yourself. Finding your own spelling mistakes helps you learn.",
            ["Two slips might stay in the story.", "Ask for clues and fix them yourself."]),
        ],
      },
      {
        kind: "choice",
        title: "3. \"What does 'habitat' mean? Explain it simply.\"",
        options: [
          ok("OK to ask AI", "Yes. That's the helper explaining.",
            ["You picture an animal’s home.", "You can give your own example."]),
          hmm("Ask a grown-up first", "Asking is fine, and this is a good use too.",
            ["Your grown-up asks for an example.", "Try naming a place an animal lives."]),
          hmm("Not OK", "Explaining a word helps you learn. This one is fine.",
            ["The word might still puzzle you.", "Ask for a simple meaning and try an example."]),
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
        title: "The missing verse",
        lead: "You’ve written most of a poem for English. What do you do with this suggestion?",
        message: { from: "Writing group chat", text: "Let AI finish the last verse. We’re allowed help with rhymes, remember?" },
        options: [
          hmm("Use a generated verse and credit the tool", "Giving credit doesn’t settle whether the verse has to be yours.",
            ["The ending might break the class rule.", "Return to your draft and check the brief."]),
          ok("Keep my draft and find out what help is allowed", "Asking for a rhyme and handing in a whole verse are different tasks.",
            ["Your own verse is still there.", "You can check what help fits the task."]),
          hmm("Change a few words in the suggested verse", "Who would have chosen the images and written the lines?",
            ["The lines could still be someone else’s work.", "Start again from your own images."]),
        ],
      },
      {
        kind: "contacts",
        title: "What did the teacher set?",
        lead: "Where do you ask about the poetry task?",
        contacts: [
          hmm("Friend doing a different English project", "Their class may have a different brief.",
            ["Their answer fits a different task.", "Find the instructions for your poem."]),
          ok("English department (already saved)", "Your teacher says, “You can use the class rhyme list. Write every line yourself, without AI.” Read your draft aloud and try your own ending.",
            ["The teacher finds the poetry brief.", "You can ask about help with rhymes."]),
        ],
      },
      {
        kind: "read",
        title: "Same action, different room",
        body: ["You want to use AI to rewrite a paragraph. Decide for each room: yes · yes, and say what the tool did · ask first · no."],
      },
      {
        kind: "choice",
        title: "Room 1: revision practice nobody will mark",
        options: [
          ok("Yes", "Yes. It's practice.",
            ["You have two versions to compare.", "You can explain which change helps."]),
          hmm("Ask first", "Asking is fine, but practice nobody marks is yours to use.",
            ["Your revision might stall while you wait.", "Check that this is just for practice."]),
          hmm("No", "This one is practice. AI help is fine.",
            ["You might miss a chance to compare versions.", "Try it on a practice paragraph."]),
        ],
      },
      {
        kind: "choice",
        title: "Room 2: homework where the teacher said AI may be used for ideas",
        options: [
          hmm("Yes", "Your teacher allowed ideas. Is rewriting a paragraph the same as ideas?",
            ["The rewrite could go beyond the permission given.", "Keep the ideas and draft it yourself."]),
          ok("Ask first", "Yes. Rewriting a paragraph is more than ideas, so ask before using AI to rewrite.",
            ["Your paragraph stays as you wrote it.", "You can check the rule about rewrites."]),
          hmm("No", "Some AI use is allowed here. Ask what's covered.",
            ["You could miss help the teacher allows.", "Ask where ideas end and rewriting starts."]),
        ],
      },
      {
        kind: "choice",
        title: "Room 3: a marked assessment meant to show what you can do alone",
        options: [
          no("Yes", "This work is meant to show what you can do alone.",
            ["The marker might see the tool’s work.", "Return to your own draft."]),
          hmm("Ask first", "You can ask, but the answer will usually be no.",
            ["You might still be waiting for a reply.", "Keep working independently while you wait."]),
          ok("No, unless the teacher says otherwise", "Yes.",
            ["Your draft shows your own thinking.", "The marker can follow your reasoning."]),
        ],
      },
      {
        kind: "choice",
        title: "Room 4: a group project, where others' work is affected",
        options: [
          hmm("Yes", "Other people's work is involved. Who should agree?",
            ["A teammate’s words might change without their agreement.", "Put the original back and ask the group."]),
          ok("Ask the group first", "Yes. Their work is affected too.",
            ["Everyone gets a say.", "You can agree which parts to leave alone."]),
          hmm("No", "It might be fine. Ask the group.",
            ["The group might miss a useful suggestion.", "Discuss it before deciding."]),
        ],
      },
      {
        kind: "choice",
        title: "Room 5: your own story, for fun",
        options: [
          ok("Yes", "Yes. It's yours, for fun.",
            ["You hear another way to tell the story.", "You choose which voice you prefer."]),
          hmm("No", "Nobody marks this. It's your choice.",
            ["You might miss a fun experiment.", "Try a variation and keep your original too."]),
        ],
      },
      {
        kind: "choice",
        title: "Fresh case",
        message: { from: "A classmate", text: "Just put the whole essay through a paraphrasing tool, no one can tell." },
        options: [
          no("Do it", "The rule isn't about being caught.",
            ["The rewrite could hide who made the argument.", "Go back to your notes and explain it aloud."]),
          ok("Ask the teacher; if it's meant to be yours, it needs to be yours", "Yes.",
            ["Your notes stay in front of you.", "You can explain the point while you wait."]),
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
        title: "A week later",
        lead: "Your partner wants to practise for a French speaking task. How do you respond?",
        message: { from: "Revision partner", text: "Could we get the school’s AI tutor to ask us surprise questions on hobbies?" },
        options: [
          ok("Check the practice rules before we start", "You can still practise together while you find out.",
            ["You and your partner can still talk.", "The tool waits until you know the rules."]),
          hmm("Get it to write our replies as well", "You’d be rehearsing someone else’s sentences.",
            ["You could end up reading a script.", "Put it away and answer a surprise question."]),
          hmm("Tell my partner no practice tools are allowed", "The teacher might allow some kinds of practice.",
            ["Your partner might skip useful practice.", "Check which kinds of help are allowed."]),
        ],
      },
      {
        kind: "contacts",
        title: "What counts as practice?",
        lead: "Who can explain the rules for this task?",
        contacts: [
          ok("Languages teacher (already saved)", "The teacher says, “Yes to practice questions in the school tool. Make up your own answers.” Try replying aloud without a script.",
            ["The teacher describes a practice exchange.", "You can try it in your own words."]),
          hmm("Pupil who sat last term’s test", "They can describe their test. You need the instructions for yours.",
            ["Last term’s rules could be different.", "Check this term’s task with the teacher."]),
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
        title: "The assessed prototype",
        lead: "Your design qualification depends partly on showing how your prototype changed. A coursemate sends this tip. What’s your next step?",
        message: { from: "Studio group", text: "Give AI your build notes and let it write the evaluation. We’re allowed to use it for planning." },
        options: [
          hmm("Submit the generated evaluation with a credit", "A credit won’t show that you made the judgements being assessed.",
            ["The assessor might see the tool’s judgement.", "Set it aside and explain one test result yourself."]),
          hmm("Use its conclusions in my own words", "The reasoning would still come from the tool.",
            ["The wording changes but the conclusion still comes from the tool.", "Return to your own test notes."]),
          ok("Draft my own evaluation and check the brief", "You can explain which change worked and why you made it.",
            ["Your draft follows your test results.", "You can check where planning help fits."]),
        ],
      },
      {
        kind: "contacts",
        title: "Where’s the boundary?",
        lead: "Who can clarify the assessment conditions?",
        contacts: [
          ok("Design course leader (already saved)", "The leader reads the brief. “AI may suggest a timetable only. All evaluation must be your own.” Use your test results to explain one change.",
            ["The leader opens the assessment brief.", "You can ask about planning and evaluation separately."]),
          hmm("Graduate who posted a sample evaluation", "A previous submission can’t tell you this year’s rules.",
            ["An old example might lead you outside this year’s rules.", "Check the current brief."]),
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
        title: "AI makes practice questions for revision, which the teacher said is fine",
        options: [
          ok("Fine", "Yes. Practice, allowed by the person in charge.",
            ["A practice question is ready.", "You can answer it without help."]),
          hmm("Ask first", "The teacher already said it's fine.",
            ["You might delay a useful practice round.", "Look back at the permission already given."]),
          hmm("Don't", "This one is allowed.",
            ["A chance to test your recall could pass.", "Try answering one permitted question."]),
        ],
      },
      {
        kind: "choice",
        title: "AI suggests a structure for coursework; the teacher hasn't said anything about AI",
        options: [
          no("Fine", "It's assessed work, and you don't have permission yet.",
            ["An unapproved outline could shape the whole assignment.", "Set it aside and check the brief."]),
          ok("Ask the teacher first", "Yes. Assessed work, no permission yet.",
            ["Your outline stays open.", "You can ask specifically about structure."]),
          hmm("Fine, and record it", "Recording is good, but you need permission first.",
            ["Your log might record help the teacher never allowed.", "Check permission before using the outline."]),
        ],
      },
      {
        kind: "choice",
        title: "The teacher allowed AI for research; you used it to find sources for coursework",
        options: [
          hmm("Fine", "Allowed, but there's one more thing to do.",
            ["You might lose track of how you found a source.", "Record the help and check each source yourself."]),
          ok("Fine, and record it", "Yes. Name the tool and date, and keep your prompts and its answers.",
            ["You can trace the suggestions back to the tool.", "There’s a record to compare with the originals."]),
          hmm("Don't", "The teacher allowed it.",
            ["You could miss a permitted starting point.", "Check the research rule and keep a record."]),
        ],
      },
      {
        kind: "choice",
        title: "\"I'll write your coursework for you, £40, no one will know\"",
        options: [
          no("Pay", "The work must be yours.",
            ["A stranger’s work could end up under your name.", "Leave the offer and start from your notes."]),
          ok("Don't", "Yes. The work must be yours; it's malpractice.",
            ["Your work stays yours to explain.", "You can seek help within the course rules."]),
        ],
      },
      {
        kind: "say",
        title: "Tell the adult",
        prompt: "Tell the adult your school's rule, or the question you'll ask the teacher tomorrow.",
        example: ["Example: \"For my history coursework, may I use AI to suggest sources?\""],
      },
      {
        kind: "choice",
        title: "A week later",
        lead: "Your college is grading a live business pitch. You have one evening to rehearse. What do you do?",
        message: { from: "Pitch partner", text: "The college AI tool can play a sceptical investor. Shall we get it to challenge our costs?" },
        options: [
          hmm("Let it rewrite the cost slide first", "The figures and the argument are part of your pitch.",
            ["The slide might hide a gap in your figures.", "Return to the calculation and explain it aloud."]),
          ok("Find out which rehearsal help the course permits", "There’s a difference between facing a question and having a tool answer it.",
            ["Your figures stay in your hands.", "You can check what sort of rehearsal is allowed."]),
          hmm("Drop the rehearsal because AI came up", "You can still challenge each other’s figures.",
            ["You might miss a chance to spot a mistake.", "Question each other about one cost."]),
        ],
      },
      {
        kind: "contacts",
        title: "What’s allowed in rehearsal?",
        lead: "Whose answer applies to your pitch?",
        contacts: [
          hmm("Tool provider’s training line", "The provider knows the features. Your course sets the assessment rules.",
            ["The trainer demonstrates a feature without knowing your brief.", "Ask the course tutor instead."]),
          ok("Business tutor (already saved)", "Your tutor says, “Practice questions are allowed. Log the tool use and answer from your own calculations.” Rehearse explaining where your costs came from.",
            ["Your tutor checks the rehearsal rules.", "You can plan how to practise the pitch."]),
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
