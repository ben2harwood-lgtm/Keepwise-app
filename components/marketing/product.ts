/**
 * The whole KeepWise package, for the marketing pages (plan of record: "KeepWise Ultimate: the 10/10 product").
 * One list so the homepage, /what-you-get and /how-it-works never disagree.
 *
 * Truthfulness rules (CAP Code; Ben, 6 Dec): every item is "now" only if a visitor can use it today; everything
 * else is "planned" and shown as such. No "safe", "protected", "guarantee" or detection claims, no outcome claims,
 * no statistics that are not in content/claims/register.json. Owner: Team 7 (Style).
 */

export type Status = "now" | "planned";
export type Pillar = "spot" | "setup" | "grow";
export type Access = "free" | "member";

export interface Feature {
  name: string;
  what: string;
  pillar: Pillar;
  access: Access;
  status: Status;
  /** Only for "now" items with a page a visitor can open. */
  href?: string;
  /** Overrides the "Planned" tag, e.g. a month the plan of record commits to. */
  when?: string;
}

export const PILLARS: Record<Pillar, { n: string; title: string; promise: string }> = {
  spot: {
    n: "01",
    title: "Spot the fakes",
    promise: "Question a message, image or link. Know what to ask on a call. Call back before acting.",
  },
  setup: {
    n: "02",
    title: "Set up right and live well",
    promise: "Every person, device, app, game and AI tool set up with care and rechecked on a schedule.",
  },
  grow: {
    n: "03",
    title: "Grow up AI-wise and online-wise",
    promise: "Use AI and the internet well, question what you see, and live by rules the family agreed.",
  },
};

export const FEATURES: Feature[] = [
  // Spot the fakes
  { name: "Family code word and callback card", what: "Pick a code word and a callback rule together in five minutes, then print cards with trusted numbers for the fridge and every wallet.", pillar: "spot", access: "free", status: "now", href: "/code-word" },
  { name: "The first hour after a scam", what: "Official numbers first, then what to lock down, what evidence to keep and where to report, for each UK nation. No account, no sales prompt.", pillar: "spot", access: "free", status: "now", href: "/first-hour" },
  { name: "“Hi Mum” and parcel text guides", what: "What these texts look like, the tells, and what the family does next.", pillar: "spot", access: "free", status: "now", href: "/guides" },
  { name: "Emergency signpost", what: "Who to contact right now, from the police to Childline, on one calm page.", pillar: "spot", access: "free", status: "now", href: "/emergency" },
  { name: "Check a message", what: "Paste a text, add a screenshot read on your own device, or drop a link. See the exact request, the tells, what it can’t tell, and what to do next. Never a yes-or-no verdict.", pillar: "spot", access: "free", status: "planned" },
  { name: "Scam radar", what: "A weekly list of scams going round the UK, from official alerts, with a fictional example of each.", pillar: "spot", access: "free", status: "planned" },
  { name: "Spot the fakes practice", what: "Short rounds of fictional messages, images and call transcripts. You decide, then see each tell explained.", pillar: "spot", access: "free", status: "planned" },
  { name: "Callback routine, kept current", what: "Code word, trusted numbers and callback rules for each person, updated as people and numbers change.", pillar: "spot", access: "member", status: "planned" },
  { name: "Scam radar for your household", what: "Weekly notices matched to your own devices, apps and people, plus corrections to any guide you used.", pillar: "spot", access: "member", status: "planned" },
  { name: "Relative view", what: "A simple, large-type page for an older parent, on screen or printed for the fridge: what to do if something feels wrong, with space to write trusted numbers by hand.", pillar: "spot", access: "member", status: "now", href: "/library/household" },

  // Set up right and live well
  { name: "First-phone plan", what: "Answer a few questions and get a plan on screen at once: what to set up, check and agree, in order.", pillar: "setup", access: "free", status: "now", href: "/start" },
  { name: "First Phone checklist", what: "Every setting to check before you hand a phone over, free to use with no sign-in.", pillar: "setup", access: "free", status: "now", href: "/checklist" },
  { name: "Set-up guides for apps and devices", what: "iPhone, Android, Roblox, Minecraft, TikTok, WhatsApp, YouTube, Discord and more: settings, what it’s like for a child, what to talk about. Sourced and dated.", pillar: "setup", access: "free", status: "now", href: "/topics/apps-games-and-social" },
  { name: "Step-by-step set-up and printable pack", what: "Set-up for iPhone and Android with a check you run yourself, then a dated checklist, family agreement and conversation openers to print.", pillar: "setup", access: "member", status: "now" },
  { name: "Household map", what: "People, devices, accounts and AI tools in one picture, with which account unlocks which and who can help get back in.", pillar: "setup", access: "member", status: "now", href: "/library/household" },
  { name: "Next action", what: "One clear thing to do now, with the time it takes, and this week's plan.", pillar: "setup", access: "member", status: "now", href: "/library/household" },
  { name: "Programmes for life events", what: "Step-by-step plans for a new device, a first AI app, starting secondary school, a relative going online, travel and a new console.", pillar: "setup", access: "member", status: "now", href: "/library/programmes" },
  { name: "Quarterly family check-in", what: "Fifteen minutes together: what changed, a recheck, one practice round, one AI-wise conversation.", pillar: "setup", access: "member", status: "now", href: "/library/household" },
  { name: "Who does what", what: "Tasks shared between the adults, with an owner for each and a record of what was done and decided.", pillar: "setup", access: "member", status: "now", href: "/library/household" },
  { name: "Device checks", what: "A browser test, a home-network check and a Mac companion.", pillar: "setup", access: "member", status: "planned" },
  { name: "Sharing between adults", what: "Two or more adults on one plan, with encrypted sync.", pillar: "setup", access: "member", status: "planned" },

  // Grow up AI-wise and online-wise
  { name: "Family AI and Trust Pact", what: "Five questions answered together: AI for homework, chatbot limits, photos, what to do when something looks real but isn’t. One page for the fridge.", pillar: "grow", access: "free", status: "now", href: "/family-pact" },
  { name: "AI and schoolwork guide", what: "What schools and exam boards allow, and the rules to agree at home.", pillar: "grow", access: "free", status: "now", href: "/guides/ai-and-schoolwork" },
  { name: "Topic guides from age 5 to 18", what: "Screen time and sleep, privacy and your digital footprint, growing up online: what to know and what to talk about at each age.", pillar: "grow", access: "free", status: "now", href: "/topics" },
  { name: "Online harms playbooks", what: "Bullying, grooming, pressure to share images and harmful content, each with what to say and who to call. Published only after a safeguarding review.", pillar: "grow", access: "free", status: "planned" },
  { name: "Pact kept current", what: "Your pact per child, revisited as they grow and as new AI tools arrive.", pillar: "grow", access: "member", status: "planned" },
  { name: "Course: AI, Fakes and What to Trust", what: "A family course in short sessions you do together: spot a fake, question an AI answer, keep the pact current.", pillar: "grow", access: "member", status: "planned", when: "Course planned for February" },
  { name: "Age tracks and co-play sessions", what: "Practice rounds, missions and conversations matched to each child’s age, from 8 to 18, plus a track for adults.", pillar: "grow", access: "member", status: "now", href: "/library/academy" },
];

/** The seven journeys that define KeepWise. */
export const MOMENTS: { title: string; line: string; status: Status; href?: string; when?: string }[] = [
  { title: "The family code word", line: "Answer the scariest AI trick, a cloned voice, with a rule the whole family can hold: hang up and call back.", status: "now", href: "/code-word" },
  { title: "The Family AI and Trust Pact", line: "Turn the AI worry into family rules in five minutes, with your child’s voice in them.", status: "now", href: "/family-pact" },
  { title: "The first hour", line: "The calmest, clearest page for the worst hour of someone’s year. Free, with no account.", status: "now", href: "/first-hour" },
  { title: "Check a message", line: "Share a text or screenshot and see the request, the tells and the family’s own routine, in seconds.", status: "planned" },
  { title: "Your household, whole", line: "Three questions and the map draws itself: every person, device and AI tool, with the one thing to do first.", status: "now", href: "/library/household" },
  { title: "The quarterly check-in", line: "Fifteen minutes that turn a one-off scare into a family habit.", status: "now", href: "/library/household" },
  { title: "AI, Fakes and What to Trust", line: "The course parents wish school taught, in sessions children want to finish.", status: "planned", when: "Course planned for February" },
];

/**
 * Ben's preview build (KEEPWISE_PREVIEW=1, see lib/preview.ts) shows the full product as it will be, with no
 * status labels. Every public build keeps the labels on unbuilt features until they ship (CAP 3.1 and 3.7, CMA
 * guidance): switch a feature to "now" here when it is live.
 */
export function showStatus(preview: string | undefined = process.env.KEEPWISE_PREVIEW): boolean {
  return preview?.trim() !== "1";
}

export const tagFor = (f: { status: Status; when?: string }): string | null =>
  f.status === "now" ? null : f.when ?? "Planned";
