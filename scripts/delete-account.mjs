/**
 * Deletes one account after its owner asked by email. Steps to follow first: docs/launch/SUPPORT_DRILL.md.
 *   node scripts/delete-account.mjs
 * Run it in a terminal on your own computer. It asks for the address, so nothing about the person goes in the command
 * or its history. Needs, in this shell only and never in a file or in chat, the same settings as the website: SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY, ERASURE_RECEIPT_SECRET and BILLING_MODE. If they left a checkout unfinished it also needs
 * APP_URL, STRIPE_SECRET_KEY and the other billing settings.
 * It writes no file and keeps no record. Note the reference it gives.
 */
import { Module } from "node:module";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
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

const terminal = createInterface({ input: process.stdin, output: process.stdout });
let waiting = false;
// Every question comes before the first change, so closing the terminal at one ends it with nothing done.
terminal.on("close", () => { if (waiting) { console.log("\nStopped. Nothing was deleted."); process.exit(1); } });
const ask = async (question) => {
  waiting = true;
  try { return await terminal.question(question); } finally { waiting = false; }
};
const result = await runDeletion({ say: (line) => console.log(line), ask });
terminal.close();
process.exit(result === "deleted" ? 0 : 1);
