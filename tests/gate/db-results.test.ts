import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { checkDbResults } from "../../scripts/gate/check-db-results.mjs";

function passingReport() {
  const files = readdirSync("tests-db", { recursive: true, encoding: "utf8" })
    .filter(name => name.endsWith(".test.ts"));
  return {
    success: true,
    testResults: files.map(name => ({
      name: resolve("tests-db", name),
      status: "passed",
      assertionResults: [{ fullName: "example", status: "passed" }],
    })),
  };
}

it("accepts a complete passing database run", () => {
  expect(() => checkDbResults(passingReport())).not.toThrow();
});

it("rejects a missing suite even when the remaining suites pass", () => {
  const report = passingReport();
  report.testResults = report.testResults.filter(file => !file.name.endsWith("/subscriptions.test.ts"));
  expect(() => checkDbResults(report)).toThrow(/subscriptions\.test\.ts/);
});

it("rejects an empty suite", () => {
  const report = passingReport();
  report.testResults[0].assertionResults = [];
  expect(() => checkDbResults(report)).toThrow(/empty/i);
});

it.each(["skipped", "todo", "pending", "failed"])("rejects a %s case even in a green report", status => {
  const report = passingReport();
  report.testResults[0].assertionResults.push({ fullName: "critical case", status });
  expect(() => checkDbResults(report)).toThrow(/critical case/);
});
