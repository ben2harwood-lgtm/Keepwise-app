import { isLaunchPath } from "../launch";
import type { Course, PreparedCourse } from "./types";

type Page = Course["sources"][number];

/**
 * What a parent may see under a course. The prepared courses also list the drafts we wrote them from, and those
 * file names stay on the server. A web page shows only if it is listed here, with its publisher and the date the
 * page itself gives. Leave the date out where the page has none. Titles are the page's own heading, word for word;
 * a colon joins a title to its subtitle. Internet Matters on social media uses its browser title. Checked 23 December 2026,
 * and corrected after the outside check of 26 December.
 */
const officialPages: Record<string, Page> = Object.fromEntries([
  { title: "Use Screen Time to manage your child’s iPhone or iPad", publisher: "Apple Support", date: "2026-10-28",
    url: "https://support.apple.com/en-gb/108806" },
  { title: "Manage your child’s app permissions", publisher: "Google For Families Help",
    url: "https://support.google.com/families/answer/10436839?hl=en" },
  { title: "Taking photos in schools", publisher: "Information Commissioner’s Office",
    url: "https://ico.org.uk/for-the-public/schools/photos/" },
  { title: "Generative artificial intelligence (AI) in education", publisher: "Department for Education, for England", date: "2025-08-12",
    url: "https://www.gov.uk/government/publications/generative-artificial-intelligence-in-education/generative-artificial-intelligence-ai-in-education" },
].map((page) => [page.url, page]));

const nspcc = (title: string, path: string): Page =>
  ({ title, publisher: "NSPCC", url: `https://www.nspcc.org.uk/keeping-children-safe/online-safety/${path}/` });

/**
 * Courses prepared without a web source. Each page here was read against the lessons and supports what they tell a
 * parent. Anything unsupported is listed in docs/member-course-sources.md, not covered by a nearby link.
 */
const addedPages: Record<string, Page[]> = {
  "starting-secondary-school": [
    { title: "Mobile phones in schools", publisher: "Department for Education, for England", date: "2026-06-29",
      url: "https://www.gov.uk/government/publications/mobile-phones-in-schools/mobile-phones-in-schools" },
    { title: "Mobile phones: guidance for Scotland's schools - updated 2026", publisher: "Scottish Government", date: "2026-06-30",
      url: "https://www.gov.scot/publications/guidance-mobile-phones-scotlands-schools-update-2026/" },
    { title: "Developing a mobile phone policy: draft guidance for schools", publisher: "Welsh Government, not final yet", date: "2026-12-02",
      url: "https://www.gov.wales/developing-mobile-phone-policy-draft-guidance-schools" },
    { title: "Circular 2026/16 - Guidance on the use of mobile phones in schools and EOTAS centres in Northern Ireland", publisher: "Department of Education", date: "2026-08-27",
      url: "https://www.education-ni.gov.uk/publications/circular-202616-guidance-use-mobile-phones-schools-and-eotas-centres-northern-ireland" },
    { title: "Moving to secondary school: Tips for navigating online risk and harm", publisher: "Internet Matters",
      url: "https://www.internetmatters.org/wp-content/uploads/2026/08/Back-to-school-parent-guide-year-6-transition-simplified.pdf" },
  ],
  "understanding-gaming": [
    nspcc("Online games", "online-games"),
    { title: "Gaming together as a family", publisher: "eSafety Commissioner, Australia", date: "2025-12-08",
      url: "https://esafety.gov.au/parents/issues-and-advice/gaming/together-as-a-family" },
    { title: "Pressure to spend: a parent guide", publisher: "Parent Zone", date: "2026-07-21",
      url: "https://parentzone.org.uk/gamingorgambling" },
  ],
  "group-chats-and-messaging": [
    { title: "Group Chats", publisher: "Childnet, 2024",
      url: "https://www.childnet.com/wp-content/uploads/2024/10/Childnet-Cheat-Sheet-Group-Chats.pdf" },
    nspcc("Chat apps", "social-media/chat-apps"),
  ],
  "screen-routines": [
    { title: "Balancing Screen Time", publisher: "Welsh Government",
      url: "https://www.gov.wales/parenting-give-it-time/balancing-screen-time" },
    { title: "Family tech agreements", publisher: "eSafety Commissioner, Australia",
      url: "https://esafety.gov.au/parents/resources/family-tech-agreement" },
    { title: "Association Between Portable Screen-Based Media Device Access or Use and Sleep Outcomes: A Systematic Review and Meta-analysis", publisher: "JAMA Pediatrics, 2016",
      url: "https://pubmed.ncbi.nlm.nih.gov/27802500/" },
  ],
  "social-media-and-online-pressure": [
    nspcc("Helping children stay safe on social media", "social-media"),
    { title: "Social media safety for children: what parents can do now", publisher: "Internet Matters",
      url: "https://www.internetmatters.org/resources/helping-your-child-use-social-media-safely/" },
  ],
  "ai-and-homework": [
    { title: "AI Use in Assessments: Your role in protecting the integrity of qualifications", publisher: "Joint Council for Qualifications", date: "2026-11-20",
      url: "https://www.jcq.org.uk/knowledge-hub/ai-use-in-assessments-your-role-in-protecting-the-integrity-of-qualifications/" },
  ],
  "ai-companions": [
    { title: "Artificial Intimacy: Understanding the emergence of AI companions in the digital age", publisher: "Ofcom discussion paper", date: "2026-11-24",
      url: "https://www.ofcom.org.uk/siteassets/resources/documents/research-and-data/data/open-data/online-safety/artificial-intimacy-discussion-paper.pdf" },
    { title: "AI companion apps", publisher: "CEOP Education, written for ages 11 to 18",
      url: "https://www.ceopeducation.co.uk/11_18/lets-talk-about/relationships/ai-companion-apps/" },
    nspcc("Talking to children about AI", "talking-to-children-about-ai"),
  ],
  "scams-deepfakes-and-persuasive-content": [
    { title: "Recognise the tactics", publisher: "Stop! Think Fraud, UK Government",
      url: "https://stopthinkfraud.campaign.gov.uk/how-to-spot-fraud/recognise-the-tactics" },
    { title: "How to spot phone fraud", publisher: "Stop! Think Fraud, UK Government",
      url: "https://stopthinkfraud.campaign.gov.uk/how-to-spot-fraud/how-to-spot-phone-fraud" },
    { title: "Misinformation", publisher: "Hwb, Welsh Government", date: "2025-11-26",
      url: "https://hwb.gov.wales/keeping-safe-online/parents-and-carers/topics/misinformation/" },
    nspcc("Fake news, hoaxes and misinformation", "inappropriate-explicit-content/fake-news"),
  ],
  "conversations-without-the-lecture": [
    { title: "How to talk about being safe online", publisher: "Kids Online Safety, UK Government",
      url: "https://kidsonlinesafety.campaign.gov.uk/how-to-talk-to-your-child-about-being-safe-online" },
    nspcc("Talking to your child about online safety", "talking-child-online-safety"),
  ],
  "more-independence-less-guesswork": [
    nspcc("Supporting children at different ages with their use of technology", "access-to-technology-for-different-ages"),
    { title: "How Google Accounts work when children turn 13 (or the applicable age in your country)", publisher: "Google For Families Help",
      url: "https://support.google.com/families/answer/7106787" },
    { title: "Teen privacy and safety settings", publisher: "TikTok Support",
      url: "https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/privacy-and-safety-settings-for-users-under-age-18" },
  ],
  "getting-more-from-technology": [
    { title: "Creating and sharing online safely", publisher: "Internet Matters",
      url: "https://www.internetmatters.org/advice/by-activity/creating-and-sharing-online-tips/" },
    { title: "Families and screen time: Current advice and emerging research", publisher: "London School of Economics, July 2016",
      url: "https://eprints.lse.ac.uk/66927/1/Policy%20Brief%2017-%20Families%20%20Screen%20Time.pdf" },
  ],
};

/** Our own guides open as pages, so they become links. Every other file is dropped. */
const ownGuide = /^content\/(platforms|playbooks)\/([a-z\d-]+)\.mdx$/;

export function publicCourse({ sources, ...course }: PreparedCourse): Course {
  return {
    ...course,
    sources: [...sources.flatMap(({ url }) => (url && officialPages[url]) || []), ...(addedPages[course.id] ?? [])],
    guides: sources.flatMap(({ title, file }) => {
      const match = ownGuide.exec(file ?? "");
      const href = match && `/library/${match[1]}/${match[2]}`;
      return href && isLaunchPath(href) ? [{ title, href }] : [];
    }),
  };
}
