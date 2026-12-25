import { readFileSync } from "node:fs";
import path from "node:path";
import type { CapabilityManifest } from "../../contracts/capability";
import { parseFrontmatter } from "../../lib/frontmatter";
import { getGuides } from "../../lib/guides";
import { isLaunchPath } from "../../lib/launch";
import { getPlatformCatalogue } from "../../lib/catalogue";
import { getAddedGuides, getCourses, getTools } from "../../lib/member/content";
import type { Course, Tool } from "../../lib/member/types";
import type { SearchEntry, SearchKind } from "./search";
import { ALL_MENU_ITEMS, type MenuItem } from "../../lib/member/menu";
import { approved as copyApproved } from "../../lib/household/copy";
import { servedPath } from "../../lib/release";

type LegacyGuide = { id: string; title: string; terms: string[] };
type Sources = {
  manifest: readonly CapabilityManifest[];
  guides: readonly LegacyGuide[];
  courses: readonly Course[];
  tools: readonly Tool[];
  /** Free public guides at /guides/[slug]. */
  freeGuides?: readonly { slug: string; title: string; summary: string }[];
  /** Open pages with no record of their own. */
  pages?: readonly SearchEntry[];
};

/**
 * Everyday words a parent types, for pages whose own title and summary say it another way. Never shown.
 * From the placement plan (dashboard/placement/place.js, each open feature's search words).
 */
const EVERYDAY: Record<string, string> = {
  "/guides/hacked-account-or-lost-phone": "hacked hack locked password stolen lost police two factor 2fa authentication",
  "/guides/cyberbullying": "bully bullying bullied bullies abuse picked on left out nasty messages",
  // No catch-all picture words: "photo cleaner" is not image abuse (After Astra). search.ts IMAGE_ABUSE gates both guides.
  "/guides/deepfake-of-your-child": "deepfake deepfakes blackmail sextortion nude nudes naked threat police fake ai",
  "/guides/nudify-apps": "blackmail sextortion nude nudes naked threat nudify undress",
  // Device guides with no member platform guide of their own, by their names (After Astra, flow review).
  "/guides/smartwatches": "smartwatch smartwatches watch watches apple watch kids watch",
  "/guides/smart-speakers": "alexa echo echo dot google home nest smart speaker speakers",
  "/guides/mac-screen-time": "mac macbook macbooks imac macos",
  // No "text" or "message": those alone are not a scam text (eighth review). search.ts SCAM_TEXT gates both guides.
  "/guides/hi-mum-texts": "hi mum hi mom new number",
  "/guides/parcel-texts": "parcel parcels delivery fee missed parcel",
  // The phones and tablets Apple Screen Time is set on: "iphone" leads with it, never the Mac guide (eighth review).
  "/library/platforms/apple-screen-time": "iphone iphones ipad ipads ios",
  // PlayStation names a parent types (eighth review).
  "/library/platforms/playstation": "ps4 ps5 psn playstation",
  "/library/platforms/nintendo-switch": "switch switch lite switch oled play limits",
  "/library/platforms/broadband-router": "porn adult content filter block website wifi",
  "/guides/ai-chatbots": "chatgpt gemini copilot character ai chatbot which ai",
  // Our rules on paper, until the carer brief opens (then TWO_HOMES below)
  "/library/tools/caregiver-sheet": "babysitter childminder nanny grandparent sitter carer carer sheet sleepover rules print rules on paper",
  "/library/tools/new-app-decision": "new app",
  "/library/platforms/amazon-kids": "kindle fire amazon",
  // The four existing pages that stay as they are
  "/library/practice": "practise practice conversation what do i say argument talk refuse scary scared afraid fear fears dark nightmares upset",
  "/library/tools/gaming-spending": "robux v-bucks vbucks roblox fortnite in-app spent spend purchase purchases buying buy bought money pocket money cost loot box",
  "/library/tools/ai-homework-agreement": "homework ai cheating chatgpt school teacher",
  "/library/tools/independence-review": "older independence trust more freedom",
  // Family code word
  "/code-word": "codeword voice clone fake call impersonate family password phrase code word",
  // Where a family starts with a first phone (the household plan builder closed; these are where it led).
  "/plan": "first phone smartphone where do i start start plan four questions",
  "/library/first-phone": "first phone smartphone where do i start start set up setup steps best phone which phone what phone",
  // Your account, the real account page: membership, renewal and the emails choices it links to.
  "/account": "account my account membership cancel cancel membership subscription renew renewal billing receipt refund refunds",
  // The household page itself: who is in the family (After Astra: "add another child").
  "/library/household": "household add child add a child another child family members",
  "/library/emails": "email emails unsubscribe reminder reminders",
  // The member menu's open launch features (lib/member/menu.ts), by the words parents use for them.
  // Phone times, with the screen routine's words now that it is out of search (place.js, times).
  "/library/household#routines": "phone times phone time bedtime phones away school night weekend holiday night tonight sleep screen time limit evening downtime won't wont addicted hours turn off wifi get off",
  "/library/household#carer-brief": "carer carers carer sheet carer brief babysitter babysitting childminder nanny grandparent sitter rules on paper print",
  "/library/household#keep-a-copy": "print printable keep a copy copy backup back up save download new phone move phone restore bring your plan",
  "/library/household#check-in": "check-in check in checkin review family meeting",
  "/library/whats-changing": "family updates updates update news what's changed what's changing changes what's new whats new",
  "/library/courses": "next lesson lesson lessons course courses learn",
  "/library/programmes": "programme programmes step by step",
  "/library/platforms": "app guides app guide apps device guides devices consoles console guides",
  // Capabilities other bundles bring (ai-monitoring-clean-up/guides.bundle). Listed only once each manifest is released
  // and its page is open, so these words find nothing before then.
  "/library/x/ai-apps-compared": "which ai ai apps compare ai chatgpt gemini copilot claude meta ai chatbot chatbots",
  "/library/x/monitoring-apps": "monitoring monitor monitoring app spy app spyware parental control app parental controls bark qustodio",
  "/library/x/clean-up-whats-public": "google myself google my name search my name delete old accounts old accounts close account digital footprint public profile",
};

/**
 * The carer and two-home sheet's own words once Our rules on paper (the carer brief, group w3-carer) is open: the brief
 * alone then answers "carer" and "babysitter", and the old sheet stays findable for a second home only (place.js KEPT
 * k-homes: it is kept on 3 January, off the dashboard, for separated parents).
 */
const TWO_HOMES = "separated two homes co-parent other parent ex dad's mum's house";
const CARER_BRIEF = "/library/household#carer-brief";

/**
 * The free guides search lists (dashboard/placement/PLAN.md: search lists only the open launch features, the kept pages
 * and the help pages). Exactly the guides the help-word groups open (search.ts GROUPS) and the plan's test phrases need
 * (placement/test-place.js: "which ai" has no open page of its own while ai-apps-compared is dark). Every other free
 * guide stays a public page, found from /guides, not from the member search.
 */
export const SEARCH_GUIDES: ReadonlySet<string> = new Set(["cyberbullying", "hacked-account-or-lost-phone", "nudify-apps",
  "deepfake-of-your-child", "ai-chatbots",
  // After Astra (flow review): App, device and console guides is a launch feature, and /library/platforms has no guide
  // for these devices, so search lists their free device guides; and the two scam-text guides parents name.
  "smartwatches", "smart-speakers", "mac-screen-time", "hi-mum-texts", "parcel-texts"]);

/**
 * The /library/tools pages that stay open (dashboard/placement/PLAN.md, "Older pages that already work"; place.js KEPT).
 * Every other tool is left out: the three that only hold links redirect, the setup navigator belongs to This device,
 * which opens later, and the screen routine stays out of search because Phone times does its job.
 */
export const OPEN_TOOLS: ReadonlySet<string> = new Set(["gaming-spending", "ai-homework-agreement", "independence-review", "new-app-decision",
  "first-device-decision", "caregiver-sheet"]);

/** Open pages with no record of their own to index. Titles are names these pages and the dashboard already use. */
export const PAGES: readonly SearchEntry[] = [
  { id: "page:practice", kind: "tool", title: "Practise a conversation", href: "/library/practice", terms: [] },
  { id: "page:code-word", kind: "tool", title: "Family code word", href: "/code-word", terms: [] },
  { id: "page:plan", kind: "tool", title: "Your first-phone plan", href: "/plan", terms: [] },
  { id: "page:first-phone", kind: "guide", title: "First-phone set-up steps", href: "/library/first-phone", terms: [] },
  { id: "page:account", kind: "tool", title: "Your account", href: "/account", terms: [] },
  // The household page's own title (app/library/household/page.tsx).
  { id: "page:household", kind: "tool", title: "Your household", href: "/library/household", terms: [] },
  { id: "page:emails", kind: "tool", title: "Your emails", href: "/library/emails", terms: [] },
  // Off the menu, one link under the courses, and search finds them (PLAN.md).
  { id: "page:programmes", kind: "guide", title: "Step-by-step programmes", href: "/library/programmes", terms: [] },
];

/**
 * The member menu's launch features that have no record of their own, under the menu's own names (no new words).
 * Each is listed only while its page is open and, for a grouped item, while its approval group is open. Items found
 * another way stay out: the code word and practice (PAGES), Find official help (always first for help words) and
 * capabilities (listed from their own released manifests).
 */
const MENU_PAGES: Readonly<Record<string, SearchKind>> = {
  times: "tool", rules: "tool", copy: "tool", checkin: "tool", changed: "guide", courses: "guide", guides: "guide",
};
export function menuPages(approved: (group: NonNullable<MenuItem["group"]>) => boolean = copyApproved): SearchEntry[] {
  return ALL_MENU_ITEMS.filter((item) => MENU_PAGES[item.id] && !item.feature && (!item.group || approved(item.group)))
    .map((item) => ({ id: `menu:${item.id}`, kind: MENU_PAGES[item.id], title: item.label, href: item.href, terms: [] }));
}

const SLUG = /^[a-z\d]+(?:-[a-z\d]+)*$/;

/** Absence of metadata is compatible only with the older guarded library and its launch allowlist. */
function legacyVisible(record: object): boolean {
  const legacy = record as Record<string, unknown>;
  return legacy.visibility === undefined
    && (legacy.status === undefined || legacy.status === "published")
    && (legacy.reviewStatus === undefined || legacy.reviewStatus === "published")
    && (legacy.release === undefined || legacy.release === "enabled");
}

export function buildSearchIndex({ manifest, guides, courses, tools, freeGuides = [], pages = [] }: Sources, launchPath = isLaunchPath,
  openTools: ReadonlySet<string> = OPEN_TOOLS, searchGuides: ReadonlySet<string> = SEARCH_GUIDES): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const guide of guides) {
    if (!SLUG.test(guide.id) || !legacyVisible(guide)) continue;
    const href = `/library/platforms/${guide.id}`;
    if (launchPath(href)) entries.push({ id: `guide:${guide.id}`, kind: "guide", title: guide.title, href, terms: guide.terms });
  }

  for (const guide of freeGuides) {
    if (!SLUG.test(guide.slug) || !legacyVisible(guide) || !searchGuides.has(guide.slug)) continue;
    const href = `/guides/${guide.slug}`;
    if (launchPath(href)) entries.push({ id: `free-guide:${guide.slug}`, kind: "guide", title: guide.title, href, terms: [guide.summary] });
  }

  for (const course of courses) {
    if (!SLUG.test(course.id) || !legacyVisible(course)) continue;
    const href = `/library/courses/${course.id}`;
    if (!launchPath(href)) continue;
    // One result per course, at course level: its lessons' titles are matched, never listed one by one.
    const lessons = course.lessons.filter(legacyVisible).map(({ title }) => title);
    entries.push({ id: `course:${course.id}`, kind: "lesson", title: course.title, href, terms: [course.summary, ...lessons] });
  }

  for (const tool of tools) {
    // A tool with no fields of its own only sends people on (app/library/tools/[slug]/page.tsx): its address redirects,
    // and the page it leads to is listed under its own name.
    if (!SLUG.test(tool.id) || !legacyVisible(tool) || !tool.fields || !openTools.has(tool.id)) continue;
    const href = `/library/tools/${tool.id}`;
    if (launchPath(href)) entries.push({ id: `tool:${tool.id}`, kind: "tool", title: tool.title, href, terms: [tool.summary] });
  }

  for (const item of manifest) {
    if (item.id === "KW133" || !SLUG.test(item.slug) || item.reviewStatus !== "published" || item.release !== "enabled") continue;
    const href = `/library/x/${item.slug}`;
    if (launchPath(href)) entries.push({ id: item.id, kind: item.mode === "guide" ? "guide" : "tool",
      title: item.title, href, terms: item.searchTerms ?? [] });
  }
  for (const page of pages) if (launchPath(page.href.split("#", 1)[0])) entries.push(page);
  const brief = entries.some(({ href }) => href === CARER_BRIEF);
  return entries.map((entry) => {
    // With the carer brief open, the old sheet answers only its second-home words: carer words find the brief alone.
    if (brief && entry.href === "/library/tools/caregiver-sheet") return { ...entry, keywords: TWO_HOMES };
    const keywords = EVERYDAY[entry.href];
    return keywords ? { ...entry, keywords } : entry;
  });
}

function visibleGuides(): LegacyGuide[] {
  const prepared = new Map(getAddedGuides().map((guide) => [guide.id, guide]));
  return getPlatformCatalogue().flatMap((guide) => {
    if (!SLUG.test(guide.slug)) return [];
    if (guide.coverage === "prepared-guide") {
      const record = prepared.get(guide.slug);
      if (!record || !legacyVisible(record)) return [];
    } else {
      try {
        const file = path.join(process.cwd(), "content", "platforms", `${guide.slug}.mdx`);
        const { data } = parseFrontmatter(readFileSync(file, "utf8"));
        if (data.slug !== guide.slug || data.type !== "platform" || !legacyVisible(data)) return [];
      } catch {
        return [];
      }
    }
    return [{ id: guide.slug, title: guide.title, terms: [...guide.topicTags, guide.summary] }];
  });
}

/**
 * Server-side projection. The client receives small index rows, never the authoring corpus. Only open pages: on the
 * launch list, served by this release (lib/release.ts servedPath) and, for a grouped part of a page, its group open.
 */
export function loadSearchIndex(manifest: readonly CapabilityManifest[]): SearchEntry[] {
  return buildSearchIndex({ manifest, guides: visibleGuides(), courses: getCourses(), tools: getTools(), freeGuides: getGuides(), pages: [...PAGES, ...menuPages()] },
    (path) => isLaunchPath(path) && !!servedPath(path));
}
