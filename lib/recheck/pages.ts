/** KW-RECHECK (server): the source watcher's open rechecks as page links for the bundle. Public content only. */
import { getGuide } from "../guides";
import { getRechecks, type Recheck } from "../trust/rechecks";
import type { ChangedPage } from "./bundle";

export function changedPages(rechecks: readonly Recheck[] = getRechecks()): ChangedPage[] {
  const out: ChangedPage[] = [];
  for (const r of rechecks) {
    for (const path of r.pages) {
      const slug = /^\/guides\/([a-z0-9-]+)$/.exec(path)?.[1];
      const guide = slug ? getGuide(slug) : undefined;
      // Only published guides: other pages may be closed in this release.
      if (guide) out.push({ path, title: guide.title, raisedOn: r.raisedOn.slice(0, 10) });
    }
  }
  return out;
}
