import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = process.cwd();
const DOCS_DIR = join(ROOT, "docs");

function collectMarkdownFiles(): string[] {
  const out: string[] = [];

  for (const entry of readdirSync(ROOT)) {
    const full = join(ROOT, entry);
    if (entry.endsWith(".md") && statSync(full).isFile()) {
      out.push(full);
    }
  }

  function walk(dir: string): void {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (entry.endsWith(".md")) {
        out.push(full);
      }
    }
  }

  walk(DOCS_DIR);
  return out.sort();
}

function stripInlineCode(line: string): string {
  // Remove CommonMark inline code spans (matching exact backtick run lengths)
  // so example links inside code spans are ignored while linked code labels
  // like [`file.md`](path/to/file.md) still retain their link syntax.
  let result = "";
  let i = 0;
  while (i < line.length) {
    if (line[i] === "`") {
      let ticks = 0;
      while (i + ticks < line.length && line[i + ticks] === "`") ticks++;
      let j = i + ticks;
      let close = -1;
      while (j < line.length) {
        if (line[j] === "`") {
          let run = 0;
          while (j + run < line.length && line[j + run] === "`") run++;
          if (run === ticks) {
            close = j;
            break;
          }
          j += run;
        } else {
          j++;
        }
      }
      if (close !== -1) {
        i = close + ticks;
        continue;
      }
      result += line.slice(i, i + ticks);
      i += ticks;
    } else {
      result += line[i];
      i++;
    }
  }
  return result;
}

function extractTarget(rawDestination: string): string {
  const trimmed = rawDestination.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("<")) {
    const end = trimmed.indexOf(">");
    if (end !== -1) return trimmed.slice(1, end).trim();
  }
  return trimmed.split(/\s+/)[0] ?? "";
}

function isRelativeFileTarget(target: string): boolean {
  if (!target) return false;
  if (target.startsWith("#")) return false;
  if (target.startsWith("/")) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return false;
  return true;
}

function extractRelativeLinks(content: string): Array<{ line: number; target: string }> {
  const links: Array<{ line: number; target: string }> = [];
  const lines = content.split(/\r?\n/);

  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  const inlineLinkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
  const refDefRe = /^\s{0,3}\[[^\]]+\]:\s*(.+)$/;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const lineNo = idx + 1;

    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        continue;
      }
      if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*$/.test(line.slice(fenceMatch[0].length))) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
        continue;
      }
    }
    if (inFence) continue;

    const refMatch = line.match(refDefRe);
    if (refMatch) {
      const target = extractTarget(refMatch[1]);
      if (isRelativeFileTarget(target)) {
        links.push({ line: lineNo, target });
      }
      continue;
    }

    const cleaned = stripInlineCode(line);
    inlineLinkRe.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = inlineLinkRe.exec(cleaned)) !== null) {
      const target = extractTarget(match[1]);
      if (isRelativeFileTarget(target)) {
        links.push({ line: lineNo, target });
      }
    }
  }

  return links;
}

function decodeTargetPath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

describe("docs relative markdown links", () => {
  it("every relative markdown link in docs/**/*.md and root *.md resolves to an existing target", () => {
    const files = collectMarkdownFiles();
    expect(files.length).toBeGreaterThan(0);

    let checked = 0;
    const broken: string[] = [];

    for (const file of files) {
      const relFile = relative(ROOT, file);
      const links = extractRelativeLinks(readFileSync(file, "utf8"));

      for (const { line, target } of links) {
        const pathPart = target.split("#")[0].split("?")[0];
        if (!pathPart) continue;

        checked++;
        const resolved = resolve(dirname(file), decodeTargetPath(pathPart));
        const withinRepo = resolved === ROOT || resolved.startsWith(ROOT + sep);

        if (!withinRepo || !existsSync(resolved)) {
          broken.push(`${relFile}:${line} -> ${target} (resolved: ${relative(ROOT, resolved)})`);
        }
      }
    }

    expect(checked).toBeGreaterThan(0);
    expect(broken, `Broken relative markdown links:\n${broken.join("\n")}`).toEqual([]);
  });

  it("extracts relative inline and reference links while skipping http, anchors, root paths, and code", () => {
    const sample = [
      "See [guide](docs/README.md#intro) and [`spec`](../spec.md \"title\").",
      "Skip [web](https://example.com), [http](http://example.com), [mail](mailto:a@b.com), [anchor](#sec), [route](/emergency).",
      "Skip inline code `[dead](missing.md)` and ``[dead2](missing2.md)``.",
      "```md",
      "[fenced](also-missing.md)",
      "```",
      "[ref]: ./referenced.md",
      "[ext-ref]: https://example.com/path",
    ].join("\n");

    expect(extractRelativeLinks(sample)).toEqual([
      { line: 1, target: "docs/README.md#intro" },
      { line: 1, target: "../spec.md" },
      { line: 7, target: "./referenced.md" },
    ]);
  });
});
