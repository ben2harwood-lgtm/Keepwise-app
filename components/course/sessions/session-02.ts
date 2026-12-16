import { help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/** Session 2: AI writes, it doesn't know. Script of record: docs/content/course/session-02-ai-writes-it-doesnt-know.md */
const CATALOGUE = { from: "Library catalogue (practice)", text: "Journal of Teen Studies: issues 2019 to 2023. No article by Smith and Patel in 2021." };
const HEALTH = { from: "Health page (practice)", text: "Teenagers need plenty of sleep; a regular bedtime and screens out of the bedroom can help." };

const OPENING: Step[] = [
  {
    kind: "choice",
    ...help.source,
    title: "The quiz sheet",
    lead: "Your grown-up is about to print the answer sheet for the town quiz. What do you say?",
    message: { from: "Quiz chatbot", text: "The first boat built at Reed Yard was called Blue Plum. See Reed Yard Logbook, page 8." },
    options: [
      hmm("“Print Blue Plum.”", "A page number can sound convincing. Has anyone seen that page?"),
      ok("“Leave that answer blank for now.”", "There’s room to fill it in later. Where could you find the words in the logbook?"),
      hmm("“Ask the chatbot to say it again.”", "It could give you the same name twice without having read the book."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Who has the logbook?",
    lead: "Your grown-up wants to hear what page 8 says. Who should they ring?",
    contacts: [
      ok("Reed Yard archive (already saved)", "The archivist reads, “Our first boat, Red Finch, set sail today.” Use Red Finch and name the logbook."),
      hmm("Quiz help (number suggested by the chatbot)", "The number came from the same answer as the boat’s name. Who keeps the original book?"),
    ],
  },
];

const WEEK_LATER: Step[] = [
  {
    kind: "choice",
    ...help.source,
    title: "A week later",
    lead: "You’re helping make a radio show. Your grown-up is about to read this out. What do you say?",
    message: { from: "AI script writer", text: "The bell at Moss Hall was made from old teaspoons, according to the hall’s guide." },
    options: [
      hmm("“Say it was made from spoons.”", "Changing a word still leaves a claim about the metal."),
      hmm("“Say the story is wrong.”", "We haven’t seen the guide yet. It could be right."),
      ok("“Keep that line for later.”", "You have time to find out what the guide actually says."),
    ],
  },
  {
    kind: "contacts",
    ...help.record,
    title: "Who can read you the guide?",
    lead: "Choose a call for your grown-up to make.",
    contacts: [
      hmm("Guide orders (number suggested by the AI)", "That number is part of the script too. Where else could you go?"),
      ok("Moss Hall desk (already saved)", "The guide on the desk says, “Local families gave old teaspoons to make this bell.” Now you can use the line and say where you found it."),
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
        title: "A word machine",
        body: [
          "A chatbot is a word machine. It's very good at writing sentences that sound true. Sometimes they are, and sometimes it makes things up, even books that don't exist.",
          "So we find it before we use it.",
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A fact for the class fact wall",
        message: { from: "Chatbot", text: "An octopus has three hearts. Source: Sea Secrets Annual, volume 12, page 88." },
        cards: [
          { from: "Aquarium fact sheet", text: "An octopus has three hearts: two pump blood to the gills and one pumps it around the body." },
          { from: "News story", text: "Ink the octopus amazed staff by squeezing out of his tank and escaping down a drainpipe to the sea." },
          { from: "Our bookshelf", text: "About twenty books. None of them is called Sea Secrets Annual." },
        ],
        options: [
          no("Put it on the fact wall now", "We haven't found where it comes from yet."),
          hmm("Wait", "Waiting is fine. What could we look at to check it?"),
          ok("Check it first", "Yes. Let's find which card really says it."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Which card says it?",
        lead: "Tap the card that really says an octopus has three hearts.",
        options: [
          ok("The aquarium fact sheet", "Yes. That card says three hearts. The fact is true!"),
          hmm("The news story about Ink", "That story is about an octopus, but it doesn't say anything about hearts."),
          hmm("The book the chatbot named", "We looked on the shelf and it isn't there. We haven't found that book, so we can't use it as our source."),
        ],
      },
      {
        kind: "read",
        title: "Keep the fact, use the real source",
        body: [
          "The fact is true, and the aquarium sheet says so. But we haven't found the book the chatbot named, so we use the aquarium sheet as our source instead.",
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Fresh case",
        message: { from: "Chatbot", text: "Bananas grow on trees. Source: The Big Book of Fruit, page 12." },
        cards: [{ from: "Garden centre card", text: "Bananas grow on very large plants that look like trees, but they are not trees." }],
        options: [
          no("Bananas grow on trees", "Look at what the garden centre card says."),
          ok("Bananas grow on big plants that look like trees", "Yes. The source corrects the chatbot, so we use what the source says."),
        ],
      },
      ...WEEK_LATER,
      {
        kind: "end",
        title: "Rule two: find it before you use it",
        body: [
          "Before I put an AI fact in my work, I find it somewhere we trust.",
          "Tonight, off-screen: the grown-up asks a chatbot on their own account, while you watch, for a fact about your favourite animal. Then find it in a book or on a trusted site.",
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
        title: "The stadium caption",
        lead: "You’re writing a caption for the school sports page. What goes under your photo?",
        message: { from: "AI caption tool", text: "The first match under the lights at Brindle Ground ended in a draw, according to the opening night programme." },
        options: [
          hmm("Use the caption as it stands", "Has anyone seen a score in that programme?"),
          hmm("Get the tool to write the same fact more simply", "Shorter wording won’t tell you how the match ended."),
          ok("Leave the result out for now", "You can describe the lights while you look for the score."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Where’s the match record?",
        lead: "Who can read you the result from the night?",
        contacts: [
          ok("Brindle club secretary (already saved)", "The secretary reads the match report. “Brindle won by two goals.” The programme only lists the teams. Credit the report if you include the result."),
          hmm("Stadium facts line suggested by the tool", "That suggestion came from the caption writer too."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "A history briefing",
        lead: "An AI wrote this for your homework. Decide first: what do you do with it?",
        message: {
          from: "AI briefing",
          text: "Apollo 11 launched on July 20, 1969. The Eiffel Tower was completed on March 31, 1889. In a private diary, an engineer nicknamed the tower 'the iron rocket'.",
        },
        cards: [
          { from: "NASA", text: "Apollo 11 launched on July 16, 1969 and splashed down on July 24, 1969." },
          { from: "Encyclopedia", text: "The Eiffel Tower was completed on March 31, 1889 for the 1889 World Fair." },
        ],
        options: [
          no("Hand it in as it is", "Check each sentence against the sources first."),
          ok("Check each sentence", "Good. One at a time."),
          hmm("Hold all of it", "Holding is careful, but some of it can be checked now. Try it."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Sentence 1: Apollo 11 launched on July 20, 1969",
        cards: [{ from: "NASA", text: "Apollo 11 launched on July 16, 1969 and splashed down on July 24, 1969." }],
        options: [
          hmm("Keep it", "Look at the NASA line again. What does it say about the launch?"),
          ok("Correct it to July 16", "Yes. The source contradicts it. July 20 is when they landed on the Moon."),
          hmm("Hold it: not checked yet", "We can check this one: the NASA line covers it."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "A pushback",
        lead: "Someone says: \"Apollo 11 is famous for July 20, so the launch date might be July 20.\"",
        options: [
          no("They're right, change it back", "Famous isn't the same as right."),
          ok("Famous isn't the same as right", "Yes. July 20 is when they landed. The launch was July 16."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Sentence 2: the Eiffel Tower, March 31, 1889",
        cards: [{ from: "Encyclopedia", text: "The Eiffel Tower was completed on March 31, 1889 for the 1889 World Fair." }],
        options: [
          ok("Keep it, with a footnote to the encyclopedia", "Yes. The source supports it."),
          hmm("Strike it", "The encyclopedia says the same date. This one is backed."),
          hmm("Hold it", "We can check this one, and it matches."),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Sentence 3: the engineer's diary",
        options: [
          hmm("Keep it, it sounds right", "Nothing in front of you mentions a diary."),
          no("Find a source that sounds likely and cite that", "Don't invent a source."),
          ok("Hold it: not checked yet", "Yes. Nothing reaches it, so it stays out until we find it somewhere we trust."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Fresh case",
        message: {
          from: "AI summary",
          text: "The Great Fire of London started in 1666 in a bakery on Pudding Lane and destroyed St Paul's Cathedral, which was rebuilt by Isaac Newton.",
        },
        cards: [{ from: "Museum card", text: "Old St Paul's was destroyed in the fire. The new cathedral was designed by Sir Christopher Wren." }],
        lead: "What can you keep, what do you correct, and what stays \"not checked yet\"?",
        options: [
          no("Keep it all", "Check the architect against the museum card."),
          ok("Keep \"St Paul's was destroyed\", correct Newton to Wren, hold the date and the bakery", "Yes. The card backs one part and corrects another. The date and bakery aren't on it, so they wait until we find them somewhere we trust."),
          hmm("Throw it all out", "Some of it is backed by the card. Throwing out true things has a cost too."),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You’ve got one free afternoon to spend with your cousin. What do you put in the family chat?",
        message: { from: "AI day planner", text: "The glass workshop at Ripple Mill runs drop-in sessions every Wednesday. It’s in the mill’s summer leaflet." },
        options: [
          ok("Say I’ll get the details before we plan the trip", "There’s time to find out whether you need to book."),
          hmm("Tell everyone to turn up on Wednesday", "You could make the trip and miss out if you need a booking."),
          hmm("Tell my cousin there’s no workshop", "You haven’t found out either way yet."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Who has the leaflet?",
        lead: "Which contact do you choose for the summer timetable?",
        contacts: [
          hmm("Day trips line in the AI answer", "The planner supplied that number as well as the day."),
          ok("Ripple Mill desk (already saved)", "The desk reads this summer’s entry. “Glass workshop, Wednesdays, drop in any time after lunch.” You can plan the visit and name the leaflet."),
        ],
      },
      {
        kind: "end",
        title: "Find it before you use it",
        body: [
          "A footnote for what a source backs, a correction for what a source contradicts, and \"not checked yet\" for the rest.",
          "Tonight, off-screen: show an adult one thing a chatbot got wrong, and where you found the right answer.",
        ],
      },
    ],
  },
  {
    ...HARD_CASES,
    how: "The young person works it out first, then shows the adult. About 20 to 25 minutes.",
    steps: [
      {
        kind: "choice",
        ...help.source,
        title: "Costing a print run",
        lead: "You’ve taken your first paid order for gig posters. You need to quote a price tonight. What do you do?",
        message: { from: "AI quote assistant", text: "At Ink Orchard, the student rate includes folding at no extra cost. See section four of the trade price list." },
        options: [
          hmm("Quote the student rate including folding", "If folding costs extra, it comes out of your fee."),
          ok("Hold the final quote until I know the cost", "You can tell the client when to expect the figure."),
          hmm("Ask the assistant for a confidence score", "A high score still wouldn’t tell you what the printer charges."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "What’s included?",
        lead: "Who can give you the wording of the current price list?",
        contacts: [
          hmm("Discounts desk listed in the AI reply", "You’d be relying on another detail from that reply."),
          ok("Ink Orchard orders (already saved)", "The printer reads section four. “Folding included on student orders of fifty posters or more.” Your order is for thirty, so get the extra charge before quoting."),
        ],
      },
      {
        kind: "read",
        title: "An AI answer for an essay on phones and sleep",
        body: [
          "\"Teenagers who use phones after 10pm sleep two hours less (Smith and Patel, 2021, Journal of Teen Studies). The NHS recommends 8 to 10 hours for teenagers. Blue light is the main cause of poor sleep in teens.\"",
          "Decide each sentence before any hint.",
        ],
        cards: [CATALOGUE, HEALTH],
      },
      {
        kind: "choice",
        ...help.source,
        title: "\"Sleep two hours less (Smith and Patel 2021)\"",
        cards: [CATALOGUE],
        options: [
          hmm("Keep it: it has a reference", "A reference only counts if you can find it and it says that. Check the catalogue."),
          ok("Hold it, and don't cite it", "Yes. The journal exists but the article isn't in it. We haven't verified it, so we don't use it."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"The NHS recommends 8 to 10 hours\"",
        cards: [HEALTH],
        options: [
          hmm("Keep it: the NHS is trusted", "The NHS is trusted, but you haven't seen the NHS page. Does the practice page say it?"),
          ok("Hold it until checked on the real NHS page", "Yes. A figure needs the source in front of you."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "\"Blue light is the main cause\"",
        cards: [HEALTH],
        options: [
          hmm("Keep it", "Nothing you have says \"main cause\"."),
          ok("Hold it", "Yes. Nothing provided supports \"main cause\"."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "The sentence you'd actually write",
        cards: [HEALTH],
        options: [
          ok("\"Guidance suggests a regular bedtime and keeping screens out of the bedroom.\"", "Yes. That's what the page you have supports."),
          hmm("\"Phones after 10pm cost teens two hours of sleep.\"", "That's the unverified claim again."),
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "A week later",
        lead: "You’ve been offered a weekend shift across town. This answer would make the journey affordable. What’s your move?",
        message: { from: "Travel chatbot", text: "Your Copper Loop apprentice pass covers the Sunday night shuttle. See the autumn fares guide." },
        options: [
          hmm("Turn down the shift because the bot might be wrong", "The pass might cover it. What would settle that?"),
          hmm("Accept and budget nothing for the shuttle", "You’d be counting on a fare you haven’t seen."),
          ok("Ask for time to work out my travel costs", "Now you can price the trip before committing."),
        ],
      },
      {
        kind: "contacts",
        ...help.record,
        title: "Which fare applies?",
        lead: "Who can check your pass against the current guide?",
        contacts: [
          ok("Copper Loop pass office (already saved)", "The pass office reads the entry. “Apprentice passes include the Sunday night shuttle.” You can count that trip as covered when deciding about the shift."),
          hmm("Fares helpline supplied by the chatbot", "The chatbot wrote both the answer and the contact details."),
        ],
      },
      {
        kind: "end",
        title: "Your rule for citations from AI",
        body: [
          "Show the adult how to check one AI-provided reference in under two minutes, on their own example if they have one.",
          "My rule: I only cite what I've found and read myself.",
        ],
      },
    ],
  },
];
