/**
 * Targeted YAML-frontmatter patcher (Spec 1c enactment helper).
 *
 * Publishing a block changes a handful of frontmatter fields (`status`,
 * `publishedBy`, `checkedBy`, `publishedAt`, `version`). We do NOT round-trip
 * through a YAML serialiser — that reorders and re-quotes every key and makes
 * unreadable git diffs on a safety-critical file. Instead we replace only the
 * named keys in place (adding any that are absent, before the closing `---`),
 * leaving every other line and the entire body byte-for-byte intact.
 */

export type FrontmatterValue = string | number | null;

const FM_RE = /^(---\r?\n)([\s\S]*?)(\r?\n---\r?\n?)([\s\S]*)$/;

function formatValue(v: FrontmatterValue): string {
  if (v === null) return "null";
  if (typeof v === "number") return String(v);
  // Double-quote strings, escaping backslashes and quotes — always safe YAML,
  // and handles editor names with spaces ("Alex Editor").
  return `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/**
 * Return `raw` with the given top-level frontmatter keys set to new values.
 * Throws if `raw` has no frontmatter block. Only scalar keys are supported
 * (the publish fields are all scalars).
 */
export function patchFrontmatter(raw: string, fields: Record<string, FrontmatterValue>): string {
  const m = raw.match(FM_RE);
  if (!m) throw new Error("patchFrontmatter: no --- frontmatter block found");
  const [, open, fmBody, close, body] = m;
  // Preserve the file's line ending so we never mix CRLF delimiters with LF
  // interior lines (which would produce a whole-frontmatter git diff).
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";

  const remaining = new Map<string, FrontmatterValue>(Object.entries(fields));
  const lines = fmBody.split(/\r?\n/).map((line) => {
    const km = line.match(/^([A-Za-z0-9_]+):(\s?)(.*)$/);
    if (km && remaining.has(km[1])) {
      const key = km[1];
      const rest = km[3].trim();
      // Only single-line scalar values are supported. A block scalar (| or >)
      // or an empty value (value carried on indented following lines) would be
      // corrupted by a single-line replacement — refuse rather than mangle it.
      if (rest === "" || /^[|>][+-]?\d*$/.test(rest)) {
        throw new Error(`patchFrontmatter: key "${key}" has a multiline/block value — not supported`);
      }
      const val = remaining.get(key) as FrontmatterValue;
      remaining.delete(key);
      return `${key}: ${formatValue(val)}`;
    }
    return line;
  });

  // Any keys that weren't already present get appended to the frontmatter.
  for (const [key, val] of remaining) lines.push(`${key}: ${formatValue(val)}`);

  return open + lines.join(eol) + close + body;
}
