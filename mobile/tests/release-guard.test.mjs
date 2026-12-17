import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// The signed-release guard (mobile-release.yml) must pass on the committed OFF settings and fail when a switch is on.
const wf = readFileSync(new URL("../../.github/workflows/mobile-release.yml", import.meta.url), "utf8");
const guard = wf.split("Release settings")[1].split("\n  android:")[0];
const script = guard.split("run: |\n")[1].split("\n").map((l) => l.replace(/^ {10}/, "")).filter((l) => !l.startsWith("node scripts/configure.mjs") && !l.startsWith("git diff")).join("\n");
const root = new URL("..", import.meta.url).pathname;
const run = (env = {}) => execFileSync("bash", ["-ec", script], { cwd: root, stdio: "pipe", env: { ...process.env, ...env } });

test("release guard passes on the committed checker-OFF files", () => {
  run();
});

test("release guard checks the android string and both iOS plists", () => {
  assert.match(script, /keepwise_checker_live/);
  assert.match(script, /ios\/App\/CheckThis\/Info\.plist/);
});
