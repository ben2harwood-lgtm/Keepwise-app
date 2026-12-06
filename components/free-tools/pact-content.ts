/**
 * Family AI & Trust Pact content (signature moment 2). Five questions a family answers together.
 * Each line is something the family agrees to; `defaultFor` lists the age bands where it starts ticked.
 * Copy is calm, second person plural, and readable by an 8-year-old with an adult.
 */

export type AgeBand = "8-12" | "13-15" | "16-18";

export const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: "8-12", label: "8 to 12" },
  { id: "13-15", label: "13 to 15" },
  { id: "16-18", label: "16 to 18" },
];

export type PactLine = { id: string; text: string; defaultFor: AgeBand[] };
export type PactSection = { id: string; question: string; hint: string; heading: string; lines: PactLine[] };

const ALL: AgeBand[] = ["8-12", "13-15", "16-18"];

export const PACT_OPENING = "We help first. No blame.";
export const PACT_OPENING_DETAIL =
  "If something goes wrong online, anyone in this family can tell us. We'll help sort it out before we talk about anything else.";

export const PACT_SECTIONS: PactSection[] = [
  {
    id: "homework",
    question: "How do we use AI for homework?",
    hint: "Check what your school allows. Many schools have their own AI rules.",
    heading: "AI and homework",
    lines: [
      { id: "hw-explain", text: "We use AI to explain things we're stuck on, not to do the work for us.", defaultFor: ALL },
      { id: "hw-adult", text: "We use AI for homework with a grown-up nearby.", defaultFor: ["8-12"] },
      { id: "hw-school", text: "We follow our school's rules on AI, and ask a teacher if we're not sure.", defaultFor: ALL },
      { id: "hw-say", text: "We say when we've used AI.", defaultFor: ["13-15", "16-18"] },
      { id: "hw-check", text: "We check AI answers somewhere else, because AI can sound sure and still be wrong.", defaultFor: ALL },
    ],
  },
  {
    id: "chatbots",
    question: "What are our limits with chatbots?",
    hint: "Chatbots include AI helpers in apps and games, and “AI friend” apps.",
    heading: "Chatbots",
    lines: [
      { id: "cb-private", text: "We don't tell a chatbot our full name, school, address or where we are.", defaultFor: ALL },
      { id: "cb-age", text: "We only use AI apps we're old enough for under the app's own rules.", defaultFor: ALL },
      { id: "cb-companion", text: "AI “friend” or companion apps aren't for us.", defaultFor: ["8-12", "13-15"] },
      { id: "cb-secret", text: "If a chatbot says something upsetting or strange, or asks us to keep a secret, we stop and tell someone.", defaultFor: ALL },
      { id: "cb-people", text: "When we're worried or sad, we talk to a real person too, not only a chatbot.", defaultFor: ALL },
    ],
  },
  {
    id: "photos",
    question: "What are our rules for photos?",
    hint: "Think about photos of yourselves and of other people.",
    heading: "Photos",
    lines: [
      { id: "ph-ask", text: "We ask before we post or send a photo of someone else.", defaultFor: ALL },
      { id: "ph-ai", text: "We don't put other people's photos into AI apps.", defaultFor: ALL },
      { id: "ph-fakes", text: "We never make or share fake pictures of real people, especially nude or sexual ones. That can be a crime, and it hurts people.", defaultFor: ["13-15", "16-18"] },
      { id: "ph-strangers", text: "We don't send photos to people we've only met online.", defaultFor: ALL },
    ],
  },
  {
    id: "fakes",
    question: "What do we do when something looks real but might not be?",
    hint: "Voices, videos and pictures can now be faked well.",
    heading: "When something might be fake",
    lines: [
      { id: "fk-callback", text: "If a call, message or video asks for money, a code or secrecy, we stop and call back on a number we already have.", defaultFor: ALL },
      { id: "fk-share", text: "We don't pass on a shocking video or picture until we know where it came from.", defaultFor: ALL },
      { id: "fk-tell", text: "If someone online asks us for photos or money, or to move to a private app, we tell someone in the family.", defaultFor: ALL },
    ],
  },
  {
    id: "who",
    question: "Who do we go to, and how do we help?",
    hint: "Pick people you'd really talk to. They don't have to live with you.",
    heading: "Who we go to",
    lines: [
      { id: "wh-noloss", text: "Telling us won't mean losing your phone or tablet.", defaultFor: ALL },
      { id: "wh-adults", text: "Grown-ups follow this pact too.", defaultFor: ALL },
      { id: "wh-review", text: "We look at this pact again every few months, and when someone gets a new phone or app.", defaultFor: ALL },
    ],
  },
];

export function defaultsFor(band: AgeBand): Set<string> {
  return new Set(PACT_SECTIONS.flatMap((s) => s.lines.filter((l) => l.defaultFor.includes(band)).map((l) => l.id)));
}
