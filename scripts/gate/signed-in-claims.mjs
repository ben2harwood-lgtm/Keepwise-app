/**
 * Rendered claims for a signed-in member. rendered-claims.mjs walks the signed-out launch pages; this walks what a
 * paid member sees: every member page (config.json member) plus public pages built on each request, because those
 * can change with the session (/terms adds the membership terms). Run by tests/gate/exact-release.ts on the r1 build.
 */
import { affectedRoutes } from "./routes.mjs";
import { isLaunchPath } from "../../lib/launch.ts";
import { isMemberRoute } from "./browser.mjs";
import { checkPage, publicRoutes } from "./rendered-claims.mjs";

// Account deletion is served without being on the launch list (lib/launch.ts shouldServe).
const isServed = (path) => isLaunchPath(path) || path === "/account/delete";
const isMemberPage = (path) => isServed(path) && isMemberRoute(path) && !path.startsWith("/api/") && !path.includes(".");

/** Where the walk starts. Links on these pages lead to the rest of the library. */
export function signedInSeeds(prerendered) {
  const { routes } = affectedRoutes("all");
  return [...new Set([
    ...[...routes, ...Object.keys(prerendered)].filter(isMemberPage),
    ...publicRoutes(prerendered).filter((path) => !(path in prerendered)),
  ])];
}

/**
 * Checks every seed, then every member page they link to. `newPage` opens a page in a signed-in browser context.
 * `query` adds what a page needs to open (the receipt's purchase id). Returns the pages checked and the problems.
 */
export async function checkSignedIn({ newPage, base, seeds, claims, query = {}, workers = 4 }) {
  const seen = new Set(seeds);
  const queue = [...seeds];
  const problems = [];
  let busy = 0;
  async function visit(path) {
    const page = await newPage();
    try {
      problems.push(...await checkPage(page, base, path + (query[path] ?? ""), claims));
      const links = await page.locator("a[href]").evaluateAll((all) => all.map((a) => a.href));
      for (const href of links) {
        const url = new URL(href, base);
        const next = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
        if (url.origin !== new URL(base).origin || seen.has(next) || !isMemberPage(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    } catch (error) {
      problems.push(`${path}: ${error.message}`);
    } finally {
      await page.close();
    }
  }
  await Promise.all(Array.from({ length: workers }, async () => {
    // A page still loading can add more links, so an idle worker waits until every other worker is idle too.
    while (queue.length || busy) {
      const path = queue.shift();
      if (!path) { await new Promise((done) => setTimeout(done, 20)); continue; }
      busy++;
      try { await visit(path); } finally { busy--; }
    }
  }));
  return { pages: [...seen].sort(), problems: problems.map((problem) => `signed in, ${problem}`) };
}

/**
 * Some member pages serve their own copy to a signed-out visitor instead of redirecting (/account/delete, /library).
 * Checks those. A page that sends the visitor elsewhere has shown nothing of its own.
 */
export async function checkSignedOutMemberPages({ newPage, base, seeds, claims }) {
  const pages = [];
  const problems = [];
  for (const path of seeds.filter(isMemberPage)) {
    const page = await newPage();
    try {
      const found = await checkPage(page, base, path, claims);
      if (found.length === 1 && found[0].startsWith(`${path}: landed on `)) continue;
      pages.push(path);
      problems.push(...found);
    } catch (error) {
      problems.push(`${path}: ${error.message}`);
    } finally {
      await page.close();
    }
  }
  return { pages, problems: problems.map((problem) => `signed out, ${problem}`) };
}
