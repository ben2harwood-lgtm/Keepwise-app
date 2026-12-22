import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Frontmatter of an MDX file, as gray-matter returns it, without gray-matter's YAML parser in the server bundle.
 * scripts/generate-mdx.mjs parses every content/ and blocks/ MDX file at build time into
 * lib/frontmatter.generated.json, keyed by the SHA-256 of the whole file. That index is read from disk at run
 * time, like the MDX files themselves. A file it does not know (a test fixture, or a file edited during dev
 * before the index is rebuilt) falls back to gray-matter, loaded so that the bundler never sees it.
 */
export interface Frontmatter {
  data: Record<string, any>;
  content: string;
}

type Index = Record<string, [Record<string, any>, number]>;

const INDEX_FILE = path.join("lib", "frontmatter.generated.json");
let index: Index | null = null;

function readIndex(): Index {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), INDEX_FILE), "utf8")) as Index;
  } catch {
    return {};
  }
}

function lookup(key: string) {
  index ??= readIndex();
  if (!(key in index)) index = readIndex(); // Rebuilt during dev.
  return index[key];
}

function grayMatter(raw: string): Frontmatter {
  // Not an import, so gray-matter and its YAML parser stay out of the bundle. Only reached outside the index.
  const { createRequire } = (process as unknown as {
    getBuiltinModule(id: "node:module"): typeof import("node:module");
  }).getBuiltinModule("node:module");
  const name = ["gray", "matter"].join("-");
  // Resolve from the project, or from the running script (next, vitest) when a test has moved the working directory.
  const bases = [path.join(process.cwd(), "package.json"), process.argv[1]].filter(Boolean);
  for (const base of bases) {
    try {
      const { data, content } = createRequire(base)(name)(raw);
      return { data, content };
    } catch (error) {
      if ((error as { code?: string }).code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  throw new Error("This MDX file is not in lib/frontmatter.generated.json. Run node scripts/generate-mdx.mjs.");
}

export function parseFrontmatter(raw: string): Frontmatter {
  const hit = lookup(createHash("sha256").update(raw, "utf8").digest("hex"));
  if (!hit) return grayMatter(raw);
  const [data, length] = hit;
  return { data, content: raw.slice(raw.length - length) };
}
