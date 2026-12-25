/**
 * Deletes one account after its owner asked by email. Steps to follow first: docs/launch/SUPPORT_DRILL.md.
 *   node scripts/delete-account.mjs
 * Run it in a terminal on your own computer. It asks for the address and for the website's settings, so nothing goes in the
 * command or its history. Keys don't show as you paste them. Settings already in this shell aren't asked for again.
 * Never put them in a file or in chat. It writes no file and keeps no record. Note the reference it gives.
 */
import { Module } from "node:module";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { Writable } from "node:stream";
import { build } from "esbuild";

const fail = (message) => { console.error(message); process.exit(1); };
if (process.argv.length > 2) fail("Don't put anything after the command. It asks for the address.");
if (!process.stdin.isTTY || !process.stdout.isTTY) fail("Run this in a terminal, so a person answers each question.");

// The website's own deletion code, put together in memory so the two can never differ.
const entry = fileURLToPath(new URL("./delete-account/run.ts", import.meta.url));
const { outputFiles: [bundle] } = await build({ entryPoints: [entry], bundle: true, packages: "external", platform: "node",
  format: "cjs", write: false, logLevel: "error" });
const loaded = new Module(entry);
loaded.paths = Module._nodeModulePaths(dirname(entry));
loaded._compile(bundle.text, entry.replace(/ts$/, "cjs"));
const { runDeletion } = loaded.exports;

let hidden = false;
const screen = new Writable({ write(chunk, _, done) { if (!hidden) process.stdout.write(chunk); done(); } });
const terminal = createInterface({ input: process.stdin, output: screen, terminal: true, historySize: 0 });
let waiting = false;
// Every question comes before the first change, so closing the terminal at one ends it with nothing done.
terminal.on("close", () => { if (waiting) { console.log("\nStopped. Nothing was deleted."); process.exit(1); } });
const ask = async (question) => {
  waiting = true;
  try { return await terminal.question(question); } finally { waiting = false; }
};
async function setting(name, secret, note = "") {
  if (process.env[name]) return;
  process.stdout.write(secret ? `${name}${note} (won't show): ` : "");
  hidden = secret;
  const answer = (await ask(secret ? "" : `${name}${note}: `)).trim();
  hidden = false;
  if (secret) process.stdout.write("\n");
  if (answer) process.env[name] = answer;
}

console.log("Use the website's own settings.");
await setting("SUPABASE_URL", false);
await setting("SUPABASE_SERVICE_ROLE_KEY", true);
await setting("ERASURE_RECEIPT_SECRET", true);
await setting("BILLING_MODE", false, " (off, test or live)");
if (["test", "live"].includes(process.env.BILLING_MODE)) {
  console.log("The next four are needed only if they left a checkout unfinished. Press Enter to skip one.");
  await setting("APP_URL", false);
  await setting("STRIPE_SECRET_KEY", true);
  await setting("STRIPE_WEBHOOK_SECRET", true);
  await setting("STRIPE_PRICE_SYSTEM", false);
}
const result = await runDeletion({ say: (line) => console.log(line), ask });
terminal.close();
process.exit(result === "deleted" ? 0 : 1);
