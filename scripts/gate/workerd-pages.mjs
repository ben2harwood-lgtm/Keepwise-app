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
 * Member text means every lesson line of every available course, tool, practice and app guide wording, and every
 * prose line, table cell and compiled text run of every legacy library article the Worker holds (age-band packs,
 * playbooks, modules, conversations and the what's-changing note), both as written and as the compiled body stores
 * them (text runs split at markup). A line is public only when it is exactly, after normalising, a line a public guide
 * renders. Non-members' responses are searched as HTML, as the RSC payload a client navigation or prefetch asks for,
 * and (signed out) on every public page reachable from the home page. The member visitor goes first in the same
 * Worker, so anything a member's view could leave in a shared cache is in what the others are checked against.
 * Any page that errors fails, for every visitor: a 5xx, Next's error boundary, or an error in the Worker's log (a file
 * read, or code built from a string). Some pages must end a set way for non-members (NON_MEMBER_OUTCOMES), and the
 * three tools that only held links must redirect where they lead.
 * It also checks that no file anyone can fetch (the static assets and the prerendered page cache, each of which must
 * exist and hold files) holds any of that member text; that held material (the held courses in courses.json and the
 * content/ MDX the build does not serve) is in neither the Worker nor any public file nor any response; and that the
 * build's course list is exactly the courses courses.json makes available, lesson by lesson.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isLaunchPath, LAUNCH_PATHS } from "../../lib/launch.ts";
import { CONFIG } from "./routes.mjs";
import { contentTrace } from "../content/legacy-trace.mjs";
import { correctCourse } from "../../lib/member/course-fixes.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
// Not the real address: a build that hasn't passed the launch checks can't open that one (lib/holding.ts).
const SITE = "https://gate.example";
const SESSION_COOKIE = "kw_adult_session-" + "0".repeat(36);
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
 * Text as every comparison sees it: JSON escapes undone (twice, for the RSC payload's JSON inside a script string),
 * HTML entities decoded and whitespace collapsed. A line found in this form was in the page as text, as JSON or as
 * escaped HTML.
 */
export function normalise(text) {
  let out = text;
  for (let pass = 0; pass < 2; pass++) {
    out = out.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/\\[nrt]/g, " ").replace(/\\(["\\/'])/g, "$1");
  }
  return out.replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

const KEY = 16;
const matchers = new WeakMap();

/**
 * Finds every one of `lines` in a text, in one pass over the text whatever the number of lines: each line is indexed
 * by its first 16 characters (no marker is shorter), and confirmed in full where that prefix occurs.
 */
export function finder(lines) {
  if (matchers.has(lines)) return matchers.get(lines);
  const byKey = new Map();
  for (const line of new Set(lines.map(normalise))) {
    if (line.length < KEY) throw new Error(`Member text too short to look for: "${line}"`);
    const key = line.slice(0, KEY);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(line);
  }
  const find = (...texts) => {
    const found = new Set();
    for (const text of texts) {
      for (let i = 0; i + KEY <= text.length; i++) {
        const candidates = byKey.get(text.slice(i, i + KEY));
        if (candidates) for (const line of candidates) if (text.startsWith(line, i)) found.add(line);
      }
    }
    return [...found];
  };
  matchers.set(lines, find);
  return find;
}

/** A page's text as searched: the whole body, and the body with its tags taken out (a line split by markup). */
const pageTexts = (html) => [normalise(html), normalise(html.replace(/<[^>]+>/g, ""))];
/** The text a reader sees: no scripts (the RSC payload), no styles, no tags. */
const visibleText = (html) => normalise(html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, ""));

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
  for (const course of availableCourses().map(correctCourse)) {
    add(`/library/courses/${course.id}`, course.title, course.lessons[0].understand[0]);
  }
  // A tool with fields shows its first question. The three without fields only held links, so their addresses now
  // redirect to the page each led to (app/library/tools/[slug]/page.tsx): checkWorkerPages opens them as redirects.
  for (const tool of json("lib/member/data/tools.json")) if (tool.fields) add(`/library/tools/${tool.id}`, tool.title, tool.fields[0].label);
  // A practice page shows its openings at once; a reply only after one is chosen.
  for (const talk of json("lib/member/data/conversations.json")) add(`/library/practice/${talk.id}`, talk.title, talk.choices[0].opening);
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

/** The courses courses.json makes available (scripts/content/legacy-courses.ts: no `visibility`), worked out here. */
export function availableCourses(prepared = json("lib/member/data/courses.json")) {
  return prepared.filter((course) => course.visibility === undefined);
}

/** The held courses: in courses.json with a `visibility`. */
export function heldCourses(prepared = json("lib/member/data/courses.json")) {
  return prepared.filter((course) => course.visibility !== undefined);
}

/** Where a tool that only held links sends a member (lib/member/content.ts toolHref and existingToolRoutes). */
export function linkOnlyToolHref(tool) {
  return tool.id === "family-agreement" ? "/library/first-phone/pack" : tool.existingRoutes.at(-1);
}

/**
 * Differences between the course list the build made (courses.generated.json) and the one courses.json makes available,
 * by course id and by lesson, in order: a course left out by accident would otherwise pass as held.
 */
export function courseListProblems(prepared, generated) {
  const keys = (courses) => courses.flatMap((course) => [`course ${course.id}`,
    ...course.lessons.map((lesson, i) => `lesson ${course.id}:${i} "${lesson.title}"`)]);
  const want = keys(availableCourses(prepared));
  const have = keys(generated);
  const problems = [];
  for (const key of want) if (!have.includes(key)) problems.push(`the build's course list is missing ${key}`);
  for (const key of have) if (!want.includes(key)) problems.push(`the build's course list has ${key}, which courses.json does not make available`);
  if (!problems.length && want.join("\n") !== have.join("\n")) problems.push("the build's course list is in a different order from courses.json");
  return problems;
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

/**
 * The prose lines and table cells of an MDX body, as a reader sees them (no HTML or MDX imports), 40 characters or
 * longer.
 */
export function proseLines(doc) {
  return doc.body.split("\n").flatMap((text) => /^\s*\|/.test(text)
    ? text.split("|").filter((cell) => !/^\s*:?-+:?\s*$/.test(cell))
    : /^\s*(?:<|import |export )/.test(text) ? [] : [text]).map(plainLine).filter((text) => text.length >= 40);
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

/** The wording the public guides render: their prose lines and compiled text runs, normalised. */
export async function publicWording() {
  const guides = (await contentDocs()).filter((doc) => doc.file.startsWith("content/guides/"));
  return new Set(guides.flatMap((doc) => [...proseLines(doc), ...treeRuns(doc)]).map(normalise));
}

/**
 * A course's lesson lines a reader sees: what to understand and do, and the output, 20 characters or longer. Lesson
 * titles are left out: the course list's client code carries every one of them (lib/academy/course-fallback.ts).
 */
const courseLines = (course) => course.lessons.flatMap((lesson) => [...(lesson.understand ?? []), ...(lesson.do ?? []), lesson.output])
  .filter((line) => typeof line === "string" && line.trim().length >= 20).map((line) => line.trim());

/**
 * Every line of member text a non-member must never see: each detail page's line, every lesson line of every
 * available course, every tool question and answer label (short generic answers such as "This week" are left out),
 * every practice reply and "why" line, every text field of every app guide, and every prose line, table cell and
 * compiled text run (treeRuns) of every legacy library article: app guides, age-band packs, playbooks, modules, the
 * conversation library and the what's-changing note (content/currency, which no page renders today, but the Worker
 * holds it). A line that is exactly, once normalised, wording a public guide renders is public, wherever it comes from.
 */
export async function memberText() {
  const text = new Set([...(await memberPages()).values()].map(({ marker }) => marker).filter(Boolean));
  for (const doc of await legacyDocs()) {
    const lines = [...proseLines(doc), ...treeRuns(doc)];
    if (!lines.length) throw new Error(`No member text to look for in ${doc.file}`);
    for (const line of lines) text.add(line);
  }
  // Both the words as prepared and as a parent sees them (lib/member/course-fixes.ts).
  for (const course of availableCourses().flatMap((course) => [course, correctCourse(course)])) for (const line of courseLines(course)) text.add(line);
  for (const tool of json("lib/member/data/tools.json")) {
    for (const field of tool.fields ?? []) {
      for (const label of [field.label, ...(field.choices ?? []).map(([, choice]) => choice)]) if (label.length >= 16) text.add(label);
    }
  }
  for (const talk of json("lib/member/data/conversations.json")) {
    for (const choice of talk.choices) for (const line of [choice.opening, choice.reply, choice.why]) text.add(line);
    for (const line of [talk.situation, talk.nextStep]) if (typeof line === "string" && line.length >= 20) text.add(line);
  }
  for (const guide of json("lib/member/data/app-guides.json")) {
    for (const value of Object.values(guide)) if (typeof value === "string" && value.trim().length >= 40) text.add(value.trim());
  }
  const shared = await publicWording();
  const listed = listedPublic();
  return [...text].filter((line) => !shared.has(normalise(line)) && !listed(line) && !/^<?https?:\/\/\S+>?$/.test(line.trim()));
}

/** Whether a line is listed public wording: whole, or one of the pieces the compiled body splits it into at markup. */
export function listedPublic() {
  const publicLines = [...PUBLIC_LINES, ...quizActions()];
  return (line) => publicLines.some((publicLine) => publicLine.includes(normalise(line)));
}

/**
 * Lines member articles share word for word with the public pages, which are not member wording. A bare web address
 * (an article citing a maker's help page, as the public guides do) is not member wording either.
 */
const PUBLIC_LINES = new Set([
  // The site's emergency signpost (/terms, /emergency).
  "If a child is in immediate danger, call 999.",
].map(normalise));

/** The public quiz result's actions (lib/quiz-result.ts firstAction), "short actions reused from existing playbooks". */
function quizActions() {
  const source = readFileSync(resolve(root, "lib/quiz-result.ts"), "utf8");
  const body = source.slice(source.indexOf("function firstAction"), source.indexOf("export function quizSnapshot"));
  const lines = [...body.matchAll(/return (["'])((?:(?!\1)[^\\]|\\.)*)\1;/g)].map(([, , line]) => normalise(line));
  if (lines.length < 3) throw new Error("Could not read the quiz result's actions from lib/quiz-result.ts");
  return lines;
}

/**
 * Material the build holds back, which must be nowhere a visitor can reach, the Worker included: the held courses
 * (their ids, titles and lesson lines) and every prose line of the content/ MDX the build does not serve (held legacy
 * library files, draft guides). A line that served or public content also has is left out.
 */
export async function heldText() {
  const { default: matter } = await import("gray-matter");
  const served = await contentDocs();
  const servedFiles = new Set(served.map((doc) => doc.file));
  const servedLines = new Set([...served.flatMap((doc) => [...proseLines(doc), ...treeRuns(doc)]),
    ...availableCourses().flatMap(courseLines)].map(normalise));
  const lines = new Set();
  for (const course of heldCourses()) for (const line of [course.title, ...courseLines(course)]) lines.add(line.trim());
  const walk = (dir) => readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? walk(`${dir}/${entry.name}`) : entry.name.endsWith(".mdx") ? [`${dir}/${entry.name}`] : []);
  for (const file of walk("content").filter((file) => !servedFiles.has(file))) {
    const { content } = matter(readFileSync(resolve(root, file), "utf8"));
    for (const line of proseLines({ body: content })) lines.add(line);
  }
  return [...lines].filter((line) => line.length >= KEY && !servedLines.has(normalise(line)));
}

/** Whether a page's HTML (or the RSC payload inside it) holds the text, as text, JSON or escaped HTML. */
const holds = (html, text) => pageTexts(html).some((form) => form.includes(normalise(text)));

/**
 * A Worker in Miniflare whose only way out is the stand-in. `membership` decides what kws_access_window answers. As on
 * deployment (OpenNext's populateCache), the prerendered pages are served from the assets under cdn-cgi/_next_cache:
 * a scratch copy is made, so `assets` is left as the build made it.
 */
async function startWorker({ worker, assets, logs }) {
  const served = resolve(root, ".wrangler/gate-assets");
  rmSync(served, { recursive: true, force: true });
  cpSync(assets, served, { recursive: true });
  const cache = resolve(dirname(assets), "cache");
  if (existsSync(cache)) cpSync(cache, resolve(served, "cdn-cgi/_next_cache"), { recursive: true });
  const require = createRequire(createRequire(resolve(root, "package.json")).resolve("wrangler/package.json"));
  const { Miniflare, convertV4MiniflareOptions, Response } = require("miniflare");
  const iso = (days) => new Date(Date.now() + days * 864e5).toISOString();
  let membership = true;
  const mf = new Miniflare(convertV4MiniflareOptions({ cf: false, handleStructuredLogs: ({ message }) => logs.push(message), workers: [{
    modules: true, scriptPath: worker, compatibilityDate: "2026-10-01",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    serviceBindings: { WORKER_SELF_REFERENCE: "keepwise" }, name: "keepwise",
    assets: { directory: served, binding: "ASSETS", routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: false } },
    bindings: {
      ...(launchAll ? { LAUNCH_ALL: "1" } : { KEEPWISE_RELEASE: process.env.KEEPWISE_RELEASE ?? "r1" }),
      KEEPWISE_HOLDING: "off", APP_URL: SITE,
      SUPABASE_URL: "https://provider.example", SUPABASE_ANON_KEY: "made-up", SUPABASE_SERVICE_ROLE_KEY: "made-up",
    },
    outboundService: (request) => {
      const url = request.url;
      const one = (request.headers.get("accept") ?? "").includes("pgrst.object");
      if (url.includes("/auth/v1/user")) {
        return Response.json({ id: SUBJECT, aud: "authenticated", email: EMAIL, email_confirmed_at: iso(-9), is_anonymous: false, phone: "" });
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
  return `kw_adult_current=${"0".repeat(20)}; ${SESSION_COOKIE}=e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.made-up`;
}

const ERROR_LOG = /error|not implemented|ENOENT|EvalError|Code generation/i;
// Next's redirect() and notFound() also travel as a digest; those start with NEXT_. Any other digest is an error.
const ERROR_PAGE = /data-dgst="(?!NEXT_)|\\?"digest\\?":\\?"(?!NEXT_)|\$RX\("[^"]*","(?!NEXT_)|Something went wrong|Application error/;

/** What a client navigation and a prefetch ask for: the RSC payload alone, without the page around it. */
const RSC_REQUESTS = { navigation: { rsc: "1" }, prefetch: { rsc: "1", "next-router-prefetch": "1" } };

async function open(mf, logs, path, cookie, extra = {}) {
  logs.length = 0;
  const response = await mf.dispatchFetch(SITE + path, { redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...extra } });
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
  for (const marker of finder(markers)(...pageTexts(page.html))) found.push(`shows member text: "${marker.slice(0, 60)}"`);
  for (const marker of screens) if (holds(page.html, marker)) found.push(`shows member text: "${marker.slice(0, 60)}"`);
  if (titles.has(page.heading)) found.push(`shows a member page: "${page.heading}"`);
  if (page.heading === "Your family dashboard") found.push("shows the member dashboard");
  return found;
}

/** The stand-in has no purchases, so a receipt is not found, as for any purchase id that is not the member's. */
const MEMBER_NOT_FOUND = { "/account/receipt": true };

/**
 * How some pages must end for the two non-member visitors, heading included where there is one. The sharing page is
 * public: someone whose sign-in has lapsed must still reach it to disconnect their browser.
 */
export const NON_MEMBER_OUTCOMES = {
  "/library/household/sharing": {
    "adult without membership": { outcome: "200", h1: "Share your household plan" },
    "signed out": { outcome: "200", h1: "Share your household plan" },
  },
  "/account/receipt": {
    "adult without membership": { outcome: "not found" },
    "signed out": { outcome: "redirect to /sign-in?next=/account" },
  },
};

export const VISITORS = ["member", "adult without membership", "signed out"];
const PUBLIC = "signed out, public pages";

/** Opens every page as each visitor and returns { rows, problems }. */
export async function checkWorkerPages({ worker, assets }) {
  const pages = await memberPages();
  // The tools that only held links: a member is sent where each leads, and the others' redirects are searched too.
  for (const tool of json("lib/member/data/tools.json")) if (!tool.fields) pages.set(`/library/tools/${tool.id}`, { redirect: linkOnlyToolHref(tool) });
  const markers = await memberText();
  // Screen wording ships in client code, so it is looked for in pages, not in the public files.
  const screens = [...dashboardText(), ...registeredTools().map(({ jobToBeDone }) => jobToBeDone).filter(Boolean)];
  // An all-routes build shows the older library hub at /library instead of the family dashboard.
  const dashboards = { ...(launchAll ? {} : { "/library": dashboardText("/library") }), "/library/household": dashboardText("/library/household") };
  const titles = new Set([...pages.entries()].filter(([path]) => /^\/library\/[^/]+\/[^/]+$/.test(path)).map(([, page]) => page.title));
  const held = await heldText();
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
        if (visitor === "member" && expected.redirect) {
          if (page.outcome !== `redirect to ${expected.redirect}`) fail(`${page.outcome}, expected a redirect to ${expected.redirect}`);
        } else if (visitor === "member") {
          if (page.outcome !== "200" && !(path in MEMBER_NOT_FOUND)) fail(page.outcome);
          else if (!page.h1 && !(path in MEMBER_NOT_FOUND)) fail("no heading");
          if (expected.title && page.h1 !== decode(expected.title)) fail(`heading "${page.h1}", expected "${decode(expected.title)}"`);
          // In the page a reader sees, not only in the RSC payload: a page can carry its text there and show nothing.
          if (expected.marker && !visibleText(page.html).includes(normalise(expected.marker))) fail(`its own text is not on the page: "${expected.marker.slice(0, 60)}"`);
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
          for (const problem of leaks(page, { markers: held })) fail(problem);
          const want = NON_MEMBER_OUTCOMES[path]?.[visitor];
          if (want && (page.outcome !== want.outcome || (want.h1 && page.h1 !== want.h1))) {
            fail(`${page.outcome} "${page.h1}", expected ${want.outcome}${want.h1 ? ` "${want.h1}"` : ""}`);
          }
          // The payload a client navigation or a prefetch asks for, which is not the HTML page.
          for (const [kind, headers] of Object.entries(RSC_REQUESTS)) {
            const payload = await open(mf, logs, path, cookie, headers);
            if (payload.status >= 500) fail(`${kind} payload: HTTP ${payload.status}`);
            for (const line of payload.errors) fail(`${kind} payload: Worker logged: ${line}`);
            for (const problem of [...leaks(payload, { markers, screens }), ...leaks(payload, { markers: held })]) fail(`${kind} payload ${problem}`);
          }
        }
        rows.push({ visitor, path, outcome: page.outcome, h1: page.h1 });
      }
    }
    // Signed out, every public page reachable from the home page, the guides and the topics: none may error or hold
    // member text, as page or as payload.
    setMembership(false);
    const queue = ["/", "/guides", "/topics", "/trust", "/what-you-get"];
    const seen = new Set(queue);
    while (queue.length) {
      const path = queue.shift();
      const page = await open(mf, logs, path, null);
      const fail = (problem) => problems.push(`public, ${path}: ${problem}`);
      if (page.status >= 500) fail(`HTTP ${page.status}`);
      if (page.errorPage) fail("shows an error instead of its content");
      for (const line of page.errors) fail(`Worker logged: ${line}`);
      // No title check here: the public app pages (/apps/<slug>) carry the app guides' titles on purpose.
      for (const problem of [...leaks(page, { markers, screens }), ...leaks(page, { markers: held })]) fail(problem);
      const payload = await open(mf, logs, path, null, RSC_REQUESTS.navigation);
      for (const problem of [...leaks(payload, { markers, screens }), ...leaks(payload, { markers: held })]) fail(`navigation payload ${problem}`);
      rows.push({ visitor: PUBLIC, path, outcome: page.outcome, h1: page.h1 });
      for (const [, href] of page.html.matchAll(/href="(\/[^"#?]*)/g)) {
        const next = href.length > 1 ? href.replace(/\/+$/, "") : href;
        if (!seen.has(next) && !isMemberRoute(next) && !/^\/(?:api|_next|cdn-cgi)\//.test(next) && !next.includes(".") && seen.size < 400) {
          seen.add(next); queue.push(next);
        }
      }
    }
  } finally {
    await mf.dispose();
  }
  return { rows, problems };
}

function* filesUnder(dir) {
  for (const entry of readdirSync(dir)) {
    const file = resolve(dir, entry);
    if (statSync(file).isDirectory()) yield* filesUnder(file);
    else yield file;
  }
}

/**
 * Member or held text in a public file (`publicDirs`, each of which must exist and hold files), held material in the
 * Worker, and a course list that is not the one courses.json makes available. Returns the problems and how many files
 * each public folder had.
 */
export async function checkPrivacy({ worker, publicDirs }) {
  const markers = await memberText();
  const held = await heldText();
  const findMember = finder(markers);
  const findHeld = finder(held);
  const problems = [];
  const scanned = {};
  for (const dir of publicDirs) {
    const name = dir.startsWith(root) ? dir.slice(root.length) : dir;
    if (!existsSync(dir) || !statSync(dir).isDirectory()) { problems.push(`the public folder ${name} is missing, so its files were not checked`); continue; }
    scanned[name] = 0;
    for (const file of filesUnder(dir)) {
      scanned[name]++;
      const text = normalise(readFileSync(file, "utf8"));
      const where = `public file ${file.slice(root.length)}`;
      const shown = findMember(text);
      if (shown.length) problems.push(`${where} holds member text: "${shown[0].slice(0, 60)}"`);
      const kept = findHeld(text);
      if (kept.length) problems.push(`${where} holds held material: "${kept[0].slice(0, 60)}"`);
    }
    if (!scanned[name]) problems.push(`the public folder ${name} holds no files, so nothing was checked`);
  }
  const prepared = json("lib/member/data/courses.json");
  problems.push(...courseListProblems(prepared, json("lib/member/data/courses.generated.json")));
  const bundle = readFileSync(worker, "utf8");
  for (const course of heldCourses(prepared)) {
    if ([course.id, course.title].some((text) => bundle.includes(text))) problems.push(`the Worker holds the held course ${course.id}`);
  }
  for (const line of findHeld(normalise(bundle))) problems.push(`the Worker holds held material: "${line.slice(0, 60)}"`);
  return { markers: markers.length, held: held.length, heldCourses: heldCourses(prepared).length, scanned, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
  const worker = resolve(arg("--worker", resolve(root, ".wrangler/dry-run/worker.js")));
  const assets = resolve(arg("--assets", resolve(root, ".open-next/assets")));
  const report = arg("--report");
  const { rows, problems } = await checkWorkerPages({ worker, assets });
  const privacy = await checkPrivacy({ worker, publicDirs: [assets, resolve(root, ".open-next/cache")] });
  problems.push(...privacy.problems);
  console.log(`Looked for ${privacy.markers} lines of member text and ${privacy.held} lines of held material (${privacy.heldCourses} held course(s)) in ${Object.entries(privacy.scanned).map(([dir, n]) => `${n} files in ${dir}`).join(" and ")}, the Worker and every response.`);
  if (report) {
    mkdirSync(dirname(resolve(report)), { recursive: true });
    writeFileSync(resolve(report), `${JSON.stringify({ rows, problems }, null, 2)}\n`);
  }
  for (const visitor of [...VISITORS, PUBLIC]) {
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
