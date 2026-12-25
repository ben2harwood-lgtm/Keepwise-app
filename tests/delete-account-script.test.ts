/** The command itself (scripts/delete-account.mjs). What it does is tested on a real database in tests-db/delete-account.test.ts. */
import { expect, it } from "vitest";
import { spawnSync } from "node:child_process";

const run = (args: string[], input = "") => spawnSync(process.execPath, ["scripts/delete-account.mjs", ...args], { input, encoding: "utf8" });

it("never takes the address from the command line, where it would stay in the history", () => {
  const { status, stderr } = run(["someone@example.test"]);
  expect(status).toBe(1); expect(stderr).toContain("It asks for the address"); expect(stderr).not.toContain("someone@example.test");
});
it("runs only when a person can answer", () => {
  const { status, stdout, stderr } = run([], "someone@example.test\n1\nsomeone@example.test\n");
  expect(status).toBe(1); expect(stderr).toContain("Run this in a terminal"); expect(stdout).toBe("");
});
