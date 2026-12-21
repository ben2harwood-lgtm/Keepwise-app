import fs from "node:fs";
import path from "node:path";
import claimsData from "../../content/claims/register.json";
import { CERTAINTY, digestClaimIds, G2_HELD_TERMS, getDigests, getLibrarySourcesForChecks, getSourcesForChecks, KIND_NAMES, type Answer, type Digest, type Source } from "./library";
import { HELD_TOPICS, TOPICS, type TopicId } from "./topics";

/**
 * Topic briefs (content/research/briefs/<topic>.json): the written summary at the top of a research hub topic page,
 * drawn from the checked studies in the library. One brief per topic. The older digests (content/research/digests)
 * keep their own pages; a brief belongs only to its topic page.
 *
 * Every line a brief shows is registered in content/claims/register.json under the brief's `register` id. A brief
 * renders only when that entry is approved for /research by Ben, the same rule as the study cards.
 */
export interface TopicBrief {
  topic: TopicId;
  /** Who the research covers, in one sentence. No figures. */
  appliesTo: string;
  /** Two to four short answers. Each rests on library claim ids and carries exactly one of certainty or kind. */
  answers: Answer[];
  /** Where good studies disagree, and the likely reason. */
  differ?: { text: string; claims: string[] };
  /** What nobody can say yet. */
  uncertainty: string;
  /** What it means for your family: one sentence, then the reason it rests on. */
  forYou: { text: string; why: string };
  /** What evidence would change this summary. */
  changeMind: string;
  checkedOn: string;
  /** Register entry (CLM-...) that holds every line this brief shows. */
  register: string;
}

const BRIEFS = path.join(process.cwd(), "content", "research", "briefs");
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FIGURE = /\d/;

let cache: TopicBrief[] | undefined;

/** Every brief, approved or not. Pages must use approvedBrief(). */
export function getBriefsForChecks(): TopicBrief[] {
  if (cache) return cache;
  cache = fs.existsSync(BRIEFS)
    ? fs.readdirSync(BRIEFS).filter((f) => f.endsWith(".json")).sort()
      .map((f) => JSON.parse(fs.readFileSync(path.join(BRIEFS, f), "utf8")) as TopicBrief)
    : [];
  return cache;
}

/** Every line the topic page shows for a brief, in page order. */
export function briefLines(b: TopicBrief): string[] {
  return [
    ...b.answers.flatMap((a) => [a.heading, a.text, a.why]),
    `Applies to: ${b.appliesTo}`,
    ...(b.differ ? [b.differ.text] : []),
    b.uncertainty, b.forYou.text, b.forYou.why, b.changeMind,
  ];
}

type RegisterClaim = { id: string; wording: string; lines?: string[]; status: string; surfaces?: string[] };
const register = (claimsData as unknown as { claims: RegisterClaim[] }).claims;

/** True only when the brief's register entry is approved for /research and holds every line the brief shows. */
export function isApprovedBrief(b: TopicBrief, claims: RegisterClaim[] = register): boolean {
  const entry = claims.find((c) => c.id === b.register);
  if (!entry || entry.status !== "approved" || !entry.surfaces?.includes("/research")) return false;
  const held = new Set([entry.wording, ...(entry.lines ?? [])]);
  return briefLines(b).every((l) => held.has(l));
}

export function approvedBrief(topicId: string): TopicBrief | undefined {
  const b = getBriefsForChecks().find((x) => x.topic === topicId);
  return b && isApprovedBrief(b) ? b : undefined;
}

/** Problems with the briefs; the tests fail on any. */
export function checkBriefs(briefs = getBriefsForChecks(), sources: Source[] = getLibrarySourcesForChecks(), claims: RegisterClaim[] = register): string[] {
  const p: string[] = [];
  const topicIds = new Set<string>(TOPICS.map((t) => t.id));
  const claimTopics = new Map<string, Set<string>>();
  for (const s of sources) for (const c of s.claims) claimTopics.set(c.id, new Set(s.topics ?? []));
  const seen = new Set<string>();
  for (const b of briefs) {
    const at = `brief ${b.topic}`;
    if (!topicIds.has(b.topic)) p.push(`${at}: unknown topic`);
    if (HELD_TOPICS.has(b.topic)) p.push(`${at}: topic is held for the safeguarding review (G2)`);
    if (seen.has(b.topic)) p.push(`${at}: duplicate brief`);
    seen.add(b.topic);
    if (b.answers.length < 2 || b.answers.length > 4) p.push(`${at}: needs two to four short answers`);
    for (const a of b.answers) {
      if (!a.claims.length) p.push(`${at}: answer "${a.heading}" must rest on at least one library claim`);
      if (!a.certainty === !a.kind) p.push(`${at}: answer "${a.heading}" needs exactly one of certainty or kind`);
      if (a.certainty && !(a.certainty in CERTAINTY)) p.push(`${at}: unknown certainty ${a.certainty}`);
      if (a.kind && !(a.kind in KIND_NAMES)) p.push(`${at}: unknown kind ${a.kind}`);
      if (!a.why || a.why.length < 10) p.push(`${at}: answer "${a.heading}" must say why`);
    }
    for (const id of [...b.answers.flatMap((a) => a.claims), ...(b.differ?.claims ?? [])]) {
      const topics = claimTopics.get(id);
      if (!topics) p.push(`${at}: unknown library claim ${id}`);
      else if (!topics.has(b.topic)) p.push(`${at}: claim ${id} belongs to a study not filed under this topic`);
    }
    if (b.differ && !b.differ.claims.length) p.push(`${at}: "where findings differ" must cite claims`);
    // Figures live in the study cards' registered claims, never in a brief's free text.
    for (const line of briefLines(b)) {
      if (FIGURE.test(line)) p.push(`${at}: no figures in brief text ("${line.slice(0, 60)}")`);
      if (line.trim().length < 3) p.push(`${at}: empty line`);
    }
    if (!DAY.test(b.checkedOn)) p.push(`${at}: checkedOn must be YYYY-MM-DD`);
    const text = JSON.stringify(b);
    for (const re of G2_HELD_TERMS) if (re.test(text)) p.push(`${at}: uses a term held for the safeguarding review (${re})`);
    if (/expert[\s-]reviewed|reviewed by experts|\bguarantee|\baccredited\b|number one/i.test(text)) p.push(`${at}: uses a forbidden claim word`);
    const entry = claims.find((c) => c.id === b.register);
    if (!entry) p.push(`${at}: register entry ${b.register} is missing`);
    else {
      if (!entry.surfaces?.includes("/research")) p.push(`${at}: register entry must list /research`);
      const held = new Set([entry.wording, ...(entry.lines ?? [])]);
      for (const l of briefLines(b)) if (!held.has(l)) p.push(`${at}: line not in ${b.register}: "${l.slice(0, 60)}"`);
    }
  }
  return p;
}

/**
 * The older big-question digests (content/research/digests) follow the same rule: every line a digest page shows,
 * including the statements of the claims it cites, sits in one register entry, and the digest renders only once
 * Ben has approved that entry for /research. Claim metadata (who, where, when, locator) is not repeated there.
 */
export const DIGEST_REGISTER: Record<string, string> = {
  "social-media-and-teenage-mental-health": "CLM-6431",
  "screen-time-for-under-5s": "CLM-6432",
  "do-parental-controls-work": "CLM-6433",
  "children-and-ai-chatbots": "CLM-6434",
  "children-and-the-law-online": "CLM-6435",
  "fraud-and-getting-money-back": "CLM-6436",
  "helping-older-relatives-avoid-scams": "CLM-6437",
  "passkeys-passwords-and-two-step": "CLM-6438",
};

/** Every authored line a digest page shows, in page order, then the statements of the claims it cites. */
export function digestLines(d: Digest): string[] {
  const parts = [...d.evidence, ...(d.differ ? [d.differ] : []), ...(d.official ? [d.official] : [])];
  const lines = [
    d.question, `Applies to: ${d.appliesTo}`,
    ...d.answers.flatMap((a) => [a.heading, a.text, a.why]),
    d.uncertainty, d.implication,
    ...(d.legal ?? []).flatMap((l) => [l.measure, l.affects]),
    ...parts.flatMap((p) => [p.text ?? "", ...(p.links ?? []).map((l) => l.label)]),
    d.wedDo.text, `Why: ${d.wedDo.why}`, d.changeMind ?? "",
    ...d.links.map((l) => l.label), ...d.events.map((e) => e.what),
    ...digestClaimIds(d).map((id) => getSourcesForChecks().flatMap((s) => s.claims).find((c) => c.id === id)?.statement ?? ""),
  ].filter((l) => l.trim());
  return [...new Set(lines)];
}

export function isApprovedDigest(d: Digest, claims: RegisterClaim[] = register): boolean {
  const entry = claims.find((c) => c.id === DIGEST_REGISTER[d.slug]);
  if (!entry || entry.status !== "approved" || !entry.surfaces?.includes("/research")) return false;
  const held = new Set([entry.wording, ...(entry.lines ?? [])]);
  return digestLines(d).every((l) => held.has(l));
}

/** Digests that may render. Validation still uses getDigests(). */
export function approvedDigests(): Digest[] {
  return getDigests().filter((d) => isApprovedDigest(d));
}

export function checkDigestRegister(digests = getDigests(), claims: RegisterClaim[] = register): string[] {
  const p: string[] = [];
  for (const d of digests) {
    const id = DIGEST_REGISTER[d.slug];
    const entry = id && claims.find((c) => c.id === id);
    if (!entry) { p.push(`digest ${d.slug}: no register entry`); continue; }
    if (!entry.surfaces?.includes("/research")) p.push(`digest ${d.slug}: register entry must list /research`);
    const held = new Set([entry.wording, ...(entry.lines ?? [])]);
    for (const l of digestLines(d)) if (!held.has(l)) p.push(`digest ${d.slug}: line not in ${id}: "${l.slice(0, 60)}"`);
  }
  return p;
}
