#!/usr/bin/env node
/**
 * 10/10 gate: which public routes a change touches.
 *
 * A route is touched when a changed file is its page, one of its layouts, or anything those import (followed through
 * TypeScript's own module resolution, so "@/components/..." works, plus CSS imports). Files read at run time rather
 * than imported (content, data, config) touch every route; see "allRoutesWhenChanged" in config.json.
 *
 *   node scripts/gate/routes.mjs --base origin/ultimate   # routes touched since the merge base
 *   node scripts/gate/routes.mjs --all                    # every gated route
 * Prints JSON: { routes, indirect, notYetGated: {route, why}[], dark: {route, why}[], missingSamples, reasons }
 * `indirect` routes were reached only through shared code (components, lib, styles, content), not their own folder.
 * The gate holds those to "no worse than the base branch" and every other route to the full bar.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { isLaunchPath } from "../../lib/launch.ts";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const CONFIG = JSON.parse(readFileSync(join(ROOT, "scripts/gate/config.json"), "utf8"));

const posix = (p) => p.split(sep).join("/");

/** "app/(group)/a/[slug]/page.tsx" -> "/a/[slug]"; null for private folders. */
export function routeFromPageFile(file) {
  const parts = posix(file).split("/").slice(1, -1);
  if (parts.some((p) => p.startsWith("_") || p.startsWith("@"))) return null;
  const segs = parts.filter((p) => !(p.startsWith("(") && p.endsWith(")")));
  return "/" + segs.join("/");
}

/** Shell-style glob ("**", "*") to RegExp. */
export function globToRe(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") { re += ".*"; i++; if (glob[i + 1] === "/") i++; }
    else if (c === "*") re += "[^/]*";
    else re += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

export function pageFiles(root = ROOT) {
  return walk(join(root, "app")).map((f) => posix(relative(root, f))).filter((f) => /\/page\.(tsx|ts|jsx|js|mdx)$/.test(f));
}

/** The page plus every layout/template/not-found above it. */
export function routeEntryFiles(pageFile, root = ROOT) {
  const files = [pageFile];
  let dir = dirname(pageFile);
  while (dir === "app" || dir.startsWith("app/")) {
    for (const name of ["layout", "template", "not-found", "error", "loading"]) {
      for (const ext of ["tsx", "ts", "jsx", "js"]) {
        const f = `${dir}/${name}.${ext}`;
        if (existsSync(join(root, f))) files.push(f);
      }
    }
    if (dir === "app") break;
    dir = dirname(dir);
  }
  return files;
}

const compilerOptions = new Map(); // By root, because "@/" paths resolve inside it.
function options(root) {
  if (!compilerOptions.has(root)) {
    const cfg = ts.readConfigFile(join(root, "tsconfig.json"), ts.sys.readFile);
    compilerOptions.set(root, ts.parseJsonConfigFileContent(cfg.config, ts.sys, root).options);
  }
  return compilerOptions.get(root);
}

/** Repo-relative files reachable by import from `entries` (node_modules excluded). */
export function importClosure(entries, root = ROOT, cache = new Map()) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.(tsx?|jsx?|mjs|cjs)$/.test(file)) continue;
    let deps = cache.get(file);
    if (!deps) {
      deps = [];
      const abs = join(root, file);
      const info = ts.preProcessFile(readFileSync(abs, "utf8"), true, true);
      for (const { fileName: spec } of info.importedFiles) {
        let target;
        if (/\.(css|scss|json)$/.test(spec) && spec.startsWith(".")) target = resolve(dirname(abs), spec);
        else if (/\.(css|scss)$/.test(spec) && spec.startsWith("@/")) target = join(root, spec.slice(2));
        else {
          const r = ts.resolveModuleName(spec, abs, options(root), ts.sys).resolvedModule;
          if (r && !r.isExternalLibraryImport) target = r.resolvedFileName;
        }
        if (target && existsSync(target)) {
          const rel = posix(relative(root, target));
          if (!rel.startsWith("..") && !rel.includes("node_modules/")) deps.push(rel);
        }
      }
      cache.set(file, deps);
    }
    stack.push(...deps);
  }
  return seen;
}

export function changedFiles(base, root = ROOT) {
  const out = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { cwd: root, encoding: "utf8" });
  return out.split("\n").map((s) => s.trim()).filter(Boolean);
}

/** A config key matches the route and what sits below it; a key ending in / matches only what sits below it. */
const under = (key, route) => (key.endsWith("/") ? route.startsWith(key) : route === key || route.startsWith(`${key}/`));

/** The `darkRoutes` key a route falls under, if any. */
export function darkRouteFor(route, config = CONFIG) {
  return Object.keys(config.darkRoutes ?? {}).find((key) => !key.startsWith("$") && under(key, route));
}

/**
 * `darkRoutes` lists pages built dark behind a default-off flag, so they answer 404 even in the gate's LAUNCH_ALL=1
 * build. Each needs a reason, and none may be on the launch list (lib/launch.ts): a released page is checked in full.
 */
export function darkRouteErrors(config = CONFIG, launched = isLaunchPath) {
  const errors = [];
  for (const [key, why] of Object.entries(config.darkRoutes ?? {})) {
    if (key.startsWith("$")) continue;
    if (typeof why !== "string" || !why.trim()) errors.push(`darkRoutes ${key}: give a reason (which flag keeps it dark)`);
    if (launched(key.replace(/(.)\/$/, "$1"))) errors.push(`darkRoutes ${key}: on the launch list (lib/launch.ts), so it is released; remove it from darkRoutes`);
  }
  return errors;
}

/** @param {string[] | "all"} changed */
export function affectedRoutes(changed, root = ROOT, config = CONFIG) {
  const pages = pageFiles(root).map((file) => ({ file, route: routeFromPageFile(file) })).filter((p) => p.route);
  const globals = config.allRoutesWhenChanged.map(globToRe);
  const everything = changed === "all" || changed.some((f) => globals.some((re) => re.test(f)));
  const changedSet = new Set(changed === "all" ? [] : changed);
  const cache = new Map();
  const reasons = {};
  const touched = [];
  const direct = new Set();
  for (const p of pages) {
    if (everything) { touched.push(p.route); reasons[p.route] = changed === "all" ? "all routes requested" : "a site-wide file changed"; continue; }
    const closure = importClosure(routeEntryFiles(p.file, root), root, cache);
    const hit = [...closure].find((f) => changedSet.has(f));
    if (hit) {
      touched.push(p.route);
      reasons[p.route] = hit;
      // Direct: the change sits in the page's own folder. Anything else (shared components, styles, lib) is indirect.
      const shared = (f) => /\/(layout|template|not-found|error|loading)\.[jt]sx?$|\.css$/.test(f);
      if ([...changedSet].some((f) => dirname(f) === dirname(p.file) && !shared(f))) direct.add(p.route);
    }
  }
  const notYetGated = [];
  const missingSamples = [];
  const routes = [];
  const indirect = [];
  for (const route of [...new Set(touched)].sort()) {
    const skip = Object.keys(config.notYetGated).find((key) => under(key, route));
    if (skip) { notYetGated.push({ route, why: config.notYetGated[skip] }); continue; }
    if (route.includes("[")) {
      const samples = config.dynamicSamples[route];
      if (!samples?.length) missingSamples.push(route);
      else { routes.push(...samples); if (!direct.has(route)) indirect.push(...samples); }
    } else { routes.push(route); if (!direct.has(route)) indirect.push(route); }
  }
  // A change to the gate itself: check a few pages, member ones included, so the gate proves it still runs.
  const self = config.gateSelfCheck;
  if (changed !== "all" && self && changed.some((f) => self.files.map(globToRe).some((re) => re.test(f)))) {
    for (const route of self.routes) {
      if (!routes.includes(route)) { routes.push(route); indirect.push(route); reasons[route] ??= "the gate itself changed"; }
    }
  }
  // Dark routes stay in `routes`: the browser check requires them to answer 404 (browser.mjs statusProblems).
  const dark = [...new Set(routes)].filter((route) => darkRouteFor(route, config))
    .map((route) => ({ route, why: config.darkRoutes[darkRouteFor(route, config)] }));
  // "all" (the nightly run, or run by hand) holds every route to the full bar, so the report shows the real gap.
  return { routes: [...new Set(routes)], indirect: changed === "all" ? [] : [...new Set(indirect)], notYetGated, dark, missingSamples, reasons };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const baseIdx = args.indexOf("--base");
  const changed = args.includes("--all") || baseIdx < 0 ? "all" : changedFiles(args[baseIdx + 1]);
  const result = affectedRoutes(changed);
  process.stdout.write(JSON.stringify({ changed: changed === "all" ? "all" : changed, ...result }, null, 2) + "\n");
}
