/**
 * The gate scores Lighthouse SEO at 100, but search is held on purpose: /robots.txt disallows everything and only
 * free pages are ever proposed for indexing (app/robots.ts, app/sitemap.ts). Lighthouse's "is-crawlable" audit
 * then fails on every route. That one audit is skipped while the page or the site asks not to be crawled.
 * Every other audit and category still has to meet its threshold.
 */

/** True when a robots.txt body disallows the whole site for every crawler. */
export function disallowsEverything(robotsTxt) {
  let blocked = false;
  let agents = [];
  let sawRule = false;
  for (const raw of String(robotsTxt ?? "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") { if (sawRule) { agents = []; sawRule = false; } agents.push(value); continue; }
    sawRule = true;
    if (!agents.includes("*")) continue;
    if (key === "allow" && value) return false;
    if (key === "disallow" && value === "/") blocked = true;
  }
  return blocked;
}

/** Audits to leave out of a Lighthouse run. Only is-crawlable, and only when not being crawled is intended. */
export function skipAuditsFor({ noindex = false, robotsTxt = "" } = {}) {
  return noindex || disallowsEverything(robotsTxt) ? ["is-crawlable"] : [];
}
