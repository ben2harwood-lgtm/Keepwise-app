#!/usr/bin/env node
/**
 * 10/10 gate: privacy guard (Part A). Lists every place the app code
 *   - talks to the network: fetch, sendBeacon, WebSocket, EventSource, XMLHttpRequest, a <script>/<Script>/<iframe>/
 *     <img>/<link> loaded from another site (or from an address it can't resolve), the same loads made in code
 *     (`new Image()`, `new Audio()`, an element's src/srcset/href/poster/data set directly, through el["src"],
 *     compound assignment, setAttribute(NS) or Object.assign), a form or button that posts to a URL,
 *     or a Supabase client (bound to its destination and to browser or server) or Stripe client;
 *   - keeps something in the browser or on the person: localStorage, sessionStorage (also through an alias typed
 *     Storage), cookies, IndexedDB, Cache Storage;
 *   - sends an analytics event: track({ type }) or trackTool(type).
 * and fails when any of them isn't on the approved list, scripts/gate/privacy-allow.json.
 * Not covered yet (follow-up): innerHTML/outerHTML/srcdoc and dangerouslySetInnerHTML, CSS url() and FontFace,
 * workers and service workers, dynamic import(), and JSX <video>/<audio>/<source>/<embed>/<object>/srcSet.
 * String constants are resolved through TypeScript, so renaming a key's value is caught even when the call site
 * stays the same. A value the guard can't resolve is listed with its file, so moving it needs a fresh approval.
 *
 * Changing privacy-allow.json is Tier 2 (security and privacy): a second model reviews it before merge.
 *
 *   node scripts/gate/privacy-guard.mjs            # check
 *   node scripts/gate/privacy-guard.mjs --list     # print the full inventory as JSON
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { ROOT } from "./routes.mjs";

const SCOPE = /^(app|components|features|lib|blocks)\/|^middleware\.ts$/;
const OUT_OF_SCOPE = /(\.test\.|\/fixtures\/|\/__tests__\/|\.d\.ts$)/;
const STORAGE_METHODS = new Set(["getItem", "setItem", "removeItem"]);
const COOKIE_METHODS = new Set(["get", "set", "delete", "has"]);

const posix = (p) => p.split(sep).join("/");

export function inventory(root = ROOT) {
  const cfg = ts.readConfigFile(join(root, "tsconfig.json"), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, root);
  const files = parsed.fileNames.filter((f) => {
    const rel = posix(relative(root, f));
    return SCOPE.test(rel) && !OUT_OF_SCOPE.test(rel) && !rel.includes("node_modules/");
  });
  const program = ts.createProgram(files, { ...parsed.options, noEmit: true });
  const checker = program.getTypeChecker();
  const items = [];

  for (const sf of program.getSourceFiles()) {
    const file = posix(relative(root, sf.fileName));
    if (!SCOPE.test(file) || OUT_OF_SCOPE.test(file) || file.startsWith("..")) continue;

    const line = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    /** String value(s) of an expression, or null when it can't be pinned down. */
    const values = (expr) => {
      if (!expr) return null;
      if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return [expr.text];
      if (ts.isTemplateExpression(expr)) {
        // Every combination when each part has a few known values (a union of constants), else "${…}" for that part.
        let out = [expr.head.text];
        for (const span of expr.templateSpans) {
          const v = values(span.expression);
          const parts = v && v.length * out.length <= 32 ? v : ["${…}"];
          out = out.flatMap((prefix) => parts.map((part) => prefix + part + span.literal.text));
        }
        return out;
      }
      const type = checker.getTypeAtLocation(expr);
      const parts = type.isUnion() ? type.types : [type];
      if (parts.every((t) => t.isStringLiteral())) return parts.map((t) => t.value);
      return null;
    };
    /**
     * Storage keys a file could pass through a variable: every string constant in it, local or imported, that looks
     * like a storage key ("area:name:v1"). Listed with a dynamic storage call, so adding a key there needs approval.
     */
    let candidates;
    const keyCandidates = () => {
      if (candidates) return candidates;
      const found = new Set();
      const walk = (n) => {
        if (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
          const t = ts.isIdentifier(n) ? checker.getTypeAtLocation(n) : null;
          const text = t ? (t.isStringLiteral() ? t.value : null) : n.text;
          if (text && /^[\w.-]+(:[\w.-]+)+$/.test(text)) found.add(text);
        }
        ts.forEachChild(n, walk);
      };
      walk(sf);
      return (candidates = [...found].sort());
    };
    const add = (kind, node, expr, what) => {
      const v = values(expr);
      const at = `${file}:${line(node)}`;
      if (v) for (const value of v) items.push({ kind, value, what, at });
      else {
        const keys = /Storage$|^webStorage$/.test(kind) ? ` (could be: ${keyCandidates().join(", ") || "nothing found"})` : "";
        items.push({ kind, value: `<dynamic ${expr ? expr.getText(sf).replace(/\s+/g, " ").slice(0, 80) : "?"}> in ${file}${keys}`, what, at });
      }
    };
    // A "use client" file runs in the browser. (Server files imported by client code are not told apart here.)
    const runsInBrowser = sf.statements.slice(0, 3).some((st) => ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression) && st.expression.text === "use client");
    /** localStorage / sessionStorage for a receiver, also through an alias such as `const storage = window.localStorage`. */
    const storageKind = (receiver, targetText) => {
      if (/sessionStorage$/.test(targetText)) return "sessionStorage";
      if (/localStorage$/.test(targetText)) return "localStorage";
      if (checker.typeToString(checker.getTypeAtLocation(receiver)) !== "Storage") return null;
      const sym = checker.getSymbolAtLocation(receiver);
      const decl = sym?.valueDeclaration;
      const init = decl && ts.isVariableDeclaration(decl) && decl.initializer ? decl.initializer.getText(decl.getSourceFile()) : "";
      if (/sessionStorage/.test(init)) return "sessionStorage";
      if (/localStorage/.test(init)) return "localStorage";
      return "webStorage"; // a Storage we can't place; it still needs approval
    };
    const calleeName = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : "");
    const text = (e) => e.getText(sf).replace(/\s+/g, "");

    /** A call to something typed like fetch (an injected `fetcher`, `fetchImpl`, ...): it resolves to a Response. */
    const returnsResponse = (call) => {
      const sig = checker.getResolvedSignature(call);
      const ret = sig ? checker.typeToString(checker.getReturnTypeOfSignature(sig)) : "";
      if (ret !== "Promise<Response>") return false;
      const t = checker.getTypeAtLocation(call.expression);
      return t.getCallSignatures().some((s) => s.getParameters()[0] && /RequestInfo|URL/.test(checker.typeToString(checker.getTypeOfSymbolAtLocation(s.getParameters()[0], call))));
    };
    /** Next route handlers called directly (GET(req)) are not network calls. */
    const isLocalHandler = (call) => ts.isIdentifier(call.expression) && /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|middleware)$/.test(call.expression.text);


    /**
     * How a browser reads a URL before fetching it: outer spaces and control characters trimmed, tabs and newlines
     * removed anywhere, backslashes treated as slashes. So " //x", "/\x" and "ht\ttps://x" can't pass as local.
     */
    const browserUrl = (url) => url.replace(/^[\u0000- ]+|[\u0000- ]+$/g, "").replace(/[\t\n\r]/g, "").replace(/\\/g, "/");
    /** One URL a tag or DOM element loads or posts to: listed by host, our own route, or as dynamic in this file. */
    const addUrl = (tag, what, expr, at, list = false) => {
      const dynamic = () => items.push({ kind: "network", value: `<dynamic ${what} ${expr.getText(sf).replace(/\s+/g, " ").slice(0, 60)}> in ${file}`, what, at });
      const v = values(expr);
      if (!v) return dynamic();
      // srcset-style lists: every candidate URL counts, not just the first.
      const urls = list ? v.flatMap((entry) => entry.split(",").map((c) => c.trim().split(/\s+/)[0]).filter(Boolean)) : v;
      for (const raw of urls) {
        const url = browserUrl(raw);
        // Any run of two or more leading slashes is another host ("///evil.example" loads evil.example).
        const m = /^(?:https?:)?\/{2,}([^/?#]+)/i.exec(url);
        if (m && !m[1].includes("${")) items.push({ kind: "network", value: `https://${m[1].toLowerCase()}`, what, at });
        else if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/${")) {
          if (/^(form|button|input)$/.test(tag)) items.push({ kind: "network", value: url, what, at }); // our own route, still listed
        } else if (!m && !url.startsWith("/") && !url.includes("${") && !/^[a-z][a-z0-9+.-]*:/i.test(url)) {
          // a relative path on our own site: nothing leaves it
        } else if (!/^(data|blob|mailto|tel):/i.test(url)) {
          // Unresolved host (e.g. `${endpoint}/script.js`) or another scheme: needs approval, scoped to this file.
          dynamic();
        }
      }
    };
    /**
     * DOM types that fetch when given a URL, and the properties/attributes that make them fetch. Matched through
     * null, unions and subclasses (by walking base types). A plain Element/HTMLElement (createElement(variable),
     * querySelector(".x")) can be anything, so src, srcset, poster and data count, but not href, which on an <a>
     * only navigates.
     */
    const URL_ELEMENTS = {
      HTMLImageElement: ["img", ["src", "srcset"]],
      HTMLScriptElement: ["script", ["src"]],
      HTMLIFrameElement: ["iframe", ["src"]],
      HTMLSourceElement: ["source", ["src", "srcset"]],
      HTMLLinkElement: ["link", ["href", "imagesrcset"]],
      HTMLVideoElement: ["video", ["src", "poster"]],
      HTMLMediaElement: ["media", ["src"]],
      HTMLEmbedElement: ["embed", ["src"]],
      HTMLObjectElement: ["object", ["data"]],
      HTMLInputElement: ["input", ["src"]],
      HTMLTrackElement: ["track", ["src"]],
      SVGImageElement: ["svg image", ["href"]],
      SVGFEImageElement: ["svg feImage", ["href"]],
      Element: ["element", ["src", "srcset", "poster", "data"]],
      HTMLElement: ["element", ["src", "srcset", "poster", "data"]],
    };
    const LIST_PROPS = new Set(["srcset", "imagesrcset"]);
    /** [owner, props] for a receiver, or null. `any` receivers count as unknown elements with every URL property. */
    const elementOf = (e) => {
      const seen = new Set();
      const find = (t) => {
        if (!t || seen.has(t)) return null;
        seen.add(t);
        if (t.flags & ts.TypeFlags.Any) return ["unknown", ["src", "srcset", "poster", "data", "href"]];
        if (t.isUnionOrIntersection()) {
          const hits = t.types.map(find).filter(Boolean);
          if (!hits.length) return null;
          return [hits.map((h) => h[0]).join("|"), [...new Set(hits.flatMap((h) => h[1]))]];
        }
        const name = t.getSymbol()?.getName() ?? t.aliasSymbol?.getName();
        if (name && Object.hasOwn(URL_ELEMENTS, name)) {
          // Prefer the most specific match: a subclass or HTMLVideoElement before HTMLMediaElement/HTMLElement.
          return URL_ELEMENTS[name];
        }
        for (const base of t.getBaseTypes?.() ?? []) {
          const hit = find(base);
          if (hit) return hit;
        }
        // Classes extending a DOM type: walk the class's own heritage.
        const decl = t.getSymbol()?.valueDeclaration ?? t.getSymbol()?.declarations?.[0];
        if (decl && (ts.isClassDeclaration(decl) || ts.isClassExpression(decl))) {
          for (const clause of decl.heritageClauses ?? []) for (const h of clause.types) {
            const hit = find(checker.getTypeAtLocation(h));
            if (hit) return hit;
          }
        }
        return null;
      };
      return find(checker.getNonNullableType(checker.getTypeAtLocation(e)));
    };
    /** Name of a property access or element access (`el.src`, `el["src"]`), lower-cased, or null. */
    const propName = (e) => {
      if (ts.isPropertyAccessExpression(e)) return e.name.text.toLowerCase();
      if (ts.isElementAccessExpression(e)) {
        const v = values(e.argumentExpression);
        return v?.length === 1 ? v[0].toLowerCase() : "<dynamic>";
      }
      return null;
    };
    const ASSIGN = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.BarBarEqualsToken,
      ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken]);
    const stripCasts = (e) => {
      while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression?.(e) || ts.isSatisfiesExpression?.(e))) e = e.expression;
      return e;
    };
    /** Every URL write the JSX check can't see, as [{ owner, prop, expr, compound }]. */
    const urlWrites = (node) => {
      const out = [];
      const consider = (receiver, prop, expr, compound = false) => {
        const el = elementOf(receiver);
        if (!el) return;
        const [owner, props] = el;
        if (prop === "<dynamic>" || props.includes(prop)) out.push({ owner, prop, expr, compound });
      };
      // el.src = x, el["src"] = x, el.src += x, el.src ||= x ...
      if (ts.isBinaryExpression(node) && ASSIGN.has(node.operatorToken.kind)) {
        const left = stripCasts(node.left);
        const prop = (ts.isPropertyAccessExpression(left) || ts.isElementAccessExpression(left)) ? propName(left) : null;
        if (prop) consider(left.expression, prop, node.right, node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken);
      }
      if (ts.isCallExpression(node)) {
        const callee = stripCasts(node.expression);
        const method = (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) ? propName(callee) : null;
        // el.setAttribute(name, x), el.setAttributeNS(ns, name, x), el["setAttribute"](...)
        if (method === "setattribute" || method === "setattributens") {
          const args = node.arguments;
          if (args.some((a) => ts.isSpreadElement(a))) {
            consider(callee.expression, "<dynamic>", args[0]);
          } else {
            const [attr, value] = method === "setattributens" ? [args[1], args[2]] : [args[0], args[1]];
            const names = values(attr);
            if (value) for (const n of names ?? ["<dynamic>"]) consider(callee.expression, n === "<dynamic>" ? n : n.toLowerCase(), value);
          }
        }
        // Object.assign(el, { src: x, ... })
        if (ts.isPropertyAccessExpression(callee) && callee.name.text === "assign" && ts.isIdentifier(callee.expression) && callee.expression.text === "Object") {
          const [target, ...sources] = node.arguments;
          for (const source of sources) {
            if (!ts.isObjectLiteralExpression(source)) { if (target && elementOf(target)) out.push({ owner: elementOf(target)[0], prop: "<dynamic>", expr: source }); continue; }
            for (const p of source.properties) {
              if (ts.isPropertyAssignment(p)) consider(target, (p.name.getText(sf).replace(/^["'`]|["'`]$/g, "")).toLowerCase(), p.initializer);
              else if (ts.isShorthandPropertyAssignment(p)) consider(target, p.name.text.toLowerCase(), p.name);
              else if (ts.isSpreadAssignment(p)) consider(target, "<dynamic>", p.expression);
            }
          }
        }
      }
      // new Audio(url)
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Audio" && node.arguments?.[0]) {
        out.push({ owner: "audio", prop: "src", expr: node.arguments[0] });
      }
      return out;
    };

    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        const name = calleeName(callee);
        const target = ts.isPropertyAccessExpression(callee) ? text(callee.expression) : "";
        if (name === "fetch" && (ts.isIdentifier(callee) || /^(window|globalThis|self)$/.test(target))) add("network", node, node.arguments[0], "fetch");
        else if (returnsResponse(node) && !/^(NextResponse|Response)$/.test(target) && name !== "json" && !isLocalHandler(node)) add("network", node, node.arguments[0], `${name || "call"} (a fetch passed in)`);
        else if (name === "sendBeacon") add("network", node, node.arguments[0], "sendBeacon");
        else if (name === "createClient" && ts.isIdentifier(callee)) {
          // Bound to its destination and where it runs, so approving today's server clients approves nothing else.
          const dest = values(node.arguments[0]);
          const where = runsInBrowser ? "browser" : "server";
          const arg = node.arguments[0];
          const sym = arg && ts.isIdentifier(arg) ? checker.getSymbolAtLocation(arg) : null;
          const decl = sym?.valueDeclaration;
          const source = decl && ts.isVariableDeclaration(decl) && decl.initializer ? decl.initializer : arg;
          const label = dest?.length === 1 ? dest[0] : `<${source ? source.getText(source.getSourceFile()).replace(/\s+/g, " ").slice(0, 60) : "?"}>`;
          const pinned = dest?.length === 1 || /^<process\.env\.[A-Z_]+>$/.test(label);
          items.push({ kind: "network", value: `supabase ${label} (${where})${pinned ? "" : ` in ${file}`}`, what: "createClient", at: `${file}:${line(node)}` });
        } else if (STORAGE_METHODS.has(name) && ts.isPropertyAccessExpression(callee) && storageKind(callee.expression, target)) add(storageKind(callee.expression, target), node, node.arguments[0], name);
        else if (COOKIE_METHODS.has(name) && /cookies(\(\))?\)?$/.test(target)) {
          const a = node.arguments[0];
          const nameProp = a && ts.isObjectLiteralExpression(a) ? a.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === "name") : null;
          add("cookie", node, nameProp ? nameProp.initializer : a, `cookies.${name}`);
        } else if (name === "open" && /indexedDB$/.test(target)) add("indexedDB", node, node.arguments[0], "indexedDB.open");
        else if (name === "open" && /caches$/.test(target)) add("cacheStorage", node, node.arguments[0], "caches.open");
        else if (name === "trackTool" && ts.isIdentifier(callee)) add("analytics", node, node.arguments[0], name);
        else if (name === "track" && ts.isIdentifier(callee)) {
          const a = node.arguments[0];
          const typeProp = a && ts.isObjectLiteralExpression(a) ? a.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === "type") : null;
          add("analytics", node, typeProp ? typeProp.initializer : a, "track");
          // What each event carries: every property name, and every key inside props, must be approved too.
          if (a && ts.isObjectLiteralExpression(a)) {
            for (const p of a.properties) {
              const key = p.name?.getText(sf) ?? `<spread ${p.getText(sf).slice(0, 40)}>`;
              if (key === "type") continue;
              if (key === "props" && ts.isPropertyAssignment(p) && ts.isObjectLiteralExpression(p.initializer)) {
                for (const q of p.initializer.properties) items.push({ kind: "analytics-field", value: `props.${q.name?.getText(sf) ?? `<spread> in ${file}`}`, what: "track", at: `${file}:${line(q)}` });
              } else if (key === "props") items.push({ kind: "analytics-field", value: `props <dynamic> in ${file}`, what: "track", at: `${file}:${line(p)}` });
              else items.push({ kind: "analytics-field", value: key, what: "track", at: `${file}:${line(p)}` });
            }
          } else if (a) items.push({ kind: "analytics-field", value: `<dynamic event object> in ${file}`, what: "track", at: `${file}:${line(node)}` });
        }
      } else if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
        const n = node.expression.text;
        if (["WebSocket", "EventSource"].includes(n)) add("network", node, node.arguments?.[0], `new ${n}`);
        else if (n === "XMLHttpRequest") items.push({ kind: "network", value: `<XMLHttpRequest> in ${file}`, what: "new XMLHttpRequest", at: `${file}:${line(node)}` });
        else if (n === "Stripe") items.push({ kind: "network", value: "stripe", what: "new Stripe", at: `${file}:${line(node)}` });
      } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && /document\.cookie$/.test(text(node.left))) {
        items.push({ kind: "cookie", value: `<document.cookie write> in ${file}`, what: "document.cookie", at: `${file}:${line(node)}` });
      } else if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && /^(script|Script|iframe|img|link|Image|form|button|input)$/.test(node.tagName.getText(sf))) {
        const tag = node.tagName.getText(sf);
        const urlAttr = tag === "form" ? /^action$/ : /^(button|input)$/.test(tag) ? /^formAction$/ : tag === "link" ? /^href$/ : /^src$/;
        for (const attr of node.attributes.properties) {
          if (!ts.isJsxAttribute(attr) || !urlAttr.test(attr.name.getText(sf)) || !attr.initializer) continue;
          const expr = ts.isJsxExpression(attr.initializer) ? attr.initializer.expression : attr.initializer;
          if (!expr) continue;
          const what = `<${tag} ${attr.name.getText(sf)}>`;
          const at = `${file}:${line(node)}`;
          // A form or button bound to a server action (a function) posts to this app, not to a URL.
          const isFunction = checker.getTypeAtLocation(expr).getCallSignatures().length > 0;
          if (isFunction && /^(form|button|input)$/.test(tag)) continue;
          addUrl(tag, what, expr, at);
        }
      }
      // DOM writes the JSX check can't see: `image.src = url`, `new Image()` loads, setAttribute, Object.assign, new Audio.
      for (const write of urlWrites(node)) {
        const at = `${file}:${line(node)}`;
        const what = `<${write.owner} ${write.prop}> (DOM)`;
        if (ts.isStringLiteral(write.expr) && write.expr.text === "" && !write.compound) continue; // clearing loads nothing
        // Appending to a URL (src += x) or an unknown property name can't be pinned down.
        if (write.compound || write.prop === "<dynamic>") items.push({ kind: "network", value: `<dynamic ${what} ${write.expr.getText(sf).replace(/\s+/g, " ").slice(0, 60)}> in ${file}`, what, at });
        else addUrl(write.owner, what, write.expr, at, LIST_PROPS.has(write.prop));
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return items.sort((a, b) => a.kind.localeCompare(b.kind) || a.value.localeCompare(b.value) || a.at.localeCompare(b.at));
}

export function check(items, allow) {
  const approved = new Set(Object.entries(allow).filter(([k]) => !k.startsWith("$")).flatMap(([kind, entries]) => Object.keys(entries).map((v) => `${kind}\u0000${v}`)));
  const seen = new Set(items.map((i) => `${i.kind}\u0000${i.value}`));
  const unapproved = items.filter((i) => !approved.has(`${i.kind}\u0000${i.value}`));
  const unused = [...approved].filter((k) => !seen.has(k)).map((k) => k.replace("\u0000", ": "));
  return { unapproved, unused };
}

function main() {
  const items = inventory();
  if (process.argv.includes("--list")) { process.stdout.write(JSON.stringify(items, null, 2) + "\n"); return; }
  const allow = JSON.parse(readFileSync(join(ROOT, "scripts/gate/privacy-allow.json"), "utf8"));
  const { unapproved, unused } = check(items, allow);
  const md = ["### Privacy guard", ""];
  if (unapproved.length) {
    console.error(`Privacy guard FAILED: ${unapproved.length} network call(s), storage key(s) or analytics event(s) aren't on the approved list (scripts/gate/privacy-allow.json).`);
    for (const i of unapproved) console.error(`  ✖ ${i.kind} "${i.value}" (${i.what}) at ${i.at}`);
    console.error("Approving one means adding it to scripts/gate/privacy-allow.json with a reason. That is a Tier 2 change: ask for a second-model review.");
    md.push(`**${unapproved.length} not on the approved list:**`, "", ...unapproved.map((i) => `- ${i.kind} \`${i.value}\` (${i.what}) at \`${i.at}\``));
    process.exitCode = 1;
  } else {
    const kinds = Object.entries(items.reduce((acc, i) => ({ ...acc, [i.kind]: (acc[i.kind] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(", ");
    console.log(`✓ Privacy guard passed: every network call, storage key and analytics event is approved (${kinds}).`);
    md.push(`Passed: every network call, storage key and analytics event is on the approved list (${kinds}).`);
  }
  if (unused.length) {
    console.log(`  ○ ${unused.length} approved entr${unused.length === 1 ? "y is" : "ies are"} no longer used; remove ${unused.length === 1 ? "it" : "them"} from privacy-allow.json:\n${unused.map((u) => `    - ${u}`).join("\n")}`);
    md.push("", `${unused.length} approved entries are no longer used and can be removed.`);
  }
  if (process.env.GATE_OUT) writeFileSync(join(process.env.GATE_OUT, "privacy.md"), md.join("\n") + "\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
