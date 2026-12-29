// Precompiles the library and guide MDX at build time, so the Worker ships neither the MDX compiler
// (next-mdx-remote, @mdx-js/mdx, micromark, acorn, remark-gfm) nor gray-matter's YAML parser, and reads no
// content file at run time (a Worker has no project files). Writes five gitignored files, rebuilt by build, dev,
// test and typecheck (and by next.config.mjs):
//  - lib/content.generated.mjs: the frontmatter, body and compiled body (`mdx`) of the published legacy library MDX
//    (the same contentTrace() filter the build trace used) and of the public guides in content/guides
//    (lib/content.ts), with each guide's confirmed source-check date. Held legacy MDX is not in it.
//  - lib/mdx.generated.mjs: the compiled bodies the app renders that are not in a content/ file (the scam text
//    guides), keyed by the SHA-256 of the body (lib/mdx.ts).
//  - lib/frontmatter.generated.json: the parsed frontmatter of every content/ MDX file and every published
//    blocks/ file (the blocks contentTrace ships), keyed by the SHA-256 of the whole file (lib/frontmatter.ts).
//    It is read from disk at run time by the block desk and scripts, so it does not add to the server bundle.
//  - lib/evidence.generated.json: every "Why we advise this" card in content/evidence, as stored, in file-name order
//    (lib/trust/evidence.ts). Guide pages show these cards, and a Worker can't read content/evidence.
//  - lib/pwa/worker-source.generated.json: lib/pwa/worker.js as one string, byte for byte, for the /kw-offline.js
//    route (app/kw-offline.js/route.ts), which a Worker can't read from disk either.
// A compiled body is the element tree that @mdx-js/mdx's output builds, compiled with the exact options
// next-mdx-remote/rsc used at request time and stored as JSON (see mdxTree below). lib/mdx.ts turns it back into
// the same React elements, so nothing is evaluated from a string at run time. Each document's compiled body sits
// right after its source in lib/content.generated.mjs, so the Worker's compression stores their shared wording once.
// The two modules are imported by server code only. Their types are in the committed .d.mts files beside them.
// `--check` writes nothing and exits 1 when any file is missing or differs from a fresh generation.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { generateClaimsSlim } from "./generate-claims-slim.mjs";
import { contentTrace } from "./content/legacy-trace.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const COMPILED_FILE = "lib/mdx.generated.mjs";
export const CONTENT_FILE = "lib/content.generated.mjs";
export const FRONTMATTER_FILE = "lib/frontmatter.generated.json";
/** The "Why we advise this" cards (content/evidence/*.json), for lib/trust/evidence.ts: a Worker has no file system. */
export const EVIDENCE_FILE = "lib/evidence.generated.json";
/** lib/pwa/worker.js as a string, for app/kw-offline.js/route.ts: a Worker has no file system. */
export const WORKER_SOURCE_FILE = "lib/pwa/worker-source.generated.json";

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

/**
 * What our MDX may hold. Markdown, and JSX elements from JSX_ELEMENTS with plain string attributes: no `{...}`
 * expression anywhere, so compiling and recording a body (mdxTree) runs no code the author wrote. Each element and
 * attribute in the finished tree must be in ELEMENT_PROPS, and every link or image address must be https:, mailto:,
 * tel:, a path on this site or an anchor.
 */
export const JSX_ELEMENTS = new Set(["time", "abbr", "br", "sup", "sub"]);
const MARKDOWN = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "strong", "em", "del", "blockquote", "hr", "br",
  "code", "pre", "a", "img", "table", "thead", "tbody", "tr", "th", "td", "input"];
export const ELEMENT_PROPS = {
  ...Object.fromEntries(MARKDOWN.map((name) => [name, []])),
  a: ["href", "title"], img: ["src", "alt", "title"], ol: ["start"], li: ["className"], code: ["className"],
  input: ["type", "checked", "disabled"], th: ["align"], td: ["align"],
  ...Object.fromEntries([...JSX_ELEMENTS].map((name) => [`=${name}`, []])), "=time": ["dateTime"], "=abbr": ["title"], "": [],
};
const SAFE_ADDRESS = /^(?:https:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

/** A remark step that only checks: it stops the build on MDX syntax our content does not use, before anything runs. */
export function restrictMdx() {
  return (tree, file) => {
    const where = (node) => `${file?.path ?? "MDX"}:${node.position?.start?.line ?? "?"}`;
    const visit = (node) => {
      if (["mdxFlowExpression", "mdxTextExpression"].includes(node.type)) throw new Error(`${where(node)}: an MDX {expression} is not allowed`);
      if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
        if (node.name !== null && !JSX_ELEMENTS.has(node.name)) throw new Error(`${where(node)}: the JSX element <${node.name}> is not allowed`);
        for (const attribute of node.attributes) {
          if (attribute.type !== "mdxJsxAttribute" || (attribute.value !== null && typeof attribute.value !== "string")) {
            throw new Error(`${where(node)}: <${node.name}> may only have plain text attributes`);
          }
        }
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}

/** The options next-mdx-remote/rsc 5 passed to @mdx-js/mdx for `<MDXRemote options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />`. */
export async function mdxCompileOptions() {
  const { default: remarkGfm } = await import("remark-gfm");
  const { remove } = await import("unist-util-remove");
  // next-mdx-remote's removeImportsExportsPlugin: MDX import and export statements are dropped, not run.
  const removeImportsExports = () => (tree) => remove(tree, "mdxjsEsm");
  return {
    // restrictMdx changes nothing: it only refuses syntax, so the compiled output is what next-mdx-remote made.
    remarkPlugins: [remarkGfm, removeImportsExports, restrictMdx],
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

/**
 * The element tree a compiled body builds, as JSON. A node is a string (text) or an array: the element's name, then
 * its props if it has any (a plain object), then its children. A name the MDX components prop may replace (every
 * Markdown element: p, a, li...) is stored bare; an element written as JSX in the MDX, which the components prop does
 * not replace, is stored with a leading "=". A fragment (usually the root) is named "". The tree is read
 * by running the compiled code with a recording JSX runtime, and refused if it holds anything JSON cannot carry.
 */
export function mdxTree(code) {
  if (code.includes("_missingMdxReference")) throw new Error("A compiled MDX body uses a component the app does not pass.");
  const names = new Set([...code.matchAll(/_components\.(\w+)/g)].map(([, name]) => name));
  const replaceable = Object.fromEntries([...names].map((name) => [name, { replaceable: name }]));
  const FRAGMENT = Symbol("Fragment");
  const record = (type, props) => ({ type, props });
  // Build-time only: the code is @mdx-js/mdx's output for our own content, never run by the app.
  const content = new Function(code)({ Fragment: FRAGMENT, jsx: record, jsxs: record }).default;
  const encode = (node) => {
    if (typeof node === "string") return node;
    if (!node || typeof node !== "object" || !("type" in node)) throw new Error(`Unexpected MDX node: ${JSON.stringify(node)}`);
    const { children, ...props } = node.props;
    const type = node.type;
    const name = type === FRAGMENT ? "" : typeof type === "string" ? `=${type}` : type?.replaceable;
    if (typeof name !== "string") throw new Error("A compiled MDX body has an element the tree cannot store.");
    const allowed = ELEMENT_PROPS[name];
    if (!allowed) throw new Error(`A compiled MDX body has the element "${name}", which our content does not use.`);
    for (const [key, value] of Object.entries(props)) {
      if (!["string", "number", "boolean"].includes(typeof value)) throw new Error(`An MDX ${name} prop is not plain JSON.`);
      if (!allowed.includes(key)) throw new Error(`An MDX ${name || "fragment"} has the attribute "${key}", which is not allowed.`);
      if (["href", "src"].includes(key) && !SAFE_ADDRESS.test(String(value))) throw new Error(`An MDX ${name} links to "${value}": only https:, mailto:, tel:, a site path or an anchor.`);
    }
    const kids = children === undefined ? [] : Array.isArray(children) ? children : [children];
    return [name, ...(Object.keys(props).length ? [props] : []), ...kids.map(encode)];
  };
  return encode(content({ components: replaceable }));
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

/**
 * Whether a guide's source-check date is confirmed (lib/trust/source-review.ts). Worked out here because it compares the
 * whole guide file with its review record, and a Worker has neither. A guide with no confirmed check gets no date.
 */
async function guideChecks() {
  const { build } = await import("esbuild");
  const result = await build({
    stdin: {
      contents: 'export { confirmedCheck, readReview } from "./lib/trust/source-review.ts";\nexport { GUIDE_CHECK_DATES_OPEN } from "./lib/launch.ts";\nexport { GUIDE_CHECK_DATES_APPROVAL } from "./lib/trust/guide-check-dates-approval.mjs";\nexport { checkerFingerprint } from "./lib/trust/checker-fingerprint.mjs";\nexport { approvalAnswerProblems } from "./lib/trust/approval-answer.mjs";\n',
      resolveDir: root, loader: "ts",
    },
    bundle: true, platform: "node", format: "esm", write: false, logLevel: "silent",
  });
  const { confirmedCheck, readReview, GUIDE_CHECK_DATES_OPEN, GUIDE_CHECK_DATES_APPROVAL, checkerFingerprint, approvalAnswerProblems } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
  // Switched off for opening (lib/launch.ts): no guide gets a confirmed date. Anything but exactly true is off.
  if (GUIDE_CHECK_DATES_OPEN !== true) return () => undefined;
  // The approval names the checker Astra passed: if the checker files here differ, no guide gets a date (Astra roll-65
  // Q01, J01-3). The release test also fails then.
  if (GUIDE_CHECK_DATES_APPROVAL?.checker !== checkerFingerprint((file) => readFileSync(path.join(root, file), "utf8"))) return () => undefined;
  // The run it names must have its answer saved here, with verdict PASS, no findings and that commit (Astra roll-101
  // Q01, J01-3). A missing or different answer gives no guide a date.
  const saved = (file) => (existsSync(path.join(root, file)) ? readFileSync(path.join(root, file), "utf8") : null);
  if (approvalAnswerProblems(GUIDE_CHECK_DATES_APPROVAL, saved).length > 0) return () => undefined;
  const reviews = path.join(root, "docs/content/source-reviews");
  // The steps are matched against gray-matter's parsed content, so the frontmatter never counts as guide text, whatever
  // the file's line endings (Astra Q22, J01-7). The frontmatter goes in too: the title and summary each need a row of
  // their own (Astra roll-65 Q02, J01-1).
  return (slug, data, raw, content) => confirmedCheck(slug, data.sourcesCheckedOn, raw,
    (Array.isArray(data.sourceLinks) ? data.sourceLinks : []).filter((link) => link && typeof link === "object"), (name) => readReview(name, reviews), content, data);
}

/** Published legacy library MDX (contentTrace) and the public guides: the only content/ MDX the app serves. */
function servedContent() {
  const published = new Set(contentTrace(root).published.map((file) => file.replace(/^\.\//, "")));
  return (rel, data) => servedDoc(rel, data, published);
}

/**
 * Whether one content/ file (path from the repository root, "/" separators) is served, given its frontmatter and the
 * published legacy files. A public guide is served only when it is published or has no status (the same rule the
 * legacy library uses): a draft guide never reaches the guide pages or the sitemap. Public delivery reads the
 * frontmatter `type`, so a file whose type does not match its folder stops the build: a member file labelled
 * `guide` would otherwise be published whole, and a guide labelled anything else would land in the member library.
 */
export function servedDoc(rel, data, published) {
  const inGuides = /^content\/guides\/[^/]+\.mdx$/.test(rel);
  const served = inGuides ? data.status === undefined || data.status === "published" : published.has(rel);
  if (served && inGuides !== (data.type === "guide")) {
    throw new Error(`${rel}: type "${data.type}" does not match its folder. Only content/guides/ holds guides, and every file there is type: guide.`);
  }
  return served;
}

/**
 * Frontmatter of content/ and published blocks/ MDX files, the served content/ documents, and every MDX body the
 * app can pass to <Mdx>.
 */
export async function collectMdx({ check = false } = {}) {
  const { default: matter } = await import("gray-matter");
  const served = servedContent();
  const frontmatter = {};
  const checkedOn = await guideChecks();
  const docs = [];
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
      if (dir === "content" && served(rel.split(path.sep).join("/"), data)) {
        const name = rel.split(path.sep).join("/");
        const checked = data.type === "guide" ? checkedOn(path.basename(name, ".mdx"), data, raw, content) : undefined;
        docs.push({ file: name, data, ...(checked ? { checkedOn: checked } : {}), body: content });
        bodies.add(content);
      }
    }
  }
  for (const body of await scamTextBodies({ check })) bodies.add(body);
  return { frontmatter, docs, bodies: [...bodies] };
}

/** Every evidence card, parsed as stored, in file-name order. lib/trust/evidence.ts sorts and checks them. */
function evidenceCards() {
  const dir = path.join(root, "content", "evidence");
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => ({ file: f, card: JSON.parse(readFileSync(path.join(dir, f), "utf8")) }));
}

async function render({ check = false } = {}) {
  const { frontmatter, docs, bodies } = await collectMdx({ check });
  const options = await mdxCompileOptions();
  const trees = new Map(await Promise.all(bodies.map(async (body) => [body, mdxTree(await compileMdxBody(body, options))])));
  // Bodies with a content/ file are stored beside their source. The rest (built in TypeScript) are keyed by hash.
  const inDocs = new Set(docs.map((doc) => doc.body));
  const others = bodies.filter((body) => !inDocs.has(body)).map((body) => [sha256(body), trees.get(body)]);
  others.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const sortedFrontmatter = Object.fromEntries(Object.entries(frontmatter).sort(([a], [b]) => (a < b ? -1 : 1)));
  const header = "// Generated by scripts/generate-mdx.mjs. Do not edit. Server code only: it holds member content.\n";
  const docLines = docs.map((doc) => `${JSON.stringify({ ...doc, mdx: trees.get(doc.body) })},\n`).join("");
  return {
    [COMPILED_FILE]: `${header}export default ${JSON.stringify(Object.fromEntries(others))};\n`,
    [CONTENT_FILE]: `${header}export default [\n${docLines}];\n`,
    [FRONTMATTER_FILE]: `${JSON.stringify(sortedFrontmatter)}\n`,
    [EVIDENCE_FILE]: `${JSON.stringify(evidenceCards())}\n`,
    [WORKER_SOURCE_FILE]: `${JSON.stringify({ source: readFileSync(path.join(root, "lib", "pwa", "worker.js"), "utf8") })}\n`,
  };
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
