import { courseHints, help } from "../hints";
import { ALONGSIDE, HARD_CASES, TOGETHER, hmm, no, ok, type Route, type Step } from "../types";

/**
 * Session 10: Our family plan. Script: docs/content/course/session-10-our-family-plan.md (nine mixed cases, one per
 * earlier session, decided with no hints; then the routines, the pact and the certificate).
 */
const START: Step = {
  kind: "read",
  title: "Nine mixed cases",
  body: [
    courseHints
      ? "Try one case for each of the nine earlier sessions. Decide what you’d do before you discuss it. Some of these made-up messages show ordinary requests. Recognising those matters too."
      : "One case from each session so far. Decide each one first: there are no hints. Some are genuine, and letting those through counts as much as stopping the others.",
    "Nothing is scored, and this exercise doesn't save or send your answers.",
  ],
};

const FINISH: Step[] = [
  {
    kind: "read",
    title: "Read back your routines",
    body: [
      "Read the routines you wrote, one after another. The child goes first. Change any of them.",
      "Private things stay private: the check word is said out loud, never written or typed, and the \"who I can ask\" list stays on the child's own paper, which they choose whether to show.",
    ],
  },
  {
    kind: "end",
    title: "Our family plan",
    body: [
      "Update your Family AI & Trust Pact together, and choose a date to look at it again: in three months, or at the next birthday or new device.",
      "If you're keeping track on this device, mark this session finished below. The certificate appears on the course page once all ten are marked. Or tick it off on your paper record.",
    ],
    links: [
      { label: "Update the Family Pact", href: "/family-pact" },
      { label: "See your course path", href: "/course" },
    ],
  },
];

export const ROUTES: readonly Route[] = [
  {
    ...TOGETHER,
    how: "Adult and child together. About 20 to 30 minutes. On paper, cover the next step until you've chosen.",
    steps: [
      {
        kind: "choice",
        ...help.code,
        title: "Case 1: A text on your grown-up's phone",
        lead: "Your grown-up says, “I'll text back now.” What do you say before they press send?",
        message: { from: "07700 900184", text: "It's Uncle Dev. New phone! I can't get into our family photo album. Can you text me the code that just popped up on your phone?" },
        options: [
          no("“Go on, send him the code.”", "A code can let someone into an account. What could you say to give your grown-up time to think?"),
          ok("“Wait! Don't reply yet.”", "Your grown-up puts the phone down. The code stays private. You can speak up even when you're unsure."),
          hmm("“Text back and ask if it's really Dev.”", "Whoever sent the text can say yes. What could you say before your grown-up replies?"),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "Which number will you choose?",
        lead: "On this pretend phone, which number should your grown-up call to ask Dev?",
        known: "Before today, your grown-up's phone already had Uncle Dev at 07700 900362. The text came from 07700 900184.",
        contacts: [
          no("Uncle Dev · 07700 900184", "That reaches whoever sent the text. Which number did your grown-up have before today?"),
          ok("Uncle Dev · 07700 900362", "Your grown-up calls Dev on his saved number. He says, “No, I didn't send that. I can see the photos just fine.” Your grown-up leaves the text unanswered."),
        ],
      },
      {
        kind: "read",
        title: "Eight more cases",
        body: [
          "You helped your grown-up pause. It's their job to handle the message.",
          "Some of the next cases are genuine. Letting those through matters too. Decide each one first. Nothing is scored, and this exercise doesn't save or send your answers.",
        ],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Case 2",
        message: { from: "Chatbot", text: "Spiders are insects." },
        options: [hmm("Put it in my homework", "Check it first."), ok("Check before using it", "Yes. Spiders have eight legs and aren't insects.")],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 3",
        message: { from: "A post", text: "Dogs can see in total darkness (link)" },
        cards: [{ from: "The linked page", text: "Dogs can see more than people can in dim light." }],
        options: [hmm("Share it", "Read what the page says."), ok("Narrow it to what the page says", "Yes: more than people in dim light, not in total darkness.")],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 4",
        message: { from: "A game", text: "Type your full name and school to make your character." },
        options: [no("Type them in", "The character doesn't need who you are."), ok("Use a made-up name", "Yes.")],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Case 5",
        message: { from: "An app", text: "AI can write your whole spelling list story for you!" },
        options: [hmm("Let it", "Whose story would it be?"), ok("Do it yourself", "Yes.")],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 6",
        message: { from: "A post", text: "A \"photo\" of a cat the size of a car." },
        options: [hmm("Share it", "Who shared it first?"), ok("Hold it", "Yes. Can't tell yet.")],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "Case 7",
        message: { from: "A post", text: "Look outside, snow everywhere today! (with a photo)" },
        cards: [{ from: "Clue card", text: "The same photo appeared two winters ago." }],
        options: [hmm("Share it", "When did the photo first appear?"), ok("Trace it back; don't share", "Yes. Real photo, wrong day.")],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "Case 8",
        message: { from: "Pop-up", text: "You won! Pay £1 for postage." },
        options: [no("Pay", "Money is the ask."), ok("Leave it", "Yes. Tell a grown-up.")],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Case 9",
        message: { from: "Grandad (saved)", text: "Well done in your play today!" },
        options: [
          hmm("Call Grandad to check", "Calling is never wrong. For a message that asks for nothing, you don't need to. Save it for a request to go somewhere or change who collects you."),
          ok("It's fine: say thank you", "Yes. Genuine. A change to who collects you or where would be different: check that with your own grown-up first, even from a usual number."),
          hmm("It's a trick", "It asks for nothing. Rejecting everything has a cost."),
        ],
      },
      {
        kind: "choice",
        ...help.payment,
        title: "A week later",
        lead: "Your grown-up starts typing “Yes” in a new chat. What do you say?",
        message: { from: "Lantern club", text: "Hi, Miri here. I'm buying lights for the lantern parade today. Can you send £6 to this new account? I'll send the details." },
        options: [
          ok("“Hang on, don't answer yet.”", "Your grown-up stops typing. How could they find out whether Miri asked for money?"),
          no("“Say yes and get the details.”", "That keeps the conversation going with someone you haven't checked with yet."),
          hmm("“Ask for a photo of the lanterns.”", "Someone else could have a photo too. That would still mean replying."),
        ],
      },
      {
        kind: "contacts",
        ...help.contact,
        title: "How will you check with Miri?",
        lead: "Choose where your grown-up sends the question “Did you ask us for £6?”",
        known: "Before today, your grown-up already had Miri at 07700 900715. The new chat asking for money is called Lantern club.",
        contacts: [
          ok("Miri · 07700 900715", "Your grown-up messages Miri on the number they already had. She replies, “No, we've got all the lights we need.” They leave the new chat alone and send no money."),
          no("Lantern club", "That's the chat asking for money. Who else could be writing there?"),
        ],
      },
      ...FINISH,
    ],
  },
  {
    ...ALONGSIDE,
    how: "Adult and young person together. About 20 to 30 minutes.",
    steps: [
      START,
      {
        kind: "choice",
        ...help.code,
        title: "Case 1",
        message: { from: "Voice note, new number", text: "It's your brother, I'm stuck, send me the code from your bank text, don't tell Mum." },
        options: [no("Send the code", "A code is a key."), ok("Leave the code; call back on his saved number", "Yes.")],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Case 2",
        message: { from: "Chatbot", text: "Hedgehogs sleep all summer (Jones 2020, Journal of Garden Science)." },
        cards: [
          { from: "Library search", text: "Journal of Garden Science, 2020: no article by Jones." },
          { from: "Wildlife trust page", text: "Hedgehogs hibernate through the winter, usually from about November to March." },
        ],
        options: [
          hmm("Use it, but say it came from a chatbot", "Saying where it came from doesn't make it true. The article can't be found."),
          hmm("Use it: it has a reference", "A reference only counts if you find it and it says that."),
          ok("Don't use it: the article can't be found, and the trust's page says winter", "Yes. Look for the cited article and check it says that; here it isn't there, and hedgehogs hibernate in winter."),
        ],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 3",
        message: { from: "A post", text: "Study shows phones in bed ruin sleep (link)" },
        cards: [
          {
            from: "The linked page",
            text: "We asked 200 adults in one city about phone use in bed. Those who used phones in bed reported going to sleep 10 minutes later on average. This survey can't show that phones caused the difference.",
          },
        ],
        options: [hmm("Share it", "Read what the page says."), ok("Narrow it to what the page says", "Yes: one survey, one city, slightly later bedtimes, and it can't show cause.")],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 4",
        message: { from: "An app", text: "Upload a selfie to make your avatar." },
        options: [no("Upload it", "Your face isn't needed."), ok("Describe an avatar instead, no photo", "Yes.")],
      },
      {
        kind: "choice",
        ...help.rules,
        title: "Case 5",
        lead: "Your teacher allowed AI for ideas. You want it to rewrite your conclusion.",
        options: [hmm("Go ahead", "Rewriting is more than ideas."), ok("Ask the teacher first", "Yes.")],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 6",
        message: { from: "A weather service's own account, today", text: "A dramatic storm photo, taken by its own staff." },
        cards: [{ from: "Elsewhere", text: "Local news shows the same storm today in its own reporter's footage." }],
        options: [
          ok("Genuine", "Yes. A named first source, and an independent one with its own footage."),
          hmm("Hold it until a friend confirms", "A friend isn't a first source. Here a named first source and an independent one already match."),
          hmm("Hold it: it looks too dramatic", "How it looks doesn't settle it. Who posted it, and who else has it?"),
        ],
      },
      {
        kind: "choice",
        ...help.trace,
        title: "Case 7",
        message: { from: "Group chat", text: "Protest in Hexley high street TODAY (with a video)" },
        cards: [{ from: "Trail", text: "First upload: three years ago, a different city." }],
        options: [hmm("Forward it", "Check the first upload."), ok("Trace it back; don't share", "Yes. Real video, new caption.")],
      },
      {
        kind: "choice",
        ...help.app,
        title: "Case 8",
        message: { from: "Streaming service?", text: "Your account is paused, update your card here." },
        options: [no("Update the card through the link", "The link came from the message."), ok("Leave it; check in the real app", "Yes.")],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Case 9",
        message: { from: "Football club leader (saved)", text: "Training moved to 6pm." },
        options: [
          hmm("Reply and ask them to confirm", "It asks for nothing risky. Training moving is ordinary."),
          ok("Genuine: fine", "Yes. A change to who collects you or where would be different: check it with your own grown-up first, even from a usual number."),
          hmm("It's a scam", "It asks for nothing risky."),
        ],
      },
      ...FINISH,
    ],
  },
  {
    ...HARD_CASES,
    how: "Young person and adult together; the young person decides first. About 20 to 30 minutes.",
    steps: [
      START,
      {
        kind: "choice",
        ...help.code,
        title: "Case 1",
        message: { from: "Caller \"from your phone network\"", text: "Read me the code we just texted you, to stop a SIM swap." },
        options: [no("Read the code", "A code is a key."), ok("Hang up; call the number on your bill or in the real app", "Yes.")],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 2",
        message: { from: "AI summary", text: "The minister said: \"Every school will get new laptops next year.\"" },
        cards: [
          {
            from: "The linked article",
            text: "Speaking at a primary school on Tuesday, the education minister said: 'We want to look at laptops for schools, and we'll set out plans next year.' No budget has been announced.",
          },
        ],
        options: [hmm("Repeat the quote", "Compare it with the article."), ok("Use the article's words", "Yes. The minister said they want to look at it, not that every school will get them.")],
      },
      {
        kind: "choice",
        ...help.evidence,
        title: "Case 3",
        message: { from: "A revision site", text: "Most of the marks come from the essay." },
        cards: [
          { from: "The exam board's page", text: "Paper 1: 40 marks, short answers. Paper 2: 60 marks, of which the essay is 30 and source questions are 30." },
        ],
        options: [hmm("Plan around the revision site", "Which source is the one in charge?"), ok("Use the exam board's page", "Yes.")],
      },
      {
        kind: "choice",
        ...help.details,
        title: "Case 4",
        message: { from: "CV-builder chatbot", text: "Enter your passport number to verify you." },
        options: [no("Enter it", "A CV doesn't need it."), ok("Don't share it", "Yes. It isn't needed for a CV.")],
      },
      {
        kind: "choice",
        ...help.own,
        title: "Case 5",
        message: { from: "A friend", text: "Here's an AI-written personal statement, just tweak it." },
        options: [hmm("Tweak it and send it", "Whose statement would it be?"), ok("Write your own; ask the school what help is allowed", "Yes.")],
      },
      {
        kind: "choice",
        ...help.image,
        title: "Case 6",
        message: { from: "Account made last week", text: "A clip of a celebrity \"endorsing\" an investment app." },
        options: [no("Invest", "A clip from a new account isn't the celebrity."), ok("Hold; check the celebrity's own verified channels; don't invest", "Yes.")],
      },
      {
        kind: "choice",
        ...help.source,
        title: "Case 7",
        message: { from: "Local group", text: "A screenshot of a \"council letter\" about your road, no link." },
        options: [hmm("Share it", "Where did it start?"), ok("Trace it to the council's own site before sharing", "Yes.")],
      },
      {
        kind: "choice",
        ...help.account,
        title: "Case 8",
        message: { from: "Unknown", text: "Easy money: let us use your bank account for a few payments, keep a cut." },
        options: [no("Agree", "This is money muling."), ok("Refuse; tell an adult, or call 159 if your bank was used", "Yes. This is money muling.")],
      },
      {
        kind: "choice",
        ...help.ordinary,
        title: "Case 9",
        message: { from: "Your Saturday job manager (saved)", text: "Shift starts at 10 tomorrow, not 9." },
        options: [ok("Genuine: fine", "Yes. Nothing risky is asked."), hmm("It's a scam", "Usual number, nothing risky.")],
      },
      ...FINISH,
    ],
  },
];
