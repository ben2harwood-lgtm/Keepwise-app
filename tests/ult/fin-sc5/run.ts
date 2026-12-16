import { readFileSync } from "node:fs";
import { candidateHash, evaluate } from "./evaluate";

const args = process.argv.slice(2);
try {
  if (args.length === 1 && args[0] === "fingerprint") {
    console.log(candidateHash());
  } else {
    const [command, path, ledger, packHash, targetHash] = args;
    if (command !== "evaluate" || args.length !== 5 || !path) throw new Error();
    console.log(JSON.stringify(evaluate({ readPack: () => readFileSync(path), ledger, packHash, targetHash })));
  }
} catch {
  console.error("Evaluation withheld");
  process.exitCode = 1;
}
