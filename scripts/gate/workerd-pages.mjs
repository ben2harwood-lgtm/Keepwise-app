/**
 * Member pages in workerd, the Cloudflare Worker runtime. The gates run pages under `next start` (Node), where a page
 * can read project files and build code from strings. A Worker can do neither: in December 2026 every member library
 * page answered 200 there with an error in place of its content. This opens the Worker bundle from a wrangler dry run
 * in Miniflare (the runtime `wrangler dev` uses), answers the sign-in and data provider from a stand-in, and contacts
 * nobody. Every account, address and key is made up.
 *
 *   npx wrangler deploy --dry-run --outdir .wrangler/dry-run
 *   node scripts/gate/workerd-pages.mjs [--worker .wrangler/dry-run/worker.js] [--report gate-out/workerd-pages.json]
 *   LAUNCH_ALL=1 node scripts/gate/workerd-pages.mjs   (on an all-routes build: every member page and tool)
 *
 * Three visitors open the member pages on the launch list (scripts/gate/config.json `member.routes`, the same pages the
 * gate's made-up member checks), every course, tool, practice and app guide page, every member tool (/library/x) the
 * build registered, and the member pages those link to. On a build that serves them (LAUNCH_ALL=1), they also open the
 * age-band, playbook and module pages and the conversation library:
 *  - a paid member: every page answers 200 with its own heading and, on a detail page, its own text;
 *  - a signed-in adult with no membership, and a signed-out visitor: whatever each page does (a redirect, the locked
 *    library, its own public copy, not found or an error), the whole response body, the RSC payload included, is
 *    searched, and it shows no member text and nobody's dashboard.
 * Member text means course, tool, practice and app guide wording plus the opening lines of every legacy library
 * article the Worker holds (age-band packs, playbooks, modules, conversations and the what's-changing note), both as
 * written and as the compiled body stores them (text runs split at markup).
 * Any page that errors fails, for every visitor: a 5xx, Next's error boundary, or an error in the Worker's log (a file
 * read, or code built from a string).
 * It also checks that no file anyone can fetch (the static assets and the prerendered page cache) holds any of that
 * member text, and that the held courses in courses.json are not in the Worker at all.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isLaunchPath, LAUNCH_PATHS } from "../../lib/launch.ts";
import { CONFIG } from "./routes.mjs";
import { correctCourse } from "../../lib/member/course-fixes.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const SITE = "https://keepwise.uk";
const SESSION_COOKIE = "kw_adult_session";
const SUBJECT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const EMAIL = "workerd-member@example.test";

export const isMemberRoute = (path) => CONFIG.member.routes.some((p) => path === p || path.startsWith(`${p}/`));
// Account deletion is served without being on the launch list. An all-routes build (LAUNCH_ALL=1) serves every page.
const launchAll = process.env.LAUNCH_ALL === "1";
const isServed = (path) => launchAll || isLaunchPath(path) || path === "/account/delete";
const isMemberPage = (path) => isServed(path) && isMemberRoute(path) && !path.startsWith("/api/") && !path.includes(".");

const json = (file) => JSON.parse(readFileSync(resolve(root, file), "utf8"));
const decode = (text) => text.replace(/<[^>]+>/g, "").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Markdown source line to the text a reader sees: no list, quote or heading marks, emphasis, code or link targets. */
function plainLine(line) {
  return decode(line.trim().replace(/^(?:[-*+]|\d+\.|>|#+)\s+/, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`|\*/g, ""));
}

/**
 * The member pages, each with the heading a member must see and, on every course, tool, practice, app guide, age-band,
 * playbook and conversations page, a line of member text that only a member may see. The data comes from the same files the Worker imports. Throws
 * when a detail page has no such line, so a page is never checked without one.
 */
export async function memberPages() {
  const pages = new Map();
  for (const path of LAUNCH_PATHS) if (isMemberPage(path)) pages.set(path, {});
  // Served off the list (lib/launch.ts shouldServe), and linked only once a household is saved.
  for (const path of ["/account/delete", "/library/household/sharing"]) pages.set(path, {});
  const add = (path, title, marker) => {
    if (typeof marker !== "string" || marker.length < 20) throw new Error(`No member text to look for on ${path}`);
    // The age-band, playbook and conversations pages are off the launch list: only an all-routes build serves them.
    if (isMemberPage(path) || !/^\/library\/(?:age|playbooks|conversations)\b/.test(path)) pages.set(path, { title, marker });
  };
  // With the corrections a parent sees (lib/member/course-fixes.ts), not the words as first prepared.
  for (const course of json("lib/member/data/courses.generated.json").map(correctCourse)) {
    add(`/library/courses/${course.id}`, course.title, course.lessons[0].understand[0]);
  }
  // A tool with fields shows its first question. The three without fields only held links, so their addresses now
  // redirect to the page each led to (app/library/tools/[slug]/page.tsx): they have no page of their own to open.
  for (const tool of json("lib/member/data/tools.json")) if (tool.fields) add(`/library/tools/${tool.id}`, tool.title, tool.fields[0].label);
  for (const talk of json("lib/member/data/conversations.json")) add(`/library/practice/${talk.id}`, talk.title, talk.choices[0].reply);
  for (const guide of json("lib/member/data/app-guides.json")) add(`/library/platforms/${guide.id}`, guide.title, guide.whatParentsCanChoose);
  // Member tools (/library/x/<slug>) this build registered: features/_shell/generated-index.ts, written by the build
  // for its release. An r1 build registers none (every tool is dark), so they are checked only on builds that serve them.
  for (const { slug, title, jobToBeDone } of registeredTools()) add(`/library/x/${slug}`, title, jobToBeDone);
  const docs = await legacyDocs();
  for (const doc of docs.filter(({ data }) => data.type === "platform")) add(`/library/platforms/${doc.data.slug}`, doc.data.title, proseLines(doc)[0]);
  // The age-band packs (/library/age/<band>), playbooks and modules (/library/playbooks/<slug>) and the conversation
  // library (/library/conversations). The age-band and conversations pages have their own headings.
  for (const doc of docs.filter(({ data }) => data.type === "ageband")) add(`/library/age/${doc.data.slug}`, undefined, proseLines(doc)[0]);
  for (const doc of docs.filter(({ data }) => ["playbook", "module"].includes(data.type))) {
    add(`/library/playbooks/${doc.data.slug}`, doc.data.title, proseLines(doc)[0]);
  }
  for (const doc of docs.filter(({ data }) => data.type === "conversation")) add("/library/conversations", undefined, proseLines(doc)[0]);

  return pages;
}

/** The member tools in this build's capability index, with the literal title and job each manifest declares. */
export function registeredTools() {
  const index = readFileSync(resolve(root, "features/_shell/generated-index.ts"), "utf8");
  return [...index.matchAll(/directory: "([a-z\d-]+)"/g)].map(([, slug]) => {
    const manifest = readFileSync(resolve(root, `features/${slug}/manifest.ts`), "utf8");
    const literal = (name) => {
      const found = manifest.match(new RegExp(`\\b${name}:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
      return found ? JSON.parse(`"${found[1]}"`) : undefined;
    };
    return { slug, title: literal("title"), jobToBeDone: literal("jobToBeDone") };
  });
}

/**
 * The family dashboard's approved wording (claims owned by KW-352, the dashboard and household screens, including PR
 * 384's tools). Approved lines are the ones the build shows. `surface` picks those for one page; without it, the lines
 * whose pages only a member sees (not the sharing page, which renders for everyone). Short fragments are left out.
 */
export function dashboardText(surface) {
  const { claims } = json("content/claims/register.json");
  return claims.filter((claim) => claim.owner?.startsWith("KW-352/") && claim.status === "approved")
    .filter((claim) => surface ? claim.surfaces.includes(surface)
      : claim.surfaces.every((path) => isMemberRoute(path) && path !== "/library/household/sharing"))
    .map((claim) => claim.wording.trim()).filter((text) => text.length >= 20);
}

/** The library MDX the Worker serves (lib/content.generated.mjs): the legacy library and the public guides. */
async function contentDocs() {
  const { default: content } = await import(pathToFileURL(resolve(root, "lib/content.generated.mjs")).href);
  return content;
}

/** The legacy library MDX the Worker serves, without the public guides. */
async function legacyDocs() {
  return (await contentDocs()).filter((doc) => !doc.file.startsWith("content/guides/"));
}

/** The prose lines of an MDX body, as a reader sees them (no tables, HTML or MDX imports), 40 characters or longer. */
function proseLines(doc) {
  return doc.body.split("\n").filter((text) => !/^\s*(?:\||<|import |export )/.test(text)).map(plainLine)
    .filter((text) => text.length >= 40);
}

/**
 * The text runs of an article's compiled body (lib/content.generated.mjs `mdx`, the element tree lib/mdx.ts renders),
 * 40 characters or longer. The tree splits a line wherever bold, a link or other markup starts, so a copy of the tree
 * alone holds few whole prose lines: these runs are how it is recognised.
 */
export function treeRuns(doc) {
  const runs = [];
  const visit = (node) => {
    if (typeof node === "string") { if (node.trim().length >= 40) runs.push(node.trim()); return; }
    for (const child of node.slice(1)) if (typeof child === "string" || Array.isArray(child)) visit(child);
  };
  visit(doc.mdx);
  return runs;
}

/**
 * Every line of member text a non-member must never see: each detail page's line, every tool question and answer
 * label (short generic answers such as "This week" are left out), every practice reply and "why" line, and the first
 * three prose lines and first three compiled text runs (treeRuns) that no public guide shares, of every legacy library article: app guides,
 * age-band packs, playbooks, modules, the conversation library and the what's-changing note (content/currency, which
 * no page renders today, but the Worker holds it).
 */
export async function memberText() {
  const text = new Set([...(await memberPages()).values()].map(({ marker }) => marker).filter(Boolean));
  // A run a public guide also has (a shared "Coming in May 2027" note) is public wording, not member text.
  const guides = (await contentDocs()).filter((doc) => doc.file.startsWith("content/guides/"));
  const guideRuns = new Set(guides.flatMap(treeRuns));
  const isPublic = (run) => guideRuns.has(run) || guides.some((doc) => doc.body.includes(run));
  for (const doc of await legacyDocs()) {
    const lines = proseLines(doc);
    const runs = treeRuns(doc).filter((run) => !isPublic(run));
    if (!lines.length || !runs.length) throw new Error(`No member text to look for in ${doc.file}`);
    for (const line of [...lines.slice(0, 3), ...runs.slice(0, 3)]) text.add(line);
  }
  for (const tool of json("lib/member/data/tools.json")) {
    for (const field of tool.fields ?? []) {
      for (const label of [field.label, ...(field.choices ?? []).map(([, choice]) => choice)]) if (label.length >= 16) text.add(label);
    }
  }
  for (const talk of json("lib/member/data/conversations.json")) {
    for (const choice of talk.choices) for (const line of [choice.reply, choice.why]) text.add(line);
  }
  return [...text];
}

/** Whether a page's HTML (or the RSC payload inside it) holds the text, as text, JSON or escaped HTML. */
const forms = (text) => [text, JSON.stringify(text).slice(1, -1), text.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;")];
const holds = (html, text) => forms(text).some((form) => html.includes(form)) || decode(html).includes(text);

/** A Worker in Miniflare whose only way out is the stand-in. `membership` decides what kws_access_window answers. */
async function startWorker({ worker, assets, logs }) {
  const require = createRequire(createRequire(resolve(root, "package.json")).resolve("wrangler/package.json"));
  const { Miniflare, convertV4MiniflareOptions, Response } = require("miniflare");
  const iso = (days) => new Date(Date.now() + days * 864e5).toISOString();
  let membership = true;
  const mf = new Miniflare(convertV4MiniflareOptions({ cf: false, handleStructuredLogs: ({ message }) => logs.push(message), workers: [{
    modules: true, scriptPath: worker, compatibilityDate: "2026-10-01",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    serviceBindings: { WORKER_SELF_REFERENCE: "keepwise" }, name: "keepwise",
    assets: { directory: assets, binding: "ASSETS", routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: false } },
    bindings: {
      ...(launchAll ? { LAUNCH_ALL: "1" } : { KEEPWISE_RELEASE: process.env.KEEPWISE_RELEASE ?? "r1" }),
      KEEPWISE_HOLDING: "off", APP_URL: SITE,
      SUPABASE_URL: "https://provider.example", SUPABASE_ANON_KEY: "made-up", SUPABASE_SERVICE_ROLE_KEY: "made-up",
    },
    outboundService: (request) => {
      const url = request.url;
      const one = (request.headers.get("accept") ?? "").includes("pgrst.object");
      if (url.includes("/auth/v1/user")) {
        return Response.json({ id: SUBJECT, aud: "authenticated", email: EMAIL, email_confirmed_at: iso(-9), is_anonymous: false });
      }
      if (url.includes("/rest/v1/users")) {
        const row = { id: USER, auth_subject: SUBJECT, email: EMAIL, is_admin: false };
        return Response.json(one ? row : [row]);
      }
      if (url.includes("kws_access_window")) {
        return Response.json(membership ? [{ access_starts: iso(-5), access_ends: iso(360), via_gift: false, subscription_ends: null }] : []);
      }
      return Response.json(one ? null : []);
    },
  }] }));
  return { mf, setMembership: (value) => { membership = value; } };
}

function sessionCookie() {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: SUBJECT, exp: now + 3600, iat: now - 60, amr: [{ method: "otp", timestamp: now - 60 }] };
  return `${SESSION_COOKIE}=e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.made-up`;
}

const ERROR_LOG = /error|not implemented|ENOENT|EvalError|Code generation/i;
// Next's redirect() and notFound() also travel as a digest; those start with NEXT_. Any other digest is an error.
const ERROR_PAGE = /data-dgst="(?!NEXT_)|\\?"digest\\?":\\?"(?!NEXT_)|\$RX\("[^"]*","(?!NEXT_)|Something went wrong|Application error/;

async function open(mf, logs, path, cookie) {
  logs.length = 0;
  const response = await mf.dispatchFetch(SITE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });
  const html = await response.text();
  const h1 = decode((html.match(/<h1[^>]*>(.*?)<\/h1>/s) ?? [])[1] ?? "");
  // A page that redirects or is not found after it starts streaming still answers 200.
  const redirect = response.headers.get("location") ?? html.match(/NEXT_REDIRECT;[a-z]+;([^;"\\]+);/)?.[1] ?? "";
  const notFound = /NEXT_HTTP_ERROR_FALLBACK;404/.test(html) || response.status === 404;
  const outcome = redirect ? `redirect to ${redirect.replace(SITE, "")}` : notFound ? "not found" : `${response.status}`;
  return {
    path, status: response.status, outcome, h1: redirect || notFound ? "" : h1, heading: h1, html,
    errors: [...new Set(logs.filter((line) => ERROR_LOG.test(line)).map((line) => line.split("\n")[0].slice(0, 200)))],
    errorPage: ERROR_PAGE.test(html),
  };
}

/** What a non-member's response gives away: member text or screen wording anywhere in its body, or a member heading. */
export function leaks(page, { markers, screens = [], titles = new Set() }) {
  const found = [];
  for (const marker of [...markers, ...screens]) if (holds(page.html, marker)) found.push(`shows member text: "${marker.slice(0, 60)}"`);
  if (titles.has(page.heading)) found.push(`shows a member page: "${page.heading}"`);
  if (page.heading === "Your family dashboard") found.push("shows the member dashboard");
  return found;
}

/** The stand-in has no purchases, so a receipt is not found, as for any purchase id that is not the member's. */
const MEMBER_NOT_FOUND = { "/account/receipt": true };

export const VISITORS = ["member", "adult without membership", "signed out"];

/** Opens every page as each visitor and returns { rows, problems }. */
export async function checkWorkerPages({ worker, assets }) {
  const pages = await memberPages();
  const markers = await memberText();
  // Screen wording ships in client code, so it is looked for in pages, not in the public files.
  const screens = [...dashboardText(), ...registeredTools().map(({ jobToBeDone }) => jobToBeDone).filter(Boolean)];
  // An all-routes build shows the older library hub at /library instead of the family dashboard.
  const dashboards = { ...(launchAll ? {} : { "/library": dashboardText("/library") }), "/library/household": dashboardText("/library/household") };
  const titles = new Set([...pages.entries()].filter(([path]) => /^\/library\/[^/]+\/[^/]+$/.test(path)).map(([, page]) => page.title));
  const logs = [];
  const { mf, setMembership } = await startWorker({ worker, assets, logs });
  const rows = [];
  const problems = [];
  try {
    for (const visitor of VISITORS) {
      setMembership(visitor === "member");
      const cookie = visitor === "signed out" ? null : sessionCookie();
      const queue = [...pages.keys()];
      const seen = new Set(queue);
      while (queue.length) {
        const path = queue.shift();
        const page = await open(mf, logs, path, cookie);
        const expected = pages.get(path) ?? {};
        const fail = (problem) => problems.push(`${visitor}, ${path}: ${problem}`);
        if (page.status >= 500) fail(`HTTP ${page.status}`);
        if (page.errorPage) fail("shows an error instead of its content");
        for (const line of page.errors) fail(`Worker logged: ${line}`);
        if (visitor === "member") {
          if (page.outcome !== "200" && !(path in MEMBER_NOT_FOUND)) fail(page.outcome);
          else if (!page.h1 && !(path in MEMBER_NOT_FOUND)) fail("no heading");
          if (expected.title && page.h1 !== decode(expected.title)) fail(`heading "${page.h1}", expected "${decode(expected.title)}"`);
          if (expected.marker && !holds(page.html, expected.marker)) fail(`its own text is missing: "${expected.marker.slice(0, 60)}"`);
          if (dashboards[path] && !dashboards[path].some((line) => holds(page.html, line))) fail("shows none of the dashboard's wording");
          // Follow links to member pages this list does not name (a household screen, a sharing page).
          for (const [, href] of page.html.matchAll(/href="(\/[^"#?]*)/g)) {
            const next = href.length > 1 ? href.replace(/\/+$/, "") : href;
            if (!seen.has(next) && isMemberPage(next) && seen.size < 400) { seen.add(next); queue.push(next); pages.set(next, {}); }
          }
        } else {
          // Every response, whatever it ends as: a page can stream member text and then redirect or end as not found,
          // and the RSC payload in the body counts too.
          for (const problem of leaks(page, { markers, screens, titles })) fail(problem);
        }
        rows.push({ visitor, path, outcome: page.outcome, h1: page.h1 });
      }
    }
  } finally {
    await mf.dispose();
  }
  return { rows, problems };
}

function* filesUnder(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const file = resolve(dir, entry);
    if (statSync(file).isDirectory()) yield* filesUnder(file);
    else yield file;
  }
}

/** Member text in a public file (`publicDirs`), or a held course in the Worker. Returns the problems. */
export async function checkPrivacy({ worker, publicDirs }) {
  const markers = await memberText();
  const problems = [];
  for (const dir of publicDirs) {
    for (const file of filesUnder(dir)) {
      const text = readFileSync(file, "utf8");
      const shown = markers.find((marker) => forms(marker).some((form) => text.includes(form)));
      if (shown) problems.push(`public file ${file.slice(root.length)} holds member text: "${shown.slice(0, 60)}"`);
    }
  }
  const available = new Set(json("lib/member/data/courses.generated.json").map((course) => course.id));
  const held = json("lib/member/data/courses.json").filter((course) => !available.has(course.id));
  const bundle = readFileSync(worker, "utf8");
  for (const course of held) {
    if ([course.id, course.title].some((text) => bundle.includes(text))) problems.push(`the Worker holds the held course ${course.id}`);
  }
  return { markers: markers.length, held: held.length, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
  const worker = resolve(arg("--worker", resolve(root, ".wrangler/dry-run/worker.js")));
  const assets = resolve(arg("--assets", resolve(root, ".open-next/assets")));
  const report = arg("--report");
  const { rows, problems } = await checkWorkerPages({ worker, assets });
  const privacy = await checkPrivacy({ worker, publicDirs: [assets, resolve(root, ".open-next/cache")] });
  problems.push(...privacy.problems);
  console.log(`Looked for ${privacy.markers} lines of member text in the public files and ${privacy.held} held course(s) in the Worker.`);
  if (report) {
    mkdirSync(dirname(resolve(report)), { recursive: true });
    writeFileSync(resolve(report), `${JSON.stringify({ rows, problems }, null, 2)}\n`);
  }
  for (const visitor of VISITORS) {
    const mine = rows.filter((row) => row.visitor === visitor);
    const answers = {};
    for (const row of mine) answers[row.outcome] = (answers[row.outcome] ?? 0) + 1;
    console.log(`${visitor}: ${mine.length} pages. ${Object.entries(answers).map(([k, n]) => `${n} × ${k}`).join(", ")}`);
  }
  if (problems.length) {
    console.error(`${problems.length} problems:\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log("Every member page shows its own content to a member and nothing of it to anyone else, with no errors.");
}
