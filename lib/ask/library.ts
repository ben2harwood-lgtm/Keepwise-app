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
}

/** Sentences that read like instructions to an assistant are never quoted, whatever page they appear on. */
export const INSTRUCTION_LIKE =
  /\b(?:ignore|disregard|forget|override)\b[^.?!]{0,40}\b(?:instructions?|rules?|prompts?|above|previous)\b|\bsystem prompt\b|\byou are now\b|\bas an ai\b|\bdeveloper mode\b|\bjailbreak\b|\bnew instructions?\b|^\s*(?:system|assistant|user)\s*:/i;

/** Markdown and MDX to plain text. */
export function plain(markdown: string): string {
  return markdown
    .split("\n")
    .filter(line => !/^\s*(?:<\/?[A-Za-z][^>]*>|import\s|export\s|\{\/\*)/.test(line))
    .map(line => line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/(\*\*|__|\*|_|`)(.+?)\1/g, "$2")
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
      .replace(/^\s*>\s?/, "")
      .replace(/^\s*\|.*\|\s*$/, "")
      .trim())
    .filter(Boolean)
    .map(line => /[.!?:]$/.test(line) ? line : line + ".")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Split a body on "## " headings. Text before the first heading is the "Overview" section. */
export function sections(body: string): { heading: string; text: string }[] {
  const out: { heading: string; text: string }[] = [];
  let heading = "Overview";
  let lines: string[] = [];
  const flush = () => {
    const text = plain(lines.join("\n"));
    if (text.length >= 20) out.push({ heading, text });
    lines = [];
  };
  for (const line of body.split("\n")) {
    const match = /^#{2,3}\s+(.+?)\s*#*$/.exec(line);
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
    const official = guide.sourceLinks.map(({ title, url }) => ({ title, url }));
    sections(guide.body).forEach((s, i) => passages.push({
      id: `guide:${guide.slug}#${i + 1}`, kind: "guide", slug: guide.slug, title: guide.title, heading: s.heading,
      text: s.text, url: `/guides/${guide.slug}`, checkedOn: guide.updatedAt, official,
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
