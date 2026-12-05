import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { authoringFolders, compiledContentPath } from "../../content/_schema/paths.mjs";
import { compileCatalogue, filesUnder, writeCatalogue } from "./compile";
import { draftMarker, fixtureFolder, paidMarker, writeFixture } from "./fixture";
import { writeRuntimeCourses } from "./legacy-courses";

function validateImports(root: string) {
  function checkSpecifier(specifier: string, file: string) {
    const target = specifier.startsWith("@/")
      ? resolve(root, specifier.slice(2))
      : resolve(dirname(file), specifier);
    const name = relative(root, target);
    if (authoringFolders.some((folder) => name === folder || name.startsWith(`${folder}/`)) ||
      name === compiledContentPath || name === compiledContentPath.slice(0, -4)) {
      throw new Error(`Import content through the server loader: ${relative(root, file)}`);
    }
  }

  const runtime = ["app", "components", "features", "lib", "contracts"];
  for (const file of runtime.flatMap((folder) => filesUnder(join(root, folder)))) {
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);
    function visit(node: ts.Node) {
      let target;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        target = node.moduleSpecifier;
      } else if (ts.isExternalModuleReference(node)) {
        target = node.expression;
      } else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
        target = node.arguments[0];
      }
      if (target && (ts.isStringLiteral(target) || ts.isNoSubstitutionTemplateLiteral(target))) {
        checkSpecifier(target.text, file);
      } else if (target && ts.isTemplateExpression(target)) {
        checkSpecifier(target.head.text, file);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}

function checkBundle(root: string) {
  const worker = join(root, ".open-next/worker.js");
  readFileSync(worker);
  const artifact = readFileSync(join(root, compiledContentPath));
  if (!artifact.includes(paidMarker) || artifact.includes(draftMarker)) {
    throw new Error("Expected only the membership control in the compiled catalogue");
  }
  const server = join(root, ".open-next/server-functions");
  const workerUpload = join(root, ".wrangler/dry-run");
  const staticRoots = [".next/static", ".open-next/assets", "public"].map((path) => join(root, path));
  let privateCopies = 0;
  let uploadedCopies = 0;
  for (const file of [".next/server", ".open-next", ".wrangler/dry-run", "public"].flatMap((dir) => filesUnder(join(root, dir)))) {
    if (file.includes(fixtureFolder)) throw new Error(`An authoring fixture was traced: ${relative(root, file)}`);
    const bytes = readFileSync(file);
    if (bytes.includes(draftMarker)) throw new Error(`Draft content was bundled: ${relative(root, file)}`);
    if (bytes.includes(paidMarker)) {
      const staticResponse = /\.(?:html|rsc|body|meta)$/.test(file);
      if (staticResponse || staticRoots.some((dir) => file.startsWith(dir + "/"))) {
        throw new Error(`Membership content became a public asset: ${relative(root, file)}`);
      }
      if (file.startsWith(server + "/")) privateCopies++;
      if (file.startsWith(workerUpload + "/")) uploadedCopies++;
    }
  }
  for (const file of filesUnder(join(root, ".next/static"))) {
    const bytes = readFileSync(file);
    if (bytes.includes(draftMarker) || bytes.includes(paidMarker)) {
      throw new Error(`Restricted content became a client asset: ${relative(root, file)}`);
    }
  }
  if (!privateCopies || !uploadedCopies) throw new Error("Membership catalogue is missing from the Worker code bundle");
  console.log(`Compiled membership catalogue: ${artifact.length} bytes. Drafts absent and membership control server-only.`);
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const today = new Date().toISOString().slice(0, 10);
switch (process.argv[2]) {
  case "--write-bundle-fixture":
    if (process.env.CI !== "true") throw new Error("Bundle fixtures belong in a disposable CI workspace");
    console.log(`Wrote 90 draft lessons, 48 draft simulations and 36 draft missions (${writeFixture(root, today, true)} bytes)`);
    break;
  case "--check-bundle":
    checkBundle(root);
    break;
  case "--compile":
  case undefined: {
    validateImports(root);
    const catalogue = compileCatalogue(root, today);
    if (process.argv[2] === "--compile") {
      writeCatalogue(root, catalogue);
      writeRuntimeCourses(root);
    }
    console.log(`Content records valid (${catalogue.academy.length} current academy records, ${catalogue.sources.length} linked sources)`);
    break;
  }
  default:
    throw new Error("Unknown content validator option");
}
