import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { getGuides } from "../../lib/guides";
import { appOfflineEnabled } from "../../lib/pwa/app-offline";
import { APP_OFFLINE_PAGES, pwaEnabled } from "../../lib/pwa/config";
import { isFreeSiteOnly, servedPath } from "../../lib/release";
import { guideNeedsWarning } from "../../lib/safety/watched-device";
// lib/pwa/worker.js, written at build time by scripts/generate-mdx.mjs: a Worker has no file system.
import workerSource from "../../lib/pwa/worker-source.generated.json";

// Compile the same public slugs as /guides/[slug] into the standalone worker. Guides that warn about a checked device are
// left out: a kept copy would show somebody checking the device that the page was opened, whatever happens to the history.
export const dynamic = "force-static";

export function GET() {
  const web = pwaEnabled();
  const app = appOfflineEnabled() ? APP_OFFLINE_PAGES.filter(path => servedPath(path)) : [];
  const config = web || app.length ? {
    // A6: published course sessions and their paper versions. The app asks for the current and next only.
    course: web ? COURSE_SESSIONS.flatMap(({ href }) => href && servedPath(href) ? [href, href + "/paper"] : []) : [],
    guides: web ? ["/guides", ...getGuides().filter(({ slug }) => !guideNeedsWarning(slug)).map(({ slug }) => "/guides/" + slug)] : [],
    household: !isFreeSiteOnly(),
    app,
  } : null;
  return new Response(`const config = ${JSON.stringify(config)};\n${workerSource.source}`, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
