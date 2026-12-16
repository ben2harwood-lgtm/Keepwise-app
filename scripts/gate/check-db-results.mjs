import { globSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

// Keep the audited suites mandatory even if a file is removed. Include new suites automatically.
const required = [
  "household-access", "inactive-retention", "local-stack", "notices", "retention-cover",
  "subscriptions", "sync-client", "sync-flow", "sync",
].map(name => `tests-db/${name}.test.ts`);

// Vitest can report success with skipped or todo cases.
export function checkDbResults(report) {
  if (report.success !== true) throw new Error("Database run failed");
  const missing = new Set([...required, ...globSync("tests-db/**/*.test.ts")]);
  for (const file of report.testResults) {
    const path = relative(process.cwd(), file.name);
    if (file.status !== "passed") throw new Error(`Database suite failed: ${path}`);
    if (!file.assertionResults.length) throw new Error(`Empty database suite: ${path}`);
    for (const test of file.assertionResults) {
      if (test.status !== "passed") throw new Error(`${path} — ${test.fullName} (${test.status})`);
    }
    missing.delete(path);
  }
  if (missing.size) throw new Error(`Missing database suites: ${[...missing].join(", ")}`);
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  checkDbResults(JSON.parse(readFileSync(process.argv[2], "utf8")));
}
