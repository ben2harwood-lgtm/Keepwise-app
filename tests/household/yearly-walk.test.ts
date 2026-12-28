/** Runs the check-in's browser walk (yearly-browser.mjs) with the other tests, on any machine that has Chrome. */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { expect, it } from "vitest";

const chrome = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, process.env.CHROME_PATH, "/usr/bin/google-chrome", "/opt/pw-browsers/chromium"]
  .find((path) => path && existsSync(path));

it.skipIf(!chrome)("the family check-in works in a real browser: saving, two windows, finishing and signing out", () => {
  const out = execFileSync(process.execPath, ["tests/household/yearly-browser.mjs"],
    { env: { ...process.env, PLAYWRIGHT_CHROMIUM_EXECUTABLE: chrome, ONE_SIZE: "1" }, encoding: "utf8" });
  expect(out).toContain("yearly check-in ok at 375 light");
}, 180_000);
