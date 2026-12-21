import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { claims } from "../../content/claims/register.json";
import sourcesData from "../../content/research/sources.json";
import changesData from "../../content/research/changes.json";
import { LABELS } from "../trust/evidence";
import { getRechecks, type Recheck } from "../trust/rechecks";
import { AGE_BANDS, DESIGNS, HELD_TOPICS, TOPICS, type AgeBand, type StudyDesign, type TopicId } from "./topics";

/**
 * Research library (/research): plain-English digests of selected studies, official advice, statistics and law.
 * Design: docs/research/DESIGN.md (rev 2, after Astra's review of 11 Dec 2026).
 *
 * Three ideas keep it honest:
 *  1. What a source IS (its kind) is separate from how sure anyone can be about a finding (certainty).
 *  2. The unit of checking is one claim: every figure or finding shown is a claim in content/research/sources.json,
 *     with who was counted, where, when, the denominator, the page, and who checked it against the original.
 *  3. Review dates come from each shelf's window AND from known events (releases, votes, start dates).
 */

/** What a source is. Shown to readers as a plain description, never as a strength rating. */
export type SourceKind =
  | "research-review" | "study" | "official-advice" | "policy" | "statistics" | "industry-figures" | "survey" | "charity-report" | "law"
  // Kept apart from setup instructions so a card never presents them as how-to help (Astra round 6, S6).
  | "announcement" | "terms" | "regulator-review";

export const KIND_NAMES: Record<SourceKind, string> = {
  "research-review": "Research review",
  study: "Single study",
  "official-advice": "Official advice",
  policy: "Government policy",
  statistics: "Official statistics",
  "industry-figures": "Industry figures",
  survey: "Survey",
  "charity-report": "Charity report",
  law: "Law or regulation",
  announcement: "Company announcement",
  terms: "Company terms",
  "regulator-review": "Regulator review",
};

/** How sure we can be about a research finding. Strong and Mixed reuse the trust centre's label names. */
export type Certainty = "strong" | "mixed" | "limited";

export const CERTAINTY: Record<Certainty, { name: string; meaning: string }> = {
  strong: { name: LABELS.strong.name, meaning: "We're confident in this particular finding." },
  mixed: { name: LABELS.mixed.name, meaning: "Relevant studies found different results." },
  limited: { name: "Limited evidence", meaning: "The research available can't answer this question reliably yet." },
};

export type LegalStatus = "proposed" | "laid" | "approved" | "in-force";

export const LEGAL_STATUS: Record<LegalStatus, string> = {
  proposed: "Proposed by the government",
  laid: "Laid before Parliament, not yet approved",
  approved: "Approved, not yet in force",
  "in-force": "In force",
};

/**
 * "superseded" keeps an older check in the history when it read an earlier version or a summary of the source
 * (for example a blog post about the paper). It never counts as a check of the record as it stands (Astra round 6, S6).
 */
export type CheckResult = "matches" | "corrected" | "not-opened" | "superseded";

export interface ClaimCheck {
  /** "claude" drafts; "astra" is the second AI model. Neither is a person. */
  by: "claude" | "astra";
  on: string;
  result: CheckResult;
  note?: string;
}

export interface Claim {
  id: string;
  statement: string;
  question: string;
  population: string;
  geography: string;
  period: string;
  denominator?: string;
  unit?: string;
  locator: string;
  sourceVersion: string;
  discrepancy?: string;
  checks: ClaimCheck[];
  /** Set only when Ben has checked this claim against the original himself. */
  ben: { on: string; passage: string } | null;
  /** Research hub: a figure the page may chart. `value` must appear in the statement. */
  figure?: {
    value: number; unit: "%" | "x" | "hours" | "minutes" | "people" | "studies" | "per-cent-points"; of?: string;
    /** The whole sentence shown beside the big number. It must contain the number as `figureLabel` writes it. */
    caption?: string;
  };
  /** Research hub: how sure anyone can be about this finding, with the reason. Never derived from the design alone. */
  certainty?: Certainty;
  certaintyWhy?: string;
}

/** How we confirmed a hub record exists and what we read of it. */
export interface Verified {
  exists: "crossref" | "pubmed" | "openalex" | "publisher-page";
  on: string;
  read: "abstract" | "full-text" | "summary-page";
}

export interface Source {
  id: string;
  title: string;
  /** A descriptive subtitle printed after the page heading, kept apart from the title itself (Astra round 6, S6). */
  subtitle?: string;
  publisher: string;
  /** YYYY, YYYY-MM or YYYY-MM-DD. "undated" for a hub record whose page gives no publication date: the card then shows the check date. */
  published: string;
  updated?: string;
  url: string;
  kind: SourceKind;
  where: string;
  method: string;
  lastSearch?: string;
  nextRelease?: string;
  /** How we weighed a review or study: shared studies, risk of bias, precision and follow-up. */
  appraisal?: { overlap: string; bias: string; precision: string; followUp: string };
  claims: Claim[];
  // Research hub fields (content/research/library/*.json). Optional only for the older digest sources.
  topics?: TopicId[];
  ages?: AgeBand[];
  year?: number;
  design?: StudyDesign;
  sample?: { n: number; unit: string };
  country?: string;
  /** One plain sentence, no figures: what this source found or says. */
  headline?: string;
  /** Claim id for the card's big number. */
  keyClaim?: string;
  /** "Orben A, Przybylski AK" style; organisations by name. */
  authors?: string;
  /** Journal, or the publisher for a report. */
  venue?: string;
  doi?: string;
  pmid?: string;
  /** Plain sentences: what this source can't tell us. */
  caveats?: string[];
  verified?: Verified;
  /** Task links shown on the card itself, such as a reporting form. Each label is approved like any other line. */
  links?: { label: string; url: string }[];
}

export const SHELVES = [
  { id: "scams-and-fraud", name: "Scams and fraud", windowDays: 90 },
  { id: "children-and-screens", name: "Children, screens and social media", windowDays: 180 },
  { id: "ai-in-family-life", name: "AI in family life", windowDays: 60 },
  { id: "serious-harms", name: "Serious harms to children", windowDays: 90, held: true },
  { id: "accounts-and-devices", name: "Accounts, devices and home security", windowDays: 180 },
  { id: "older-relatives", name: "Older relatives online", windowDays: 180 },
  { id: "parenting-approaches", name: "Parenting approaches", windowDays: 180 },
  { id: "rules-and-law", name: "Rules and the law", windowDays: 90, fastUntil: { date: "2027-05-26", windowDays: 30 } },
] as const;

export type ShelfId = (typeof SHELVES)[number]["id"];

/** Topics cleared for public pages before the safeguarding review (G2): the same four as /topics/online-harms. */
export const G2_CLEARED = ["Cyberbullying", "Online challenges", "Livestreaming", "Doxxing"] as const;

/**
 * What each cleared topic may cover on a public page, and what stays held. A digest that touches one of these stays
 * inside its limits, and so does every page a digest links to (checked in tests/research).
 */
export const G2_CLEARANCE_LIMITS: Record<(typeof G2_CLEARED)[number], string> = {
  Cyberbullying: "How common it is, how to respond, keeping evidence and getting help. Not sexual bullying or image-based abuse.",
  "Online challenges": "Recognising risky challenges and talking about them. No descriptions of methods or of self-harm.",
  Livestreaming: "Settings, who can watch and comment, and the proposed under-16 limits. No exploitation scenarios.",
  Doxxing: "What personal details reveal and how to limit them. No stalking or harassment playbooks.",
};

/**
 * Words that open a held (G2) topic. No digest, link or change note may use them until the safeguarding review
 * clears the topic; the tests enforce it.
 */
export const G2_HELD_TERMS = [
  /sextort/i, /nudif/i, /\bnudes?\b/i, /self[\s-]?harm/i, /suicid/i, /eating disorder/i, /groom/i, /sexual/i,
  /abuse imagery/i, /\bCSAM\b/i, /exploitation/i, /deepfake of/i,
  // The hold covers the subject, not only the words above: reporting routes for images of children open it too.
  /indecent image/i, /intimate image/i, /image[\s-]based abuse/i, /report remove/i, /internet watch foundation/i, /\bIWF\b/,
];

export interface Part { text?: string; claims?: string[]; links?: { href: string; label: string }[] }

export interface Answer {
  heading: string;
  /** A research conclusion carries a certainty; a fact about advice, statistics or law carries a kind instead. */
  certainty?: Certainty;
  kind?: SourceKind;
  why: string;
  text: string;
  claims: string[];
}

export interface LegalItem {
  measure: string;
  status: LegalStatus;
  territory: string;
  affects: string;
  date: string;
  dateMeaning: string;
  sourceId: string;
}

export interface Digest {
  slug: string;
  order: number;
  shelf: ShelfId;
  question: string;
  appliesTo: string;
  answers: Answer[];
  uncertainty: string;
  implication: string;
  evidence: Part[];
  differ?: Part;
  official?: Part;
  wedDo: { text: string; why: string };
  changeMind?: string;
  links: { href: string; label: string }[];
  legal?: LegalItem[];
  /** True when the digest backs advice in a published guide or evidence card: it then uses the 90-day window at most. */
  underpinsGuides: boolean;
  checkedOn: string;
  events: { date: string; what: string; sourceId?: string }[];
  watchEvents?: string[];
  /** Extra sources shown under Sources that no claim cites (for example a page we check by hand). */
  alsoSources?: string[];
  /** Set (YYYY-MM-DD) when a person has actually started rechecking. */
  recheckStarted: string | null;
  /** "Ben checked the sources" is never stored here: it is worked out from his check on every claim (benCheckedAll). */
  approval: { status: "draft" } | { status: "approved"; on: string };
}

const DIGESTS = path.join(process.cwd(), "content", "research", "digests");
const LIBRARY = path.join(process.cwd(), "content", "research", "library");
const HELD = path.join(process.cwd(), "content", "research", "held");

function readShelfFiles(dir: string): Source[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => (JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { sources: Source[] }).sources);
}

/** The study's main finding: its key claim, else its first claim with a certainty, else its first claim. */
export function mainClaim(s: Source): Claim | undefined {
  return s.claims.find((c) => c.id === s.keyClaim) ?? s.claims.find((c) => c.certainty) ?? s.claims[0];
}

// An entry can cover a headline and several lines. Figures may have separate entries. An entry that lists
// records approves its lines for those records only, so a caveat shared word for word by several records is
// approved record by record, not by its wording alone. An entry approves a line only on the routes it lists:
// "/research" (hub and search) does not stand in for its topic pages, which each need their own route.
type RegisterEntry = {
  wording: string; status: string; surfaces?: string[]; lines?: string[]; records?: string[]; version?: string;
  approvedBy?: string; approvedOn?: string; endsOn?: string;
};

/** A real calendar day, not after `today`. */
function pastDay(value: unknown, today: string): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === value && value <= today;
}
export type LineApproval = { records: ReadonlySet<string> | "any"; surfaces: ReadonlySet<string>; version?: string };
export function approvedLinesFrom(entries: readonly RegisterEntry[], today = new Date().toISOString().slice(0, 10)): Map<string, LineApproval[]> {
  const lines = new Map<string, LineApproval[]>();
  for (const c of entries) {
    if (c.status !== "approved" || !c.surfaces?.length) continue;
    // Only a real decision counts at display time too: Ben, a real past day, not expired (Astra round 6, B5).
    if (c.approvedBy !== "Ben" || !pastDay(c.approvedOn, today)) continue;
    if (c.endsOn !== undefined && !(pastDay(c.endsOn, "9999-12-31") && c.endsOn >= today)) continue;
    const approval: LineApproval = { records: c.records ? new Set(c.records) : "any", surfaces: new Set(c.surfaces), version: c.version };
    for (const line of [c.wording, ...(c.lines ?? [])]) lines.set(line, [...(lines.get(line) ?? []), approval]);
  }
  return lines;
}
const approvedLines = approvedLinesFrom(claims as RegisterEntry[]);

/** Record files whose lines must each be approved for the exact record: an unbound entry never counts for them. */
export const RECORD_BOUND_FILES = ["official-help.json", "answer-bank-studies.json"] as const;
const recordBoundIds = new Set(
  RECORD_BOUND_FILES.flatMap((f) => {
    const file = path.join(process.cwd(), "content", "research", "library", f);
    return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as { sources: { id: string }[] }).sources.map((s) => s.id) : [];
  }),
);

/** The number as the card prints it, e.g. "83%". */
function figureText(f: NonNullable<Claim["figure"]>): string {
  const v = f.value.toLocaleString("en-GB");
  return f.unit === "%" ? `${v}%` : f.unit === "x" ? `${v}x` : f.unit === "per-cent-points" ? `${v} points` : `${v} ${f.unit}`;
}

/**
 * The sentence printed beside a big number. A stored caption must contain the number exactly; otherwise the number
 * and its caption could disagree, and the card shows no figure. Without a caption the card builds one from the
 * number and `of`, and that built sentence is what has to be approved.
 */
export function figureCaption(c: Claim): string | null {
  if (!c.figure) return null;
  const n = figureText(c.figure);
  if (c.figure.caption !== undefined) return containsFigure(c.figure.caption, n) ? c.figure.caption : null;
  return `${n} ${c.figure.of ?? ""}`.trim();
}

/**
 * True when `text` prints `figure` as a whole number token with its unit: "20%" is in "20% said yes" and "20.0% said
 * yes", but not in "120% said yes", "1.20%" or "20 points" (Astra round 6, B5). Trailing zeros don't change the value.
 */
export function containsFigure(text: string, figure: string): boolean {
  const m = /^(\d[\d,]*(?:\.\d+)?)(.*)$/su.exec(figure);
  if (!m) return false;
  const want = Number(m[1].replace(/,/g, ""));
  const unit = m[2].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}\\p{N}.,])(\\d[\\d,]*(?:\\.\\d+)?)${unit}(?![\\p{L}\\p{N}]|[.,]\\d)`, "gu");
  for (const hit of text.matchAll(re)) if (Number(hit[1].replace(/,/g, "")) === want) return true;
  return false;
}

/** What the reviewer actually read, in words that don't imply a person did it. */
export const READ_LINES: Record<NonNullable<Source["verified"]>["read"], string> = {
  "abstract": "The AI reviewer read the abstract only.",
  "full-text": "The AI reviewer checked the figures in the full report.",
  "summary-page": "The AI reviewer read the summary page only.",
};

/**
 * Every line of copy a record's card or topic tiles can print, in the order a reader meets them, including the
 * check line and what the reviewer read (Astra round 6, B5): each needs its own approval like any other line.
 */
export function displayLines(s: Source): string[] {
  const main = mainClaim(s);
  const lines = [s.headline ?? "", ...s.claims.map((c) => c.statement), ...(s.caveats ?? [])];
  if (main?.certainty) lines.push(main.certaintyWhy ?? "");
  for (const c of s.claims) if (c.figure) lines.push(figureCaption(c) ?? "");
  for (const l of s.links ?? []) lines.push(l.label);
  if (main) lines.push(checkedLine(main));
  if (s.verified?.read) lines.push(READ_LINES[s.verified.read]);
  return lines;
}

/**
 * A fingerprint of everything a record shows besides its lines: figures, certainty, population, dates, citation,
 * links and the check history. Ben approves a version; any later change to the record needs a new approval.
 */
export function recordVersion(s: Source): string {
  const shown = {
    id: s.id, title: s.title, subtitle: s.subtitle, publisher: s.publisher, published: s.published, updated: s.updated, url: s.url,
    authors: s.authors, venue: s.venue, doi: s.doi, pmid: s.pmid, year: s.year, design: s.design, sample: s.sample,
    country: s.country, where: s.where, ages: s.ages, topics: s.topics, keyClaim: s.keyClaim, verified: s.verified,
    links: s.links, lines: displayLines(s),
    kind: s.kind, method: s.method,
    claims: s.claims.map((c) => ({ id: c.id, figure: c.figure, certainty: c.certainty, certaintyWhy: c.certaintyWhy,
      population: c.population, geography: c.geography, period: c.period, locator: c.locator, checks: c.checks, ben: c.ben,
      denominator: c.denominator, sourceVersion: c.sourceVersion, question: c.question })),
  };
  return createHash("sha256").update(JSON.stringify(shown)).digest("hex").slice(0, 16);
}

/** Every route a library record renders on: the hub and search, and the page for each of its topics. */
export function recordRoutes(s: Source): string[] {
  return ["/research", ...(s.topics ?? []).map((t) => `/research/topics/${t}`)];
}

/**
 * True when every line of the record is approved for this record on every route it renders on. With
 * `strict` (the default for the record-bound files), an entry that doesn't name the record never counts.
 */
export function isApprovedFor(s: Source, approved: Map<string, LineApproval[]>, strict = recordBoundIds.has(s.id)): boolean {
  if (!s.topics?.length || s.topics.some((t) => HELD_TOPICS.has(t))) return false;
  if (!s.headline || !s.claims.length || !s.caveats?.length) return false;
  // A figure whose caption doesn't contain its own number is never shown, so the record can't be approved.
  if (s.claims.some((c) => c.figure && figureCaption(c) === null)) return false;
  const lines = displayLines(s);
  const routes = recordRoutes(s);
  // Record-bound files approve a version of the whole record, not just its lines (Astra round 5, R1).
  if (strict) {
    const version = recordVersion(s);
    // The version must sit on the approval of the record's own headline, not on any matching entry (Astra round 6, B5).
    const versioned = (approved.get(s.headline) ?? []).some((a) => a.records !== "any" && a.records.has(s.id) && a.version === version);
    if (!versioned) return false;
  }
  return lines.every((line) => {
    const forRecord = (approved.get(line) ?? []).filter((a) => (a.records === "any" ? !strict : a.records.has(s.id)));
    return routes.every((route) => forRecord.some((a) => a.surfaces.has(route)));
  });
}

export function isApprovedStudy(s: Source): boolean {
  return isApprovedFor(s, approvedLines);
}

const digestSourcesData = sourcesData.sources as unknown as Source[];
let libraryCache: Source[] | undefined;
let approvedCache: Source[] | undefined;

/** Validation must still cover every draft. Never use this list to render pages. */
export function getLibrarySourcesForChecks(): Source[] {
  return libraryCache ??= readShelfFiles(LIBRARY);
}

export function getSourcesForChecks(): Source[] {
  return [...digestSourcesData, ...getLibrarySourcesForChecks()];
}

/** Studies eligible for public pages, including the search data sent to the browser. */
export function getLibrarySources(): Source[] {
  return approvedCache ??= getLibrarySourcesForChecks().filter(isApprovedStudy);
}

export function getSources(): Source[] {
  return [...digestSourcesData, ...getLibrarySources()];
}

/**
 * Records on held topics (G2). Kept in content/research/held/ and never merged into getSources(), so no public page
 * can render them by accident. Only the safeguarding review may move a record out.
 */
export function getHeldSources(): Source[] {
  return readShelfFiles(HELD);
}

const sourceIndex = () => new Map(getSources().map((s) => [s.id, s]));
const claimIndex = () => new Map(getSources().flatMap((s) => s.claims.map((c) => [c.id, { claim: c, source: s }] as const)));

export function getSource(id: string): Source | undefined {
  return sourceIndex().get(id);
}

export function getClaim(id: string): { claim: Claim; source: Source } | undefined {
  return claimIndex().get(id);
}

let cache: Digest[] | null = null;

export function getDigests(): Digest[] {
  if (cache) return cache;
  cache = fs.readdirSync(DIGESTS)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DIGESTS, f), "utf8")) as Digest)
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  return cache;
}

export function getDigest(slug: string): Digest | undefined {
  return getDigests().find((d) => d.slug === slug);
}

export function getChanges(): { date: string; text: string }[] {
  return (changesData as { changes: { date: string; text: string }[] }).changes;
}

/** Every claim id a digest shows, in order, without repeats. */
export function digestClaimIds(d: Digest): string[] {
  const ids = [
    ...d.answers.flatMap((a) => a.claims),
    ...d.evidence.flatMap((p) => p.claims ?? []),
    ...(d.differ?.claims ?? []),
    ...(d.official?.claims ?? []),
  ];
  return [...new Set(ids)];
}

/** Sources behind a digest: those of its claims, its legal items and its events. */
export function digestSources(d: Digest): Source[] {
  const ids = new Set<string>();
  for (const c of digestClaimIds(d)) { const hit = getClaim(c); if (hit) ids.add(hit.source.id); }
  for (const l of d.legal ?? []) ids.add(l.sourceId);
  for (const e of d.events) if (e.sourceId) ids.add(e.sourceId);
  for (const s of d.alsoSources ?? []) ids.add(s);
  const idx = sourceIndex();
  return [...ids].map((i) => idx.get(i)).filter((s): s is Source => Boolean(s));
}

function addDays(day: string, n: number): string {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** The review window for a digest on a given day: the shelf's, shortened for the law shelf before its key date and capped at 90 days when it backs published advice. */
export function windowFor(d: Pick<Digest, "shelf" | "underpinsGuides">, today: string): number {
  const shelf = SHELVES.find((s) => s.id === d.shelf);
  let days: number = shelf?.windowDays ?? 90;
  if (shelf && "fastUntil" in shelf && today < shelf.fastUntil.date) days = shelf.fastUntil.windowDays;
  if (d.underpinsGuides) days = Math.min(days, 90);
  return days;
}

export type ReviewState = "checked" | "review-overdue" | "source-changed" | "being-rechecked";

export interface Review {
  state: ReviewState;
  reviewBy: string;
  reason: string;
  recheck?: Recheck;
}

/**
 * Where a digest stands on `today`. Review by = the earlier of (checked on + window) and the next known event after
 * it was checked. "Source changed" when the source watcher flagged one of its sources and nobody has started yet;
 * "being rechecked" only once a person has started (recheckStarted).
 */
export function reviewFor(d: Digest, today: string, rechecks: Recheck[] = getRechecks()): Review {
  const byWindow = addDays(d.checkedOn, windowFor(d, d.checkedOn));
  const nextEvent = [...d.events.map((e) => e.date), ...digestSources(d).map((s) => s.nextRelease).filter((x): x is string => Boolean(x))]
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x > d.checkedOn)
    .sort()[0];
  const reviewBy = nextEvent && nextEvent < byWindow ? addDays(nextEvent, 1) : byWindow;
  const reason = nextEvent && nextEvent < byWindow ? "the day after the next known release or legal step" : `${windowFor(d, d.checkedOn)} days after we last checked`;
  const urls = new Set(digestSources(d).map((s) => s.url));
  const recheck = rechecks.filter((r) => urls.has(r.url)).sort((a, b) => a.raisedOn.localeCompare(b.raisedOn))[0];
  if (d.recheckStarted) return { state: "being-rechecked", reviewBy, reason, recheck };
  if (recheck) return { state: "source-changed", reviewBy, reason, recheck };
  if (today > reviewBy) return { state: "review-overdue", reviewBy, reason };
  return { state: "checked", reviewBy, reason };
}

const DAY = /^\d{4}(-\d{2}(-\d{2})?)?$/;
/** A help page or report with no publication date of its own. A retrieval year is not a publication year. */
export const UNDATED = "undated";

/** Marks every draft answer wherever it shows, so a preview can never pass for approved advice (Astra round 6, B5). */
export const DRAFT_ANSWER = "Draft. Awaiting editorial approval.";

/** Problems with the library's data; the tests fail on any. */
export function checkLibrary(digests = getDigests(), sources = getSourcesForChecks()): string[] {
  const p: string[] = [];
  const claimIds = new Set<string>();
  const sourceIds = new Set<string>();
  for (const s of sources) {
    if (sourceIds.has(s.id)) p.push(`${s.id}: duplicate source id`);
    sourceIds.add(s.id);
    if (!/^https:\/\//.test(s.url)) p.push(`${s.id}: url must be https`);
    if (!(s.kind in KIND_NAMES)) p.push(`${s.id}: unknown kind ${s.kind}`);
    if (!DAY.test(s.published) && !(s.published === UNDATED && s.topics && s.verified)) p.push(`${s.id}: published must be a date`);
    if (s.updated && !DAY.test(s.updated)) p.push(`${s.id}: updated must be a date`);
    for (const f of ["title", "publisher", "where", "method"] as const) if (!s[f] || s[f].trim().length < 2) p.push(`${s.id}: ${f} is required`);
    // Hub records (with topics) carry caveats instead; checkHubRecords requires them.
    if (!s.topics && (s.kind === "research-review" || s.kind === "study") && !s.appraisal) p.push(`${s.id}: reviews and studies need an appraisal (overlap, bias, precision, follow-up)`);
    if (!s.topics && s.kind === "research-review" && !s.lastSearch) p.push(`${s.id}: a research review must say when its search ended (or "not stated")`);
    if (s.kind === "industry-figures" && !/industry|bank/i.test(`${s.publisher} ${s.method}`)) p.push(`${s.id}: industry figures must say whose figures they are`);
    for (const c of s.claims) {
      if (claimIds.has(c.id)) p.push(`${c.id}: duplicate claim id`);
      claimIds.add(c.id);
      for (const f of ["statement", "question", "population", "geography", "period", "locator", "sourceVersion"] as const) {
        if (!c[f] || c[f].trim().length < 2) p.push(`${c.id}: ${f} is required`);
      }
      if (!c.checks.length) p.push(`${c.id}: at least one check`);
      if (!c.checks.some((k) => k.result === "matches" || k.result === "corrected")) p.push(`${c.id}: nobody has opened the original`);
      if (/\d\s?%|per cent/.test(c.statement) && !c.denominator) p.push(`${c.id}: a percentage needs its denominator recorded`);
      if (c.ben && (!DAY.test(c.ben.on) || c.ben.passage.length < 10)) p.push(`${c.id}: Ben's check needs a date and the source passage`);
    }
  }
  const slugs = new Set<string>();
  for (const d of digests) {
    const at = d.slug;
    if (slugs.has(at)) p.push(`${at}: duplicate slug`);
    slugs.add(at);
    const shelf = SHELVES.find((s) => s.id === d.shelf);
    if (!shelf) p.push(`${at}: unknown shelf`);
    else if ("held" in shelf && shelf.held) p.push(`${at}: shelf ${shelf.id} is held for the safeguarding review (G2)`);
    if (!d.answers.length) p.push(`${at}: needs a short answer`);
    for (const a of d.answers) if (!a.claims.length) p.push(`${at}: answer "${a.heading}" must rest on at least one registered claim`);
    for (const a of d.answers) {
      if (!a.certainty === !a.kind) p.push(`${at}: answer "${a.heading}" needs exactly one of certainty or kind`);
      if (a.certainty && !(a.certainty in CERTAINTY)) p.push(`${at}: unknown certainty ${a.certainty}`);
      if (!a.why || a.why.length < 10) p.push(`${at}: answer "${a.heading}" must say why`);
    }
    for (const id of digestClaimIds(d)) if (!claimIds.has(id)) p.push(`${at}: unknown claim ${id}`);
    for (const l of d.legal ?? []) {
      if (!(l.status in LEGAL_STATUS)) p.push(`${at}: unknown legal status ${l.status}`);
      if (!sourceIds.has(l.sourceId)) p.push(`${at}: legal item cites unknown source ${l.sourceId}`);
      if (!DAY.test(l.date)) p.push(`${at}: legal item needs a date`);
    }
    if (d.shelf === "rules-and-law" && !(d.legal ?? []).length) p.push(`${at}: law digests must list each measure's status`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.checkedOn)) p.push(`${at}: checkedOn must be YYYY-MM-DD`);
    for (const e of d.events) if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) p.push(`${at}: event date must be YYYY-MM-DD`);
    if (d.approval.status === "approved" && !DAY.test(d.approval.on)) p.push(`${at}: approval needs a date`);
    const text = JSON.stringify(d);
    for (const re of G2_HELD_TERMS) if (re.test(text)) p.push(`${at}: uses a topic held for the safeguarding review (${re})`);
    if (/expert[\s-]reviewed|reviewed by experts/i.test(text)) p.push(`${at}: never say "expert reviewed"`);
  }
  for (const c of getChanges()) for (const re of G2_HELD_TERMS) if (re.test(c.text)) p.push(`change ${c.date}: uses a held topic`);
  return p;
}

const FIGURE_IN_TEXT = /\d/;

/** Problems with research hub records (public and held); the tests fail on any. */
export function checkHubRecords(publicRecords = getLibrarySourcesForChecks(), held = getHeldSources()): string[] {
  const p: string[] = [];
  const topicIds = new Set<string>(TOPICS.map((t) => t.id));
  const seen = new Set<string>();
  const dois = new Set<string>();
  for (const [s, isHeld] of [...publicRecords.map((r) => [r, false] as const), ...held.map((r) => [r, true] as const)]) {
    const at = s.id;
    if (seen.has(at)) p.push(`${at}: duplicate id across library and held`);
    seen.add(at);
    if (s.doi) {
      if (dois.has(s.doi.toLowerCase())) p.push(`${at}: duplicate DOI ${s.doi}`);
      dois.add(s.doi.toLowerCase());
      if (!/^10\.\d{4,}\//.test(s.doi)) p.push(`${at}: DOI must look like 10.xxxx/...`);
    }
    if (!s.topics?.length) p.push(`${at}: needs at least one topic`);
    for (const t of s.topics ?? []) if (!topicIds.has(t)) p.push(`${at}: unknown topic ${t}`);
    const heldTopic = (s.topics ?? []).some((t) => HELD_TOPICS.has(t));
    if (heldTopic && !isHeld) p.push(`${at}: sits on a held topic, so it belongs in content/research/held/`);
    if (!isHeld && !heldTopic) for (const re of G2_HELD_TERMS) if (re.test(JSON.stringify(s))) p.push(`${at}: uses a held term (${re}); move it to held/ or reword`);
    if (!s.ages?.length) p.push(`${at}: needs ages`);
    for (const a of s.ages ?? []) if (!(AGE_BANDS as readonly string[]).includes(a)) p.push(`${at}: unknown age band ${a}`);
    if (!s.design || !(s.design in DESIGNS)) p.push(`${at}: unknown design ${s.design}`);
    if (s.published === UNDATED) {
      if (s.year) p.push(`${at}: an undated record can't carry a year`);
    } else if (!s.year || s.year < 1990 || s.year > 2027) p.push(`${at}: needs a year`);
    else if (Number(s.published.slice(0, 4)) !== s.year) p.push(`${at}: year must match the publication date`);
    if (!s.country) p.push(`${at}: needs a country`);
    if (!s.authors || !s.venue) p.push(`${at}: needs authors and venue`);
    if (!s.headline || s.headline.length < 20) p.push(`${at}: needs a headline`);
    else if (FIGURE_IN_TEXT.test(s.headline)) p.push(`${at}: headline must not contain figures (put them in a claim)`);
    if (!s.caveats?.length) p.push(`${at}: needs at least one caveat`);
    if (!s.verified || !/^\d{4}-\d{2}-\d{2}$/.test(s.verified.on)) p.push(`${at}: needs a dated verification`);
    if (s.verified?.exists === "crossref" && !s.doi) p.push(`${at}: verified by Crossref but has no DOI`);
    if (!/^https:\/\//.test(s.url)) p.push(`${at}: url must be https`);
    if (!s.claims.length) p.push(`${at}: needs at least one finding`);
    if (s.keyClaim && !s.claims.some((c) => c.id === s.keyClaim)) p.push(`${at}: keyClaim ${s.keyClaim} is not one of its claims`);
    if (/expert[\s-]reviewed|reviewed by experts/i.test(JSON.stringify(s))) p.push(`${at}: never say "expert reviewed"`);
    for (const c of s.claims) {
      if (c.figure && !containsFigure(c.statement, figureText(c.figure)) && !containsFigure(c.statement, String(c.figure.value))) {
        p.push(`${c.id}: figure ${c.figure.value} must appear in the statement as a whole number`);
      }
      if (c.certainty && !(c.certainty in CERTAINTY)) p.push(`${c.id}: unknown certainty`);
      if (c.certainty && (!c.certaintyWhy || c.certaintyWhy.length < 10)) p.push(`${c.id}: certainty needs a reason`);
    }
  }
  return p;
}

/**
 * True only when every short answer rests on registered claims and Ben has checked every claim the digest shows
 * against its source. Even then, pages say he checked the registered claims, not "everything".
 */
export function benCheckedAll(d: Digest): boolean {
  const ids = digestClaimIds(d);
  return ids.length > 0 && d.answers.every((a) => a.claims.length > 0) && ids.every((id) => Boolean(getClaim(id)?.claim.ben));
}

/**
 * Every check line a card can print for up to five checks, written out in full so that each one can be registered
 * and approved like any other line (Astra round 6, B5). checkedLine() must only ever return one of these.
 */
export const CHECKED_LINES = [
  "No successful source check is recorded. No human source check is recorded.",
  "One check by an AI reviewer. No human source check is recorded.",
  "Two checks by the same AI reviewer. No human source check is recorded.",
  "Three checks by the same AI reviewer. No human source check is recorded.",
  "Four checks by the same AI reviewer. No human source check is recorded.",
  "Five checks by the same AI reviewer. No human source check is recorded.",
  "Two source checks by two different AI models. No human source check is recorded.",
  "Three source checks by two different AI models. No human source check is recorded.",
  "Four source checks by two different AI models. No human source check is recorded.",
  "Five source checks by two different AI models. No human source check is recorded.",
] as const;

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const count = (n: number) => COUNT[n] ?? String(n);

/**
 * Plain words for how a claim was checked. Honest about what an AI model can and can't do: only checks that opened
 * the source and found it matching (or corrected the wording to match) count. Rows and reviewers are counted
 * separately: three checks by one model are three checks, but still one reviewer, and never independent.
 */
export function checkedLine(c: Claim): string {
  if (c.ben) return `Ben checked this against the source on ${c.ben.on}.`;
  const positive = (c.checks ?? []).filter((k) => k.result === "matches" || k.result === "corrected");
  const reviewers = new Set(positive.map((k) => k.by));
  const rows = positive.length;
  if (rows === 0) return "No successful source check is recorded. No human source check is recorded.";
  if (reviewers.size > 1) {
    return `${count(rows)} source checks by ${count(reviewers.size).toLowerCase()} different AI models. No human source check is recorded.`;
  }
  if (rows > 1) return `${count(rows)} checks by the same AI reviewer. No human source check is recorded.`;
  return "One check by an AI reviewer. No human source check is recorded.";
}
