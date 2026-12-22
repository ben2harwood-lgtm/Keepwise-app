// Precompiles the library and guide MDX at build time, so the Worker ships neither the MDX compiler
// (next-mdx-remote, @mdx-js/mdx, micromark, acorn, remark-gfm) nor gray-matter's YAML parser.
// Writes two gitignored files, rebuilt by build, dev and test (and by next.config.mjs):
//  - lib/mdx.generated.json: every MDX body the app renders, compiled with the exact options
//    next-mdx-remote/rsc used at request time, keyed by the SHA-256 of the body (lib/mdx.ts).
//  - lib/frontmatter.generated.json: the parsed frontmatter of every content/ MDX file and every published
//    blocks/ file (the blocks contentTrace ships), keyed by the SHA-256 of the whole file (lib/frontmatter.ts).
// Both are read from disk at run time, like the MDX files themselves, so neither adds to the server bundle.
// `--check` writes nothing and exits 1 when either file is missing or differs from a fresh generation.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { generateClaimsSlim } from "./generate-claims-slim.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const COMPILED_FILE = "lib/mdx.generated.json";
export const FRONTMATTER_FILE = "lib/frontmatter.generated.json";

export const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir).sort()) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith(".mdx")) out.push(full);
  }
  return out;
}

/** The options next-mdx-remote/rsc 5 passed to @mdx-js/mdx for `<MDXRemote options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />`. */
export async function mdxCompileOptions() {
  const { default: remarkGfm } = await import("remark-gfm");
  const { remove } = await import("unist-util-remove");
  // next-mdx-remote's removeImportsExportsPlugin: MDX import and export statements are dropped, not run.
  const removeImportsExports = () => (tree) => remove(tree, "mdxjsEsm");
  return {
    remarkPlugins: [remarkGfm, removeImportsExports],
    outputFormat: "function-body",
    providerImportSource: undefined,
    development: false,
  };
}

/** Compiles one MDX body to a function body that takes the JSX runtime as its first argument. */
export async function compileMdxBody(source, options) {
  const { compile } = await import("@mdx-js/mdx");
  return String(await compile(source, options ?? (await mdxCompileOptions())));
}

/** The scam text guide bodies are built in TypeScript (content/guides/scam-texts.ts), not read from an MDX file. */
async function scamTextBodies({ check = false } = {}) {
  if (!check) generateClaimsSlim(); // scam-texts.ts imports the slim claims file. A check writes nothing.
  const { build } = await import("esbuild");
  const result = await build({
    entryPoints: [path.join(root, "content/guides/scam-texts.ts")],
    bundle: true, platform: "node", format: "esm", write: false, logLevel: "silent",
  });
  const code = result.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  return mod.scamTextGuides.map((guide) => guide.body);
}

/** Frontmatter of content/ and published blocks/ MDX files, and every MDX body the app can pass to <Mdx>. */
export async function collectMdx({ check = false } = {}) {
  const { default: matter } = await import("gray-matter");
  const frontmatter = {};
  const bodies = new Set();
  for (const dir of ["content", "blocks"]) {
    for (const file of walk(path.join(root, dir))) {
      const raw = readFileSync(file, "utf8");
      const { data, content } = matter(raw);
      const rel = path.relative(root, file);
      // Same rule as scripts/content/legacy-trace.mjs: draft blocks are not shipped, so they are not indexed.
      if (dir === "blocks" && data.status !== "published") continue;
      // Build-time JSON must read back exactly as gray-matter parsed it (a YAML date would become a string).
      if (!isDeepStrictEqual(JSON.parse(JSON.stringify(data)), data)) {
        throw new Error(`${rel}: frontmatter does not survive JSON. Quote dates and other non-JSON YAML values.`);
      }
      if (!raw.endsWith(content)) throw new Error(`${rel}: gray-matter body is not the end of the file`);
      frontmatter[sha256(raw)] = [data, content.length];
      if (dir === "content") bodies.add(content);
    }
  }
  for (const body of await scamTextBodies({ check })) bodies.add(body);
  return { frontmatter, bodies: [...bodies] };
}

async function render({ check = false } = {}) {
  const { frontmatter, bodies } = await collectMdx({ check });
  const options = await mdxCompileOptions();
  const entries = await Promise.all(bodies.map(async (body) => [sha256(body), await compileMdxBody(body, options)]));
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const compiled = Object.fromEntries(entries);
  const sortedFrontmatter = Object.fromEntries(Object.entries(frontmatter).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { [COMPILED_FILE]: `${JSON.stringify(compiled)}\n`, [FRONTMATTER_FILE]: `${JSON.stringify(sortedFrontmatter)}\n` };
}

/** Writes the generated files (only when changed). With `check`, writes nothing and returns the stale paths. */
export async function generateMdx({ check = false } = {}) {
  const stale = [];
  for (const [rel, text] of Object.entries(await render({ check }))) {
    const file = path.join(root, rel);
    if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
    stale.push(rel);
    if (!check) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text, "utf8");
    }
  }
  return stale;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const stale = await generateMdx({ check });
  if (check && stale.length) {
    console.error(`Out of date: ${stale.join(", ")}. Run node scripts/generate-mdx.mjs.`);
    process.exit(1);
  }
}
