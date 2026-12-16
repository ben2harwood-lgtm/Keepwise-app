import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getGuides } from "../../lib/guides";
import { pwaEnabled } from "../../lib/pwa/config";
import { isFreeSiteOnly } from "../../lib/release";

// Compile the same public slugs as /guides/[slug] into the standalone worker.
export const dynamic = "force-static";

export function GET() {
  const config = pwaEnabled() ? {
    guides: ["/guides", ...getGuides().map(({ slug }) => "/guides/" + slug)],
    household: !isFreeSiteOnly(),
  } : null;
  const worker = readFileSync(join(process.cwd(), "lib/pwa/worker.js"), "utf8");
  return new Response(`const config = ${JSON.stringify(config)};\n${worker}`, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
