/**
 * Takes OpenNext's open image handler out of the built worker (image-handler.mjs says why). It always runs, with no test of how it
 * was started, because a build that skipped it without a word would go live with the fault. It stops the build if it can't.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { closeImageFetch } from "./image-handler.mjs";

const file = process.argv[2] ?? new URL("../../.open-next/worker.js", import.meta.url);
writeFileSync(file, closeImageFetch(readFileSync(file, "utf8")));
if (readFileSync(file, "utf8").includes("handleCdnCgiImageRequest")) throw new Error("The image handler is still in the built worker.");
console.log("Took the open image handler out of the built worker.");
