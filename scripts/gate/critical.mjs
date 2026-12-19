// Check the actual Vitest JSON report. A skipped assertion can leave both the file and run green.
import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const required = [
  "tests/r0/free-site.test.tsx", "tests/release-links.test.tsx", "tests/child-routes.test.ts",
  "tests/account-export.test.ts", "tests/notices/schedule.test.ts", "tests/renewal-rehearsal.test.ts",
  "tests/gate/release-authority.test.ts", "tests/gate/critical.test.ts",
];

export function checkCritical(report, paths) {
  if (report.success !== true || !paths.length) throw new Error("Missing or unsuccessful critical run");
  const files = new Map(report.testResults.map(file => [file.name, file]));
  let passed = 0;
  const failures = [];
  for (const path of new Set(paths)) {
    const file = files.get(resolve(path));
    if (file?.status !== "passed" || !file.assertionResults?.length) {
      failures.push(path + ": missing, empty or failed");
      continue;
    }
    for (const test of file.assertionResults) {
      if (test.status === "passed") passed++;
      else failures.push(path + ": " + test.fullName + " (" + test.status + ")");
    }
  }
  if (failures.length) throw new Error(failures.join("\n"));
  return passed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , suite, report] = process.argv;
  const suites = {
    unit: [...required, ...globSync([
      "tests/*.test.{ts,tsx}",
      "tests/{gate,r0,claims,free-tools,notices,household,sync,trust,guides}/**/*.test.{ts,tsx}",
    ])],
    db: globSync("tests-db/**/*.test.ts"),
    release: ["tests/gate/exact-release.ts"],
  };
  if (!Object.hasOwn(suites, suite)) throw new Error("Expected unit, db or release");
  const passed = checkCritical(JSON.parse(readFileSync(report, "utf8")), suites[suite]);
  console.log(`${suite}: ${passed} critical tests passed, zero skipped`);
}
