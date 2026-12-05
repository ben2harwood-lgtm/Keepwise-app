import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);

export function runContentCommand(args) {
  execFileSync(process.execPath, [
    require.resolve("vite-node/vite-node.mjs"),
    "--script",
    fileURLToPath(new URL("./content/run.ts", import.meta.url)),
    ...args,
  ], { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit" });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runContentCommand(process.argv.slice(2));
}
