import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { parseLesson } from "../../contracts/lesson";
import { parseMission } from "../../contracts/mission";
import { parseSimulation } from "../../contracts/simulation";
import { parseSourceRecord } from "../../contracts/source";
import { parseWorkflow } from "../../contracts/workflow";
import {
  currentAcademy, currentSource, sameVariant, sameVersion,
  type AcademyRecord, type PublishedCatalogue,
} from "../../content/_schema/catalogue";
import { academyFolders, compiledContentPath, sourceFolder, workflowFolder } from "../../content/_schema/paths.mjs";

export function filesUnder(directory: string): string[] {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  return entries.flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink: ${path}`);
    return entry.isDirectory() ? filesUnder(path) : [path];
  }).sort();
}

function readRecords<T>(
  root: string, folder: string, parse: (raw: unknown) => T | null,
  filenames: (record: T) => string | readonly string[],
) {
  return filesUnder(join(root, folder)).flatMap((file) => {
    if (!file.endsWith(".json")) return [];
    // Parsing errors must not print unreviewed copy into build logs.
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      throw new Error(`Unreadable content JSON: ${file}`);
    }
    const record = parse(raw);
    if (!record) throw new Error(`Invalid content record: ${file}`);
    const allowed = filenames(record);
    const stem = basename(file, ".json");
    if (typeof allowed === "string" ? stem !== allowed : !allowed.includes(stem)) {
      throw new Error(`Filename must match record ID and declared variant: ${file}`);
    }
    return [{ file, record }];
  });
}

function readAcademyRecords<T extends AcademyRecord>(root: string, folder: string, parse: (raw: unknown) => T | null) {
  return readRecords(root, folder, parse, ({ content: { id, variant, locale } }) => [id, `${id}.${variant}`, `${id}.${locale}.${variant}`]);
}

export function compileCatalogue(root: string, day: string): PublishedCatalogue {
  const sources = readRecords(root, sourceFolder, parseSourceRecord, (source) => source.id);
  const workflows = readRecords(root, workflowFolder, parseWorkflow, (workflow) => workflow.id);
  const records = [
    ...readAcademyRecords(root, academyFolders.lessons, parseLesson),
    ...readAcademyRecords(root, academyFolders.sims, parseSimulation),
    ...readAcademyRecords(root, academyFolders.missions, parseMission),
  ];
  for (const [index, { file, record }] of sources.entries()) {
    if (sources.slice(0, index).some((previous) => sameVersion(previous.record, record))) {
      throw new Error(`Duplicate source version: ${file}`);
    }
  }
  for (const [index, { file, record }] of workflows.entries()) {
    if (workflows.slice(0, index).some((previous) => sameVersion(previous.record, record))) {
      throw new Error(`Duplicate workflow version: ${file}`);
    }
    if (record.sources.some((ref) => !sources.some(({ record: source }) => sameVersion(source, ref)))) {
      throw new Error(`Unresolved workflow source: ${file}`);
    }
    if (record.status === "published") {
      throw new Error(`Workflow publication requires a contract for dated review and applicability: ${file}`);
    }
  }
  for (const [index, { file, record }] of records.entries()) {
    const { content } = record;
    if (records.slice(0, index).some(({ record: previous }) =>
      sameVersion(previous.content, content) && sameVariant(previous.content, content))) {
      throw new Error(`Duplicate content version and variant: ${file}`);
    }
    for (const claim of content.claims) {
      for (const ref of claim.sources) {
        if (!sources.some(({ record: source }) => sameVersion(source, ref) && source.claims.includes(claim.claimId))) {
          throw new Error(`Unresolved claim source: ${file} (${claim.claimId}, ${ref.id}@${ref.version})`);
        }
      }
    }
  }

  const currentSources = sources.map(({ record }) => record).filter((source) => currentSource(source, day));
  const candidates: AcademyRecord[] = records.map(({ record }) => record).filter(({ content }) =>
    currentAcademy(content, day) && content.claims.every((claim) =>
      claim.sources.every((ref) => currentSources.some((source) => sameVersion(source, ref)))));
  const academy = new Set<AcademyRecord>();
  // A prerequisite must have a current publication of the same locale and
  // variant. Starting from records without prerequisites also excludes cycles.
  let size: number;
  do {
    size = academy.size;
    for (const record of candidates) {
      if (record.content.prerequisites.every((ref) => [...academy].some(({ content }) =>
        sameVersion(content, ref) && sameVariant(content, record.content)))) academy.add(record);
    }
  } while (academy.size > size);

  const published = candidates.filter((record) => academy.has(record));
  return {
    academy: published,
    sources: currentSources.filter((source) => published.some(({ content }) =>
      content.claims.some((claim) => claim.sources.some((ref) => sameVersion(source, ref))))),
  };
}

export function writeCatalogue(root: string, catalogue: PublishedCatalogue): void {
  const output = join(root, compiledContentPath);
  const temporary = `${output}.${randomUUID()}.tmp`;
  mkdirSync(dirname(output), { recursive: true });
  try {
    writeFileSync(temporary, `export default ${JSON.stringify(catalogue)};\n`);
    renameSync(temporary, output);
  } finally {
    rmSync(temporary, { force: true });
  }
}
