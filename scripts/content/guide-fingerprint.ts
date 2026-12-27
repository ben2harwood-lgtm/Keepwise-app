import fs from "node:fs";
import path from "node:path";
import { guideFingerprint } from "../../lib/trust/source-review";

/** Prints the `- Guide text:` line a source review needs for the guide as it is now (docs/content/source-reviews/README.md). */
const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) throw new Error("Give a guide slug");
const raw = fs.readFileSync(path.join(process.cwd(), "content", "guides", `${slug}.mdx`), "utf8");
console.log(`- Guide text: sha256 ${guideFingerprint(raw)}`);
