/**
 * Deletes one account after its owner asked by email and Ben approved it in writing. Steps to follow first: docs/launch/SUPPORT_DRILL.md.
 *   node scripts/delete-account.mjs
 * Run it in a terminal on your own computer that isn't being recorded or shared. It asks for everything, so nothing goes in
 * the command or its history. Never put a setting in the command, a file or chat. Keys don't show as you paste them. The
 * address does, so close the window afterwards. It writes no file and keeps no record. Write down the reference it gives.
 */
import { Module } from "node:module";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Writable } from "node:stream";
import { build } from "esbuild";

const fail = (message) => { console.error(message); process.exit(1); };
if (process.argv.length > 2) fail("Don't put anything after the command. It asks for the address. If you typed an address or a key, delete that line from your terminal's history.");
if (!process.stdin.isTTY || !process.stdout.isTTY) fail("Run this in a terminal, so a person answers each question.");

// The website's own deletion code, put together in memory so the two can never differ.
const entry = fileURLToPath(new URL("./delete-account/run.ts", import.meta.url));
const { outputFiles: [bundle] } = await build({ entryPoints: [entry], bundle: true, packages: "external", platform: "node",
  format: "cjs", write: false, logLevel: "error" });
const loaded = new Module(entry);
loaded.paths = Module._nodeModulePaths(dirname(entry));
loaded._compile(bundle.text, entry.replace(/ts$/, "cjs"));
const { readSettings, runDeletion } = loaded.exports;

/** A new reader for each question, thrown away after it. A shared one keeps cleared text, and Ctrl+Y could bring a key back. */
const question = (text, secret) => new Promise((resolve, reject) => {
  const nowhere = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const reader = createInterface({ input: process.stdin, output: secret ? nowhere : process.stdout, terminal: true, historySize: 0 });
  // Only now, with the reader listening. Until then the terminal itself shows whatever is pasted, so a quick paste would be seen.
  if (secret) process.stdout.write(text);
  reader.on("close", () => { process.stdout.write(secret ? "\n" : ""); reject(new Error("closed")); });
  reader.question(secret ? "" : text, (answer) => { resolve(answer); reader.close(); });
});
const talk = { say: (line) => console.log(line), ask: (text) => question(text, false), secret: (text) => question(text, true) };
const result = await readSettings(talk) ? await runDeletion(talk) : "stopped";
console.log("\nClose this window when you've finished with it.");
process.exit(["deleted", "prepared", "withdrawn", "held"].includes(result) ? 0 : 1);
