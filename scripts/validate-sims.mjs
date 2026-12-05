#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkSimulationGraph } from "../features/academy/sim/logic/graph.mjs";

const simulationsDir = fileURLToPath(new URL("../content/academy/sims/", import.meta.url));

function authoredFiles() {
  try {
    return readdirSync(simulationsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => join(simulationsDir, entry.name))
      .sort();
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

function main(args) {
  const paths = args.length > 0 ? args.map((path) => resolve(path)) : authoredFiles();
  if (paths.length === 0) {
    console.log("No authored simulation JSON files found in content/academy/sims.");
    return;
  }

  let failed = 0;
  for (const path of paths) {
    let errors;
    try {
      const checked = checkSimulationGraph(JSON.parse(readFileSync(path, "utf8")));
      errors = checked.ok ? [] : checked.errors;
    } catch (error) {
      errors = [error instanceof Error ? error.message : String(error)];
    }
    if (errors.length === 0) continue;
    failed++;
    for (const error of errors) console.error(`${relative(process.cwd(), path)}: ${error}`);
  }

  console.log(`${paths.length - failed}/${paths.length} simulation graph(s) passed.`);
  if (failed > 0) process.exitCode = 1;
}

main(process.argv.slice(2));
