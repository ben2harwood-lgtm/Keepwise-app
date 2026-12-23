import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 3: A source can exist and still not back the claim. Script: docs/content/course/session-03-a-source-can-exist.md */
const SRC_A = { from: "Source A (made-up study summary)", text: "The trial ran for eight weeks and included 120 participants aged 13 to 15. Pupils reported enjoying reading more." };
const SRC_B = { from: "Source B (made-up article)", text: "The article discusses screens and sleep but does not report on grades." };
const REF_1 = { from: "[1] Study summary", text: "Pupils at schools that introduced uniform reported feeling more part of the school. Exam results were not measured." };
const REF_2 = { from: "[2] Survey page", text: "Of 1,200 parents asked, 732 said they preferred their child's school to have a uniform." };
const REF_3 = {
  from: "[3] News article",
  text: "An article about a school's Ofsted report. It mentions the school's uniform and, separately, its anti-bullying work, without linking them.",
};

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.source,
    title: "A notice for the swap table",
    lead: "Your grown-up is about to post this in the family group. What do you say?",
    message: { from: "Swap table chat", text: "Bring any toy to the swap. It says so on the stall list!" },
    options: [
      ok("“Hold on before you post.”", "You’ve got time to find the exact words on the list.",
        ["The post stays on the screen.", "You have time to check the toy list."]),
      hmm("“Tell everyone to bring toys.”", "Which toys does the list actually mention?",
        ["Someone might bring a bag of soft toys.", "Pause the post and check which toys count."]),
      hmm("“Tell them the swap is off.”", "Nothing here says the event is off.",
        ["Families might miss the swap.", "Check the list before calling it off."]),
    ],
  },
  {
    kind: "contacts",
    known: "Already in the phone before today: Swap organiser.",
    ...help.record,
    title: "Where will you ask?",
    lead: "Your grown-up wants to hear the stall list. Pick a contact.",
    contacts: [
      hmm("The person who posted in the chat", "They’ve told you what they think it means. Who wrote the list?",
        ["The same words come back in the chat.", "Try the person running the table."]),
      ok("Swap organiser", "The organiser reads, “Toy stall for wooden puzzles only.” Tell the family they can bring wooden puzzles. Other toys aren’t on this list.",
        ["The organiser unfolds the list.", "You can hear which toys are on it."]),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.source,
    title: "A week later",
    lead: "Your grown-up has a pen ready to write the headline for your club magazine. What do you suggest?",
    message: { from: "Garden group post", text: "Every seed in the club garden grew! See the gardeners’ notebook." },
    options: [
      hmm("“Write ‘Most seeds grew!’”", "‘Most’ is still a number you haven't seen. Does the notebook count them?",
        ["Readers picture most pots full.", "Find where the notebook says how many."]),
      hmm("“Write ‘Every seed grew!’”", "Does the notebook cover the whole garden?",
        ["Readers might think every pot was full.", "Leave a gap and look for the pot’s colour."]),
      ok("“Leave space for the headline.”", "You can choose the words once you know what the gardeners counted.",
        ["The headline can wait.", "You have space to add the pot’s name."]),
    ],
  },
  {
    kind: "contacts",
    known: "Already in the phone before today: Club gardener.",
    ...help.record,
    title: "Who will you ask about the seeds?",
    lead: "Where should your grown-up ask to hear the notebook entry?",
    contacts: [
      ok("Club gardener", "The gardener reads, “Every bean in the blue pot grew.” That’s a headline you can use. The entry says nothing about the other pots.",
        ["The gardener opens the notebook.", "You can check which pot they watched."]),
      hmm("Replies under the garden post", "More people repeating a headline won’t tell you what the notebook says.",
        ["People talk about different pots.", "Find the person who kept the notes."]),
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
        title: "Open the book",
        body: ["A link is like someone saying \"it's in this book\". We still open the book and find the page."],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A post about snails",
        message: { from: "A post", text: "Scientists say a snail can sleep for 10 years! (link: Garden Animal Facts)" },
        options: [
          no("Share it with the class", "Let's open the link first.",
            ["A friend might repeat the story about years.", "Hold the story and read the page."]),
          hmm("Wait", "Waiting is good. What could we look at?",
            ["The class is still wondering.", "Find the part about rest."]),
          ok("Check the page", "Yes. Let's read what the page really says.",
            ["You open the page together.", "Your finger lands on a word about time."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "What the page says",
        cards: [{ from: "Garden Animal Facts (made up for practice)", text: "Some snails can rest for a long time, for months, when the weather is very dry." }],
        lead: "Does the page say 10 years?",
        options: [
          ok("No. It says months", "Yes. The page is about snails resting, but it doesn't say 10 years. The post made the number bigger.",
            ["The class changes the caption.", "It now says how long the snail can rest."]),
          hmm("It doesn't say, but it could still be true", "The page says months. A post's number needs a page that backs it, and this one doesn't.",
            ["The poster says years and nobody can show where it came from.", "Use the page's own words."]),
          hmm("Yes", "Read it again together. Find the words about how long.",
            ["Your poster could say years.", "Point to the word after the number."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Fresh case",
        message: { from: "School newsletter", text: "Sports day is on Friday (see the school calendar)." },
        cards: [{ from: "School calendar", text: "Sports day: this Friday." }],
        options: [
          ok("It matches", "Yes. Good sources often do. You can believe this one.",
            ["Both cards point to Friday.", "You can mark sports day together."]),
          hmm("Ask the school to say it again", "Asking is never wrong. Here you don't need to: the calendar already says the same, and matching sources are a good sign.",
            ["Someone at school says yes, Friday.", "You can mark sports day now."]),
          hmm("It's a trick", "Checking is good, and this one checks out. The calendar says the same.",
            ["You might miss sports day.", "Check the two days side by side."]),
        ],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "Check the source says what the answer says",
        body: [
          "When something has a link, I open it and find the part that says it.",
          "Tonight, off-screen: open one link someone shared with you this week and find the sentence that backs it, or doesn't.",
        ],
      },
    ],
  },
  {
    ...ALONGSIDE,
    how: "The young person leads, with an adult alongside. About 20 minutes.",
    steps: [
      {
        kind: "choice",
        ...help.source,
        title: "The band list",
        lead: "You’re organising a band for the school showcase. A friend sends this. What do you tell the others?",
        message: { from: "Band chat", text: "We can all bring an extra guest. It says “guest places” on the performers’ sheet." },
        options: [
          ok("Wait before promising anyone a seat", "You need to know how many places the sheet allows.",
            ["The band waits before inviting anyone.", "There’s time to count the places together."]),
          hmm("Invite one guest each", "“Guest places” doesn’t say how the seats are shared out.",
            ["Extra guests could arrive without seats.", "Pause the invitations and check the limit."]),
          hmm("Tell everyone guests can’t come", "There may be places. Find out who gets them.",
            ["Seats could go unused.", "Find the whole sentence about guests."]),
        ],
      },
      {
        kind: "contacts",
        known: "Already in the phone before today: Showcase organiser.",
        ...help.record,
        title: "What does the sheet say?",
        lead: "Where do you ask for the full line about guests?",
        contacts: [
          hmm("Friend who quoted the two words", "They’ve only passed on part of the line. Who issued it?",
            ["You hear the same two words again.", "Ask whoever arranged the seats."]),
          ok("Showcase organiser", "The organiser reads, “Two guest places per band.” You have two places between you, even with five people in the band.",
            ["The organiser finds the guest list.", "You can check how the places are shared."]),
        ],
      },
      {
        kind: "read",
        title: "A chatbot answer for science homework",
        body: [
          "\"A study found that an eight-week programme of 10-minute daily reading improved exam results for teenagers by a whole grade [Source A]. Another study proved phones in bedrooms cause bad grades [Source B].\"",
        ],
        cards: [SRC_A, SRC_B],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Source A and \"a whole grade\"",
        cards: [SRC_A],
        options: [
          hmm("Use it as written", "Find the words about exam results in Source A.",
            ["Your homework could report grades nobody measured.", "Go back to what pupils said."]),
          ok("Narrow it: the trial found pupils enjoyed reading more", "Yes. Source A backs an eight-week trial with 120 pupils who enjoyed reading more. Not \"a whole grade\".",
            ["The sentence now matches the question pupils answered.", "A reader can trace it to the trial."]),
          hmm("Drop it completely", "Source A does back part of it. Keep what it carries.",
            ["A useful finding might disappear.", "Keep the part about enjoying reading."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Source B and \"phones cause bad grades\"",
        cards: [SRC_B],
        options: [
          no("Use it: it's about phones", "Being on a nearby topic isn't backing.",
            ["A reader might expect grade results.", "Look for what the study measured."]),
          hmm("Narrow it", "What's left to narrow? Source B never mentions grades.",
            ["Even a smaller claim could link phones to grades.", "Remove the link and check the topic."]),
          ok("Drop it", "Yes. It's about screens and sleep. It doesn't support the claim at all.",
            ["The paragraph no longer promises evidence about grades.", "The source can stand on its own."]),
        ],
      },
      {
        kind: "say",
        title: "Say it the right way",
        prompt: "Fill this in out loud for Source B: \"This source is about ____, but the claim says ____.\"",
        example: ["Example: \"This source is about screens and sleep, but the claim says phones cause bad grades.\""],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Fresh case",
        message: { from: "Video caption", text: "Study proves dogs understand 1,000 words (link)" },
        cards: [{ from: "Linked summary", text: "One trained dog learned the names of over 1,000 toys." }],
        options: [
          no("Share it as it is", "Read the summary: who, and what kind of words?",
            ["Readers might expect every dog to do it.", "Check which dog and which words."]),
          ok("Narrow it: one trained dog learned over 1,000 toy names", "Yes. One dog, toy names. Not dogs in general.",
            ["The caption follows one dog’s training.", "Readers know what the names were for."]),
          hmm("It's fake", "The study is real. The caption just says more than it does.",
            ["A real finding might be lost.", "Restore the details about the trained dog."]),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You want to enter your comic in a local exhibition. What do you do with this advice?",
        message: { from: "Drawing club post", text: "They take black and white comics too. Look at the entry form under “Colour”." },
        options: [
          hmm("Start colouring it in just in case", "That could take hours. Does the form require colour?",
            ["Hours of drawing might need doing twice.", "Keep your pages and check the full rule."]),
          ok("Hold off changing the pages until I know the rule", "The heading tells you where to look. You still need the line beneath it.",
            ["Your pages stay as you drew them.", "You can read the entry rules first."]),
          hmm("Send it in because the heading matches", "The heading alone doesn’t say which entries count.",
            ["A heading could hide a condition.", "Pause the entry and read the next line."]),
        ],
      },
      {
        kind: "contacts",
        known: "Already in the phone before today: Exhibition team.",
        ...help.record,
        title: "Which entries count?",
        lead: "Choose who to ask for the exact wording.",
        contacts: [
          ok("Exhibition team", "They read, “Colour or black and white artwork welcome.” Your comic fits the rule as it is.",
            ["The team finds the entry form.", "You can ask about black and white pages."]),
          hmm("Another account sharing the drawing club post", "A second share gives you the same claim again.",
            ["Another copy shows just the heading.", "Go back to the exhibition team."]),
        ],
      },
      {
        kind: "end",
        title: "A source can exist and still not back the claim",
        body: [
          "Narrow the claim to what the source says. If nothing's left, drop it.",
          "Tonight, off-screen: open one link someone shared with you this week and find the sentence that backs it, or doesn't.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then explains it to the adult. About 20 to 25 minutes.",
    steps: [
      {
        kind: "choice",
        ...help.source,
        title: "The tools allowance",
        lead: "You’re about to spend £90 on tools for your apprenticeship. What do you do?",
        message: { from: "Trainee forum", text: "Buy the kit yourself and claim it back. The starter handbook has a whole page on equipment costs." },
        options: [
          hmm("Buy the kit and keep my receipt", "A receipt proves what you spent. Will this purchase qualify?",
            ["You could be left with the bill.", "Pause the purchase and check the ordering rules."]),
          hmm("Assume I have to pay for everything", "The page may offer help on specific terms.",
            ["You might pay for kit the office supplies.", "Ask how to order it first."]),
          ok("Wait before spending my own money", "Find the sentence that covers buying your own tools.",
            ["Your money stays put.", "You can check which kits the scheme covers."]),
        ],
      },
      {
        kind: "contacts",
        known: "Already in the phone before today: Apprenticeship office.",
        ...help.record,
        title: "Whose terms apply?",
        lead: "Who can read you the rule for your intake?",
        contacts: [
          ok("Apprenticeship office", "The office reads, “We pay suppliers directly for approved kits. We cannot refund personal purchases.” Order through the office instead.",
            ["The office finds the approved list.", "You can ask who places the order."]),
          hmm("Kit shop recommended in the thread", "The seller can price the tools. Your training provider sets the terms.",
            ["The shop can sell you a kit but can’t confirm your allowance.", "Check with the scheme instead."]),
        ],
      },
      {
        kind: "read",
        title: "A coursework paragraph with three references",
        body: [
          "\"School uniform improves exam results [1]. A 2019 survey found most parents support uniform [2]. Uniform also reduces bullying, according to Ofsted [3].\"",
          "All three references are made up for practice. Rule on each before any hint.",
        ],
        cards: [REF_1, REF_2, REF_3],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"Uniform improves exam results\" [1]",
        cards: [REF_1],
        options: [
          hmm("Backs it", "Look for exam results in [1].",
            ["A reader might expect exam data.", "Replace the claim with what pupils reported."]),
          ok("Doesn't back the exam claim", "Yes. It measured belonging, not results, so the exam claim goes. If belonging fits your essay, that's a different sentence: \"In one study, pupils reported feeling more part of the school after uniform was introduced.\"",
            ["The exam claim comes out of the draft.", "You can consider the finding about belonging separately."]),
          hmm("Backs it a bit: it says pupils felt better", "Feeling better isn't exam results. Look at what [1] measured.",
            ["The draft leans on feelings to claim results.", "Say what the study measured, and nothing more."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"A 2019 survey found most parents support uniform\" [2]",
        cards: [REF_2],
        options: [
          hmm("Backs it", "Look for the year.",
            ["The survey might appear to speak for every parent.", "Limit the sentence to those who replied."]),
          ok("Backs a narrower claim", "Yes: \"In one survey, 732 of 1,200 parents preferred uniform.\" The year isn't given, so drop \"2019\".",
            ["Your sentence sticks to the respondents.", "The missing year stays out."]),
          hmm("Doesn't back it", "732 of 1,200 is most. It backs the claim without the year.",
            ["A genuine preference might disappear from the essay.", "Keep what the respondents said."]),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"Uniform reduces bullying, according to Ofsted\" [3]",
        cards: [REF_3],
        options: [
          hmm("Backs part of it, so keep the sentence", "Both topics are in the article, but nothing joins them. Each part needs its own sentence.",
            ["The essay joins two facts the article keeps apart.", "Say each thing on its own."]),
          no("Backs it: both are in the article", "Being in the same article isn't the same as one causing the other.",
            ["Readers might infer a link the author never made.", "Separate the two topics."]),
          ok("Doesn't back it", "Yes. The article mentions both but never links them. Drop it.",
            ["The paragraph no longer joins unrelated findings.", "Each statement can stand on its own evidence."]),
        ],
      },
      {
        kind: "say",
        title: "Explain it to the adult",
        prompt: "In one sentence, tell the adult why [3] doesn't count.",
        example: ["Example: \"The article talks about uniform and about bullying, but it never says one affects the other.\""],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You’re deciding whether to sell your handmade badges at a night market. Should you budget for a table?",
        message: { from: "Stallholders’ chat", text: "Your pitch fee covers a folding table. Check the equipment section of the booking terms." },
        options: [
          ok("Leave the table cost open for now", "You need the part that says what comes with your pitch.",
            ["Your budget still has room for hire.", "You can check what the pitch includes."]),
          hmm("Spend the table money on more stock", "The section might list equipment you can hire separately.",
            ["You might run short if hire costs extra.", "Keep the money aside until you check."]),
          hmm("Book a table elsewhere straight away", "You could end up paying twice.",
            ["You could end up paying twice.", "Check your booking before hiring elsewhere."]),
        ],
      },
      {
        kind: "contacts",
        known: "Already in the phone before today: Night market bookings.",
        ...help.record,
        title: "What comes with the pitch?",
        lead: "Where can you get the exact terms for your booking?",
        contacts: [
          hmm("Seller who went to last year’s event", "Their booking may have had different terms.",
            ["Last year’s deal might have changed.", "Check this year’s confirmation with the organiser."]),
          ok("Night market bookings", "They read, “One folding table included with every indoor pitch.” Your confirmation says indoor, so you can take table hire off your budget.",
            ["The team finds your pitch details.", "You can ask which terms apply indoors."]),
        ],
      },
      {
        kind: "end",
        title: "Your check before a reference goes in",
        body: [
          "I read the part of the source that matters, and write only what it carries.",
          "Tonight, off-screen: open one link someone shared with you this week and find the sentence that backs it, or doesn't.",
        ],
      },
    ],
  },
];
