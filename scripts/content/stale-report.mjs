#!/usr/bin/env node
// Use the same TypeScript runner as scripts/validate-content.mjs for the app's loaders.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
execFileSync(process.execPath, [
  require.resolve("vite-node/vite-node.mjs"), "--script",
  fileURLToPath(new URL("./editorial-calendar.ts", import.meta.url)),
  ...process.argv.slice(2),
], { cwd: fileURLToPath(new URL("../../", import.meta.url)), stdio: "inherit" });
