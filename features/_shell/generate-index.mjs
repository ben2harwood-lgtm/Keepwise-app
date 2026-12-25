import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = new URL("../", import.meta.url);

/** [slice key, reader export, import path from features/_shell]. */
const CORE_SLICES = [
  ["household-map", "readHouseholdMap", "../../lib/household/state"],
  ["household-marks", "readHouseholdMarks", "../../lib/household/state"],
  ["household-programmes", "readProgrammes", "../../lib/programmes/state"],
  ["household-sync", "readHouseholdSync", "../../lib/household/state"],
  ["academy-progress", "readAcademyProgress", "../../lib/academy/progress"],
];

async function readIfPresent(url) {
  try {
    return await readFile(url, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

/** Manifests declare literal metadata. Build selection reads the literals without executing them. */
function labels(source, directory) {
  const file = ts.createSourceFile("manifest.ts", source, ts.ScriptTarget.Latest, true);
  const binding = file.statements.flatMap((statement) =>
    ts.isVariableStatement(statement) && statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      ? [...statement.declarationList.declarations] : [],
  ).find((entry) => ts.isIdentifier(entry.name) && entry.name.text === "manifest");
  let value = binding?.initializer;
  while (value && (ts.isAsExpression(value) || ts.isSatisfiesExpression(value) || ts.isParenthesizedExpression(value))) {
    value = value.expression;
  }
  if (!value || !ts.isObjectLiteralExpression(value)
    || value.properties.some((property) => !ts.isPropertyAssignment(property)
      || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)))) {
    throw new Error(`Capability ${directory} must export a manifest object with literal property names`);
  }

  const literal = (name) => {
    const matches = value.properties.filter((property) => property.name.text === name);
    const initializer = matches[0]?.initializer;
    if (matches.length !== 1 || !initializer || !ts.isStringLiteral(initializer)) {
      throw new Error(`Capability ${directory} must declare a literal ${name}`);
    }
    return initializer.text;
  };
  const slug = literal("slug");
  const release = literal("release");
  const status = literal("reviewStatus");
  if (slug !== directory || !["dark", "enabled"].includes(release)
    || !["draft", "held", "published", "withdrawn"].includes(status)
    || release === "enabled" && status !== "published") {
    throw new Error(`Invalid release settings in capability ${directory}`);
  }
  return { release, status };
}

export async function generateCapabilityIndex(features = root, preview = false) {
  const output = new URL("_shell/generated-index.ts", features);
  const stateOutput = new URL("_shell/generated-state.ts", features);
  const folders = (await readdir(features, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^[a-z\d]+(?:-[a-z\d]+)*$/.test(entry.name))
    .map((entry) => entry.name).sort();
  const imports = ['import type { CapabilityRegistration } from "./catalogue";'];
  const stateImports = [
    'import type { HouseholdFitter } from "../../contracts/household-fit";',
    'import type { MemberSchema } from "../../lib/member/types";',
  ];
  const entries = [];
  const readers = [];
  const fits = [];
  // Core member slices are always on: they belong to the member home, not to a capability. Owner: Team 3 Household.
  for (const [slice, name, from] of CORE_SLICES) {
    if (folders.includes(slice)) throw new Error(`Capability ${slice} clashes with a core member slice`);
    if (!stateImports.some((line) => line.includes(`{ ${name} }`))) stateImports.push(`import { ${name} } from "${from}";`);
    readers.push(`  "${slice}": ${name},`);
  }

  for (const directory of folders) {
    const manifest = await readIfPresent(new URL(`${directory}/manifest.ts`, features));
    if (manifest === null) continue;
    const { release, status } = labels(manifest, directory);
    if (!(status === "published" && release === "enabled" || preview && (status === "draft" || status === "published"))) continue;

    const index = entries.length;
    imports.push(`import { manifest as manifest${index} } from "../${directory}/manifest";`);
    const screen = await readIfPresent(new URL(`${directory}/ui/index.tsx`, features)) !== null;
    if (screen) imports.push(`import Screen${index} from "../${directory}/ui";`);
    entries.push(`  { directory: "${directory}", manifest: manifest${index}${screen ? `, Screen: Screen${index}` : ""} },`);
    if (await readIfPresent(new URL(`${directory}/state.ts`, features)) !== null) {
      stateImports.push(`import { readSlice as readSlice${index} } from "../${directory}/state";`);
      readers.push(`  "${directory}": readSlice${index},`);
    }
    if (await readIfPresent(new URL(`${directory}/household.ts`, features)) !== null) {
      stateImports.push(`import { householdFit as householdFit${index} } from "../${directory}/household";`);
      fits.push(`  householdFit${index},`);
    }
  }

  const generated = `// Generated by features/_shell/generate-index.mjs.\n${imports.join("\n")}\n\nexport const registrations: readonly CapabilityRegistration[] = [\n${entries.join("\n")}\n];\n`;
  if (await readIfPresent(output) !== generated) await writeFile(output, generated, "utf8");
  const generatedState = `// Generated by features/_shell/generate-index.mjs.\n${stateImports.join("\n")}\n\nexport const sliceReaders: NonNullable<MemberSchema["sliceReaders"]> = {\n${readers.join("\n")}\n};\n\nexport const householdFits: readonly HouseholdFitter[] = [\n${fits.join("\n")}\n];\n`;
  if (await readIfPresent(stateOutput) !== generatedState) await writeFile(stateOutput, generatedState, "utf8");
  return fileURLToPath(output);
}
