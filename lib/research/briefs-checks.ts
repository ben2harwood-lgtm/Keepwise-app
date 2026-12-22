import claimsData from "../../content/claims/register.json";
import { briefLines, digestLines, DIGEST_REGISTER, getBriefsForChecks, type RegisterClaim } from "./briefs";
import { CERTAINTY, G2_HELD_TERMS, getDigests, getLibrarySourcesForChecks, KIND_NAMES, type Source } from "./library";
import { HELD_TOPICS, TOPICS } from "./topics";

/**
 * Checks for topic briefs and digests against the full claims register (tests only). Kept apart from briefs.ts so
 * pages never bundle the full register with its evidence notes.
 */
const register = (claimsData as unknown as { claims: RegisterClaim[] }).claims;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FIGURE = /\d/;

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
