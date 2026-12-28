/**
 * Research hub topics (agreed with the "Redesign the research hub" thread, 19 Dec 2026).
 * Eight themes, each with topics. A topic marked `held` belongs to the serious-harms shelf: its records live in
 * content/research/held/ and stay off public pages until the safeguarding review (G2) clears them.
 */

export const THEMES = [
  { id: "screens", name: "Screens and growing up" },
  { id: "social", name: "Social media" },
  { id: "safety", name: "Online safety and harms" },
  { id: "ai", name: "AI and children" },
  { id: "money", name: "Scams, money and gambling" },
  { id: "wellbeing", name: "Wellbeing, school and health" },
  { id: "parenting", name: "Parenting and family rules" },
  { id: "rules", name: "Rules and the law" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export interface TopicDef {
  id: string;
  theme: ThemeId;
  name: string;
  /** The question a parent would actually ask. */
  question: string;
  held?: true;
}

export const TOPICS = [
  // Screens and growing up
  { id: "screen-time-under-5", theme: "screens", name: "Screen time for under-5s", question: "How much screen time is right for babies and toddlers?" },
  { id: "early-language-and-technoference", theme: "screens", name: "Early language and parents' phones", question: "Do screens and our own phones affect how young children learn to talk?" },
  { id: "screen-time-5-12", theme: "screens", name: "Screen time for 5 to 12s", question: "What does screen time do to primary-age children?" },
  { id: "screen-time-teens", theme: "screens", name: "Screen time for teenagers", question: "How much screen time is too much for a teenager?" },
  { id: "sleep-and-screens", theme: "screens", name: "Sleep and screens", question: "Do phones and screens at night harm children's sleep?" },
  { id: "gaming", theme: "screens", name: "Gaming", question: "Is gaming good or bad for children?" },
  { id: "attention-and-learning", theme: "screens", name: "Attention and learning", question: "Do screens affect attention, ADHD symptoms and school results?" },
  // Social media
  { id: "social-media-mental-health", theme: "social", name: "Social media and mental health", question: "Does social media harm teenagers' mental health?" },
  { id: "body-image", theme: "social", name: "Body image", question: "Does social media affect how children feel about their bodies?" },
  { id: "algorithms-and-feeds", theme: "social", name: "Algorithms and feeds", question: "What do recommendation feeds show children, and why?" },
  { id: "influencers", theme: "social", name: "Influencers and advertising", question: "How do influencers and online ads affect children?" },
  { id: "extremism-and-misogyny", theme: "social", name: "Extremism, hate and misogyny online", question: "Are children being pulled towards extreme or hateful content?" },
  // Online safety and harms
  { id: "cyberbullying", theme: "safety", name: "Cyberbullying", question: "How common is cyberbullying and what helps?" },
  // Held: the 20 Dec research check removed its records (none met the bar); reopen once a verified record exists.
  { id: "online-challenges", theme: "safety", name: "Online challenges", question: "Are online challenges a real risk?", held: true },
  { id: "livestreaming", theme: "safety", name: "Livestreaming", question: "What are the risks of children livestreaming?" },
  { id: "doxxing", theme: "safety", name: "Doxxing and personal details", question: "What can strangers learn from what children post?" },
  { id: "privacy-and-data", theme: "safety", name: "Privacy and children's data", question: "What happens to children's data online?" },
  { id: "passwords-and-accounts", theme: "safety", name: "Passwords and accounts", question: "How should a family secure its accounts?" },
  { id: "harmful-content", theme: "safety", name: "Seeing harmful content", question: "How often do children see harmful content, and what does it do?" },
  { id: "contact-from-strangers", theme: "safety", name: "Contact from strangers", question: "How often are children contacted by strangers online?", held: true },
  { id: "grooming", theme: "safety", name: "Grooming", question: "What does the research say about online grooming?", held: true },
  { id: "sharing-images", theme: "safety", name: "Sharing images", question: "How common is image sharing among teenagers, and what helps?", held: true },
  { id: "sextortion", theme: "safety", name: "Sextortion", question: "What is sextortion and how often does it happen?", held: true },
  { id: "pornography", theme: "safety", name: "Pornography", question: "When do children first see pornography, and what does it do?", held: true },
  { id: "self-harm-and-eating-disorder-content", theme: "safety", name: "Self-harm and eating-disorder content", question: "What happens when children see self-harm or eating-disorder content?", held: true },
  // AI and children
  { id: "ai-chatbots", theme: "ai", name: "AI chatbots", question: "How are children using AI chatbots?" },
  { id: "ai-companions", theme: "ai", name: "AI companions", question: "What happens when children treat an AI as a friend?" },
  { id: "ai-in-schoolwork", theme: "ai", name: "AI in schoolwork", question: "Does AI help or harm children's learning?" },
  { id: "deepfakes-and-misinformation", theme: "ai", name: "Deepfakes and misinformation", question: "Can children tell what is real online?" },
  { id: "ai-literacy", theme: "ai", name: "AI literacy", question: "What do children need to understand about AI?" },
  { id: "ai-and-future-skills", theme: "ai", name: "AI and future skills", question: "Which skills will still matter when AI can do so much?" },
  // Scams, money and gambling
  { id: "scams", theme: "money", name: "Scams and fraud", question: "How big is fraud, and what helps people avoid it?" },
  { id: "older-relatives", theme: "money", name: "Older relatives and scams", question: "What helps older relatives avoid scams?" },
  { id: "gambling-and-loot-boxes", theme: "money", name: "Gambling and loot boxes", question: "Are loot boxes and gambling-style games a risk?" },
  { id: "in-app-spending", theme: "money", name: "In-app spending", question: "How do games and apps get children to spend?" },
  // Wellbeing, school and health
  { id: "phones-in-schools", theme: "wellbeing", name: "Phones in schools", question: "Do school phone bans work?" },
  { id: "physical-health", theme: "wellbeing", name: "Physical health and eyesight", question: "What do screens do to activity, weight and eyesight?" },
  { id: "healthy-habits", theme: "wellbeing", name: "Problematic use and healthy habits", question: "When does heavy use become a problem?" },
  { id: "friendship-and-belonging", theme: "wellbeing", name: "Friendship and belonging", question: "Do screens help or harm children's friendships?" },
  // Parenting and family rules
  { id: "parental-controls", theme: "parenting", name: "Parental controls", question: "Do parental controls work?" },
  { id: "family-media-plans", theme: "parenting", name: "Family rules and first phones", question: "Do family rules and later first phones help?" },
  { id: "talking-with-children", theme: "parenting", name: "Talking with children", question: "Does talking about life online make a difference?" },
  { id: "parents-own-use", theme: "parenting", name: "Parents' own phone use", question: "Does our own phone use affect our children?" },
  // Rules and the law
  { id: "law-and-regulation", theme: "rules", name: "Law and regulation", question: "What do the rules say about children online?" },
  { id: "age-checks", theme: "rules", name: "Age limits and age checks", question: "Do age limits and age checks work?" },
] as const satisfies readonly TopicDef[];

export type TopicId = (typeof TOPICS)[number]["id"];

export const HELD_TOPICS: ReadonlySet<string> = new Set(TOPICS.filter((t) => "held" in t && t.held).map((t) => t.id));

/** "adults" marks studies of adults who were not studied as parents (students, players, users), so they never match a child age. */
export const AGE_BANDS = ["0-4", "5-7", "8-10", "11-13", "14-17", "parents", "adults", "all"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/** How a study was done. Shown as its own badge, never as a strength rating. */
export const DESIGNS = {
  "umbrella-review": "Review of reviews",
  "meta-analysis": "Meta-analysis",
  "systematic-review": "Systematic review",
  rct: "Randomised trial",
  "natural-experiment": "Natural experiment",
  longitudinal: "Followed over time",
  "cross-sectional": "Snapshot study",
  qualitative: "Interviews and focus groups",
  experiment: "Lab experiment",
  survey: "Survey",
  "official-statistics": "Official statistics",
  report: "Report",
  guidance: "Official guidance",
  law: "Law or regulation",
} as const;

export type StudyDesign = keyof typeof DESIGNS;
