import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "./frontmatter";
import { allContent } from "./content";
import { allBlocks, loadBlock } from "./blocks/registry";
import { contentHash } from "./blocks/publish";
import { latestByBlock, readPublishLog, verifyPublishLog } from "./blocks/publish-log";
import { blockHealth } from "./blocks/health";
import { assertIdentity, type DerivedAsset, type VersionEvidence } from "./derived-assets";

export interface ObservedSource extends VersionEvidence {
  bodyHash: string | null;
  /** Declared metadata only: neither revision, completed review nor check date. */
  declaredUpdatedAt: string | null;
}
export interface ObservedAsset extends DerivedAsset {
  bodyHash: string | null;
  eligibilityIssues: string[];
}
function readExact(file: string): string | null {
  assertIdentity(file);
  const absolute = path.resolve(file);
  // Do not follow corpus links outside the authorised project.
  if (!fs.existsSync(absolute)) return null;
  const real = fs.realpathSync(absolute);
  if (!real.startsWith(fs.realpathSync(process.cwd()) + path.sep)) throw new Error(`Outside corpus: ${file}`);
  const bytes = fs.readFileSync(real);
  const text = bytes.toString("utf8");
  if (!Buffer.from(text, "utf8").equals(bytes)) throw new Error(`Non-UTF8 corpus file: ${file}`);
  return text;
}
function observation(id: string): ObservedSource {
  const raw = readExact(id);
  const parsed = raw !== null && id.endsWith(".mdx") ? parseFrontmatter(raw) : null;
  return {
    id, fileHash: raw === null ? null : contentHash(raw), version: null,
    bodyHash: parsed ? contentHash(parsed.content) : null,
    declaredUpdatedAt: parsed?.data.updatedAt ? String(parsed.data.updatedAt) : null,
    review: "unknown", reviewedHash: null, publication: "unknown", eligible: false,
  };
}
function contentFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = `${dir}/${entry.name}`;
    if (entry.isSymbolicLink()) throw new Error(`Symlink in corpus: ${file}`);
    return entry.isDirectory() ? contentFiles(file) : file.endsWith(".mdx") ? [file] : [];
  }).sort();
}
/** Read-only snapshot from the existing inventory, loader and registry. Caller supplies the date.
 * No historical pin, competent review or publication approval is inferred from observation.
 * These results are repository data; no public consumer is wired by this job.
 */
export function observeContentVersions(asOf: Date): { sources: ObservedSource[]; assets: ObservedAsset[] } {
  if (!Number.isFinite(asOf.getTime())) throw new Error("Explicit valid observation date required");
  const inventory = readExact("108_Content_Inventory_Map.md");
  if (!inventory) throw new Error("Existing human inventory missing");
  const reuse = inventory.split("## 6. Reuse beyond assembly blocks\n")[1]?.split("### Media and languages:")[0];
  if (!reuse) throw new Error("Existing inventory reuse section missing");
  // Reuse numbered authored files in the existing-material column, not code/docs or limit references.
  const existingMaterial = reuse.split("\n").filter(line => line.startsWith("|"))
    .map(line => line.split("|")[2] ?? "").join("\n");
  const assetPaths = [...new Set([...existingMaterial.matchAll(/`(\d{2}_[A-Za-z0-9_-]+\.(?:md|html))`/g)].map(m => m[1]))].sort();
  const sources = new Map<string, ObservedSource>();
  const assets: ObservedAsset[] = [];
  const loaded = allContent();
  for (const file of contentFiles("content")) {
    const raw = readExact(file)!;
    const parsed = parseFrontmatter(raw);
    const slug = parsed.data.slug ?? path.basename(file, ".mdx");
    // Existing loader owns the content identities and body semantics. Refuse stale/ambiguous mappings.
    const docs = loaded.filter(doc => doc.slug === slug && doc.body === parsed.content);
    if (docs.length !== 1) throw new Error(`Ambiguous or stale content-loader identity: ${file}`);
    sources.set(file, observation(file));
  }
  const latest = latestByBlock(readPublishLog());
  for (const cached of allBlocks()) {
    const current = loadBlock(cached.id);
    if (!current || JSON.stringify(current.block) !== JSON.stringify(cached)) throw new Error(`Stale block registry: ${cached.id}`);
    const block = current.block;
    const row = latest.get(block.id);
    const health = blockHealth(block, row, asOf, verifyPublishLog([block], row ? [row] : []));
    const id = path.relative(process.cwd(), current.file);
    const source = { ...observation(id), version: block.version, bodyHash: contentHash(block.body),
      publication: block.status, eligible: health.selectable };
    sources.set(id, source);
    if (block.sourceFile && !sources.has(block.sourceFile)) sources.set(block.sourceFile, observation(block.sourceFile));
    assets.push({ ...source, dependencies: block.sourceFile ? [{ sourceId: block.sourceFile, pin: null }] : [],
      downloaded: false, eligibilityIssues: health.issues });
  }
  for (const id of assetPaths) {
    const raw = readExact(id);
    // Only explicit origin statements count; topic similarity and general links do not.
    const origin = raw?.match(/(?:Auto-generated from|print-ready render of) ([A-Za-z0-9_-]+\.md)\b/)?.[1];
    if (origin && !sources.has(origin)) sources.set(origin, observation(origin));
    const current = observation(id);
    sources.set(id, current);
    assets.push({ ...current, dependencies: origin ? [{ sourceId: origin, pin: null }] : [],
      downloaded: false, eligibilityIssues: ["Historical derivation pins and actual derivative review/publication evidence unverified"] });
  }
  return { sources: [...sources.values()].sort((a, b) => a.id < b.id ? -1 : 1),
    assets: assets.sort((a, b) => a.id < b.id ? -1 : 1) };
}
