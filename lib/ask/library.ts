import { byType } from "../content";
import { getGuides } from "../guides";
import { SIGNPOST, verifySignpost } from "../signpost";

/**
 * The only material Ask KeepWise answers from: KeepWise's own sourced library in this repo.
 *   - free guides (content/guides, served at /guides/[slug]) with their official source links,
 *   - app and device pages (content/platforms, served to members at /library/platforms/[slug]),
 *   - the official contact routes in the hash-pinned emergency signpost (lib/signpost.ts, /emergency).
 * Built once per server process, deterministically, from the files: the same files always give the same passages
 * in the same order. Passages are DATA: nothing in them is ever treated as an instruction (see INSTRUCTION_LIKE).
 */
export interface AskSource { title: string; url: string }
export interface AskPassage {
  /** Stable id: "<kind>:<slug>#<section number>". */
  id: string;
  kind: "guide" | "platform" | "emergency";
  slug: string;
  title: string;
  heading: string;
  /** Plain text, markdown removed. Answers quote whole sentences from it. */
  text: string;
  /** The KeepWise page the passage comes from. */
  url: string;
  /** The library's own "last checked" date for that page (YYYY-MM-DD) or "" when none is recorded. */
  checkedOn: string;
  official: AskSource[];
  /** Extra search words, never quoted or shown (ASK_SEARCH_TERMS). */
  searchTerms?: string[];
}

/**
 * Search words for guides whose address, tab title and meta description are kept neutral so they can't give away a
 * watched child (Astra roll-11 Q04 J01-1). They help a question that names the subject find the guide. They live
 * only here, on the server, inside the Ask answer route: no page, head tag, link preview or browser file holds them,
 * and citations (citedSources) never include them.
 */
export const ASK_SEARCH_TERMS: Readonly<Record<string, readonly string[]>> = {
  "ai-photo-apps": ["nudify apps", "undress apps"],
  "picture-help": ["deepfake"],
};

/** Sentences that read like instructions to an assistant are never quoted, whatever page they appear on. */
export const INSTRUCTION_LIKE =
  /\b(?:ignore|disregard|forget|override)\b[^.?!]{0,40}\b(?:instructions?|rules?|prompts?|above|previous)\b|\bsystem prompt\b|\byou are now\b|\bas an ai\b|\bdeveloper mode\b|\bjailbreak\b|\bnew instructions?\b|^\s*(?:system|assistant|user)\s*:/i;

/** Whole sentences of a passage. Answers may quote only these, never a part of one. */
export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/).map(s => s.trim()).filter(Boolean);
}

const cleanLine = (line: string) => line
  .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .replace(/<[^>]+>/g, "")
  .replace(/(\*\*|__|\*|_|`)(.+?)\1/g, "$2")
  .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
  .replace(/^\s*>\s?/, "")
  .replace(/^\s*\|.*\|\s*$/, "")
  .trim();

/**
 * Markdown and MDX to plain text. A paragraph soft-wrapped over several lines stays one sentence: a full stop is added
 * only where a paragraph, list item, quote line or table row ends without one. Lines that are only a tag, component
 * lines, imports, exports and {/* comments *\/} are dropped; inline tags such as <strong> are unwrapped.
 */
export function plain(markdown: string): string {
  const units: string[] = [];
  let open = false;
  for (const line of markdown.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").split("\n")) {
    if (/^\s*(?:<\/?[A-Z][^>]*>|<\/?[a-z][^>]*>\s*$|import\s|export\s|\{\/\*)/.test(line)) { open = false; continue; }
    const startsUnit = /^\s*(?:[-*+]\s|\d+[.)]\s|>|\|)/.test(line);
    const text = cleanLine(line);
    if (!text) { open = false; continue; }
    if (open && !startsUnit) units[units.length - 1] += " " + text;
    else units.push(text);
    open = true;
  }
  return units
    .map(unit => /[.!?:]$/.test(unit) ? unit : unit + ".")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Plain text of a section with any instruction-like sentence left out. */
const passageText = (markdown: string) => splitSentences(plain(markdown)).filter(s => !INSTRUCTION_LIKE.test(s)).join(" ");

/** Split a body on "##" to "######" headings. Text before the first heading is the "Overview" section. */
export function sections(body: string): { heading: string; text: string }[] {
  const out: { heading: string; text: string }[] = [];
  let heading = "Overview";
  let lines: string[] = [];
  const flush = () => {
    const text = passageText(lines.join("\n"));
    if (text.length >= 20) out.push({ heading, text });
    lines = [];
  };
  for (const line of body.split("\n")) {
    const match = /^#{2,6}\s+(.+?)\s*#*$/.exec(line);
    if (match) { flush(); heading = plain(match[1]).replace(/\.$/, ""); }
    else lines.push(line);
  }
  flush();
  return out;
}

export function buildLibrary(): AskPassage[] {
  verifySignpost();
  const passages: AskPassage[] = [];
  for (const guide of getGuides()) {
    const official = guide.sourceLinks.filter(({ url }) => /^https:\/\//.test(url)).map(({ title, url }) => ({ title, url }));
    sections(guide.body).forEach((s, i) => passages.push({
      id: `guide:${guide.slug}#${i + 1}`, kind: "guide", slug: guide.slug, title: guide.title, heading: s.heading,
      text: s.text, url: `/guides/${guide.slug}`, checkedOn: guide.updatedAt, official,
      ...(ASK_SEARCH_TERMS[guide.slug] && { searchTerms: [...ASK_SEARCH_TERMS[guide.slug]] }),
    }));
  }
  for (const platform of byType("platform")) {
    sections(platform.body).forEach((s, i) => passages.push({
      id: `platform:${platform.slug}#${i + 1}`, kind: "platform", slug: platform.slug, title: platform.title,
      heading: s.heading, text: s.text, url: `/library/platforms/${platform.slug}`, checkedOn: platform.updatedAt,
      official: [],
    }));
  }
  // One passage per official route, verbatim from the hash-pinned signpost.
  SIGNPOST.split("\n").filter(line => line.startsWith("- ")).forEach((line, i) => passages.push({
    id: `emergency:signpost#${i + 1}`, kind: "emergency", slug: "signpost", title: "Emergency signpost",
    heading: "Who to contact", text: plain(line), url: "/emergency", checkedOn: SIGNPOST_CHECKED_ON, official: [],
  }));
  return passages;
}

/** Last hand-verification of the signpost (lib/signpost.ts SIGNPOST_SHA256 comment). */
export const SIGNPOST_CHECKED_ON = "2026-11-20";

let cache: AskPassage[] | null = null;
export function getLibrary(): AskPassage[] {
  cache ??= buildLibrary();
  return cache;
}

export function passageById(id: string): AskPassage | undefined {
  return getLibrary().find(p => p.id === id);
}
