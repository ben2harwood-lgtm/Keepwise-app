import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CHECKER_FILES } from "./guide-check-dates-approval.mjs";

/**
 * The fingerprint of the guide check-date checker (Astra roll-65 Q01, J01-3): sha256 over each file in CHECKER_FILES,
 * in order, with its path and length, so the approval record can name the exact checker Astra passed. Node only (the
 * build and the tests); the site never needs it. `read` gives a file's text by its path from the repository root,
 * from the working tree by default, or from a commit (git show <commit>:<path>).
 * @param {(file: string) => string} [read]
 * @returns {string}
 */
export function checkerFingerprint(read = (file) => readFileSync(path.join(process.cwd(), file), "utf8")) {
  const hash = createHash("sha256");
  for (const file of CHECKER_FILES) {
    const text = read(file);
    hash.update(`${file}\n${Buffer.byteLength(text, "utf8")}\n`);
    hash.update(text);
  }
  return hash.digest("hex");
}
