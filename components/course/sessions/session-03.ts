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
      ok("“Hold on before you post.”", "You’ve got time to find the exact words on the list."),
      hmm("“Tell everyone to bring toys.”", "Which toys does the list actually mention?"),
      hmm("“Tell them the swap is off.”", "Nothing here says the event is off."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Where will you ask?",
    lead: "Your grown-up wants to hear the stall list. Pick a contact.",
    contacts: [
      hmm("The person who posted in the chat", "They’ve told you what they think it means. Who wrote the list?"),
      ok("Swap organiser (already saved)", "The organiser reads, “Toy stall for wooden puzzles only.” Tell the family they can bring wooden puzzles. Other toys aren’t on this list."),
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
      hmm("“Write ‘Every seed grew!’”", "Does the notebook cover the whole garden?"),
      ok("“Leave space for the headline.”", "You can choose the words once you know what the gardeners counted."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Who will you ask about the seeds?",
    lead: "Where should your grown-up ask to hear the notebook entry?",
    contacts: [
      ok("Club gardener (already saved)", "The gardener reads, “Every bean in the blue pot grew.” That’s a headline you can use. The entry says nothing about the other pots."),
      hmm("Replies under the garden post", "More people repeating a headline won’t tell you what the notebook says."),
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
          no("Share it with the class", "Let's open the link first."),
          hmm("Wait", "Waiting is good. What could we look at?"),
          ok("Check the page", "Yes. Let's read what the page really says."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "What the page says",
        cards: [{ from: "Garden Animal Facts (made up for practice)", text: "Some snails can rest for a long time, for months, when the weather is very dry." }],
        lead: "Does the page say 10 years?",
        options: [
          ok("No. It says months", "Yes. The page is about snails resting, but it doesn't say 10 years. The post made the number bigger."),
          hmm("Yes", "Read it again together. Find the words about how long."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Fresh case",
        message: { from: "School newsletter", text: "Sports day is on Friday (see the school calendar)." },
        cards: [{ from: "School calendar", text: "Sports day: this Friday." }],
        options: [
          ok("It matches", "Yes. Good sources often do. You can believe this one."),
          hmm("It's a trick", "Checking is good, and this one checks out. The calendar says the same."),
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
          ok("Wait before promising anyone a seat", "You need to know how many places the sheet allows."),
          hmm("Invite one guest each", "“Guest places” doesn’t say how the seats are shared out."),
          hmm("Tell everyone guests can’t come", "There may be places. Find out who gets them."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "What does the sheet say?",
        lead: "Where do you ask for the full line about guests?",
        contacts: [
          hmm("Friend who quoted the two words", "They’ve only passed on part of the line. Who issued it?"),
          ok("Showcase organiser (already saved)", "The organiser reads, “Two guest places per band.” You have two places between you, even with five people in the band."),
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
          hmm("Use it as written", "Find the words about exam results in Source A."),
          ok("Narrow it: the trial found pupils enjoyed reading more", "Yes. Source A backs an eight-week trial with 120 pupils who enjoyed reading more. Not \"a whole grade\"."),
          hmm("Drop it completely", "Source A does back part of it. Keep what it carries."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Source B and \"phones cause bad grades\"",
        cards: [SRC_B],
        options: [
          no("Use it: it's about phones", "Being on a nearby topic isn't backing."),
          hmm("Narrow it", "What's left to narrow? Source B never mentions grades."),
          ok("Drop it", "Yes. It's about screens and sleep. It doesn't support the claim at all."),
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
          no("Share it as it is", "Read the summary: who, and what kind of words?"),
          ok("Narrow it: one trained dog learned over 1,000 toy names", "Yes. One dog, toy names. Not dogs in general."),
          hmm("It's fake", "The study is real. The caption just says more than it does."),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You want to enter your comic in a local exhibition. What do you do with this advice?",
        message: { from: "Drawing club post", text: "They take black and white comics too. Look at the entry form under “Colour”." },
        options: [
          hmm("Start colouring it in just in case", "That could take hours. Does the form require colour?"),
          ok("Hold off changing the pages until I know the rule", "The heading tells you where to look. You still need the line beneath it."),
          hmm("Send it in because the heading matches", "The heading alone doesn’t say which entries count."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Which entries count?",
        lead: "Choose who to ask for the exact wording.",
        contacts: [
          ok("Exhibition team (already saved)", "They read, “Colour or black and white artwork welcome.” Your comic fits the rule as it is."),
          hmm("Another account sharing the drawing club post", "A second share gives you the same claim again."),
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
          hmm("Buy the kit and keep my receipt", "A receipt proves what you spent. Will this purchase qualify?"),
          hmm("Assume I have to pay for everything", "The page may offer help on specific terms."),
          ok("Wait before spending my own money", "Find the sentence that covers buying your own tools."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Whose terms apply?",
        lead: "Who can read you the rule for your intake?",
        contacts: [
          ok("Apprenticeship office (already saved)", "The office reads, “We pay suppliers directly for approved kits. We cannot refund personal purchases.” Order through the office instead."),
          hmm("Kit shop recommended in the thread", "The seller can price the tools. Your training provider sets the terms."),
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
          hmm("Backs it", "Look for exam results in [1]."),
          ok("Doesn't back the exam claim", "Yes. It measured belonging, not results, so the exam claim goes. If belonging fits your essay, that's a different sentence: \"In one study, pupils reported feeling more part of the school after uniform was introduced.\""),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"A 2019 survey found most parents support uniform\" [2]",
        cards: [REF_2],
        options: [
          hmm("Backs it", "Look for the year."),
          ok("Backs a narrower claim", "Yes: \"In one survey, 732 of 1,200 parents preferred uniform.\" The year isn't given, so drop \"2019\"."),
          hmm("Doesn't back it", "732 of 1,200 is most. It backs the claim without the year."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"Uniform reduces bullying, according to Ofsted\" [3]",
        cards: [REF_3],
        options: [
          no("Backs it: both are in the article", "Being in the same article isn't the same as one causing the other."),
          ok("Doesn't back it", "Yes. The article mentions both but never links them. Drop it."),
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
          ok("Leave the table cost open for now", "You need the part that says what comes with your pitch."),
          hmm("Spend the table money on more stock", "The section might list equipment you can hire separately."),
          hmm("Book a table elsewhere straight away", "You could end up paying twice."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "What comes with the pitch?",
        lead: "Where can you get the exact terms for your booking?",
        contacts: [
          hmm("Seller who went to last year’s event", "Their booking may have had different terms."),
          ok("Night market bookings (already saved)", "They read, “One folding table included with every indoor pitch.” Your confirmation says indoor, so you can take table hire off your budget."),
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
