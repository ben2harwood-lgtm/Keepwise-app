/**
 * Runs after `opennextjs-cloudflare build` (package.json build:cloudflare). OpenNext puts a handler for /cdn-cgi/image/ in
 * .open-next/worker.js for local development. It fetches any address in the path, before our middleware runs, and a
 * backslash in place of the second slash reaches it on Cloudflare too (CVE-2026-3125, GHSA-8rm5-jffr-9844). So strangers
 * could make the site fetch outside addresses. We don't use it: this takes it out, and stops the build if it can't.
 * Delete this once @opennextjs/cloudflare is 1.21.2 or later.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BLOCK = /[ \t]*if \(url\.pathname\.startsWith\("\/cdn-cgi\/image\/"\)\) \{\s*return handleCdnCgiImageRequest\(url, env\);\s*\}\n/;
const IMPORT = /import \{ handleCdnCgiImageRequest, handleImageRequest \} from/;

/** The worker without the handler. Throws if it isn't in the one shape we know, or if any of it is left. */
export function closeImageFetch(worker) {
  if (!BLOCK.test(worker) || !IMPORT.test(worker)) {
    throw new Error("The image handler in .open-next/worker.js has changed. Check that a stranger can't use it to fetch an address, then update scripts/cloudflare/close-image-fetch.mjs.");
  }
  const closed = worker.replace(BLOCK, "").replace(IMPORT, "import { handleImageRequest } from");
  if (closed.includes("handleCdnCgiImageRequest")) throw new Error("Part of the image handler is still in .open-next/worker.js.");
  return closed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL("../../.open-next/worker.js", import.meta.url));
  writeFileSync(file, closeImageFetch(readFileSync(file, "utf8")));
  console.log("Took the open image handler out of .open-next/worker.js.");
}
