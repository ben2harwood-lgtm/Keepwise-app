// Run with node scripts/design-coverage.mjs. Read source only, never load a screen.
import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import namedColours from "color-name";
import postcss from "postcss";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = path => existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : undefined;

// Reviewed source and the shared class that must remain in the page itself.
// Never populate this from scanner results.
/** @type {Record<string, string>} */
export const done = {
  "app/account/page.tsx": "card",
  "app/checkout/[tier]/page.tsx": "chip",
  "app/gift/page.tsx": "card",
  "app/page.tsx": "kw-glass",
  "app/pricing/page.tsx": "price-card",
  "app/trust/page.tsx": "kw-glass",
};

const classes = new Set();
const glassClasses = new Set();
const tokens = new Set();
for (const path of ["app/brand.css", "app/tokens.css"]) {
  const css = postcss.parse(read(path));
  css.walkRules(rule => {
    for (const selector of rule.selectors) {
      for (const [, name] of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) classes.add(name);
      if (/^\.[\w-]+$/.test(selector) && rule.nodes.some(n => n.value?.includes("var(--kw-glass-"))) {
        glassClasses.add(selector.slice(1));
      }
    }
  });
  css.walkDecls(/^--/, d => { tokens.add(d.prop); });
}

const literal = /(?<![\w/&#-])#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\([^)]*\)?/gi;
const palette = /^(?:bg|text|border(?:-[trblxy])?|ring(?:-offset)?|outline|shadow|fill|stroke|from|via|to|divide|accent|decoration|placeholder|caret)-(?:black|white|[a-z]+-\d{2,3}|\[([a-z]+)\])(?:\/\d+)?$/i;
const colourProperty = /color|background|border|shadow|outline|fill|stroke|decoration/i;

function inspect(path, source) {
  const direct = new Set();
  const raw = new Set();
  const imports = [];
  let custom = false;

  function value(text, property = "") {
    for (const [, token] of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (tokens.has(token)) direct.add(token);
    }
    for (const [hit] of text.matchAll(literal)) raw.add(hit);
    if (colourProperty.test(property)) {
      for (const word of text.split(/[^\w-]+/)) {
        if (Object.hasOwn(namedColours, word.toLowerCase())) raw.add(word);
      }
    }
    if (property === "className") {
      for (const word of text.split(/\s+/)) {
        const utility = word.split(":").pop().replace(/^!/, "");
        if (classes.has(word) || /^(?:bg|text|border|ring|fill|stroke|rounded|shadow)-kw-/.test(utility)) direct.add(word);
        const match = utility.match(palette);
        if (match && (!match[1] || Object.hasOwn(namedColours, match[1].toLowerCase()))) raw.add(word);
      }
    }
  }

  if (path.endsWith(".css")) {
    const css = postcss.parse(source);
    css.walkAtRules("media", rule => { if (/^print\b/.test(rule.params)) rule.remove(); });
    css.walkDecls(d => value(d.value, d.prop));
    custom = true;
  } else {
    const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function visit(node, property = "") {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (!node.moduleSpecifier || node.isTypeOnly || node.importClause?.isTypeOnly) return;
        const clause = node.importClause;
        // A named helper such as checkedLabel does not bring its page's UI into the caller.
        if (clause && !clause.name && ts.isNamedImports(clause.namedBindings) &&
            !clause.namedBindings.elements.some(e => !e.isTypeOnly && /^[A-Z]/.test(e.name.text))) return;
        imports.push(node.moduleSpecifier.text);
        return;
      }
      if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) {
        property = node.name.text ?? "";
        if (property === "style" || property === "className") custom = true;
        if (["href", "src", "id", "htmlFor"].includes(property)) return;
      }
      if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) value(node.text, property);
      ts.forEachChild(node, child => visit(child, property));
    }
    visit(tree);
  }
  return { direct: [...direct], raw: [...raw], imports, custom };
}

function inventory() {
  return globSync(["app/**/page.tsx", "features/**/ui/**/*.{ts,tsx,js,jsx,css}"], { cwd: root })
    .map(path => path.replaceAll("\\", "/")).sort();
}

// Follow static UI imports, not data/logic modules or the site-wide header and footer.
export function coverage(paths = inventory(), load = read) {
  const cache = new Map();
  function scan(path) {
    if (!cache.has(path)) {
      const source = load(path);
      cache.set(path, source === undefined ? null : inspect(path, source));
    }
    return cache.get(path);
  }
  return paths.map(path => {
    const files = new Set([path]);
    const raw = [];
    const via = [];
    for (const file of files) {
      const info = scan(file);
      if (!info) throw new Error("Missing source " + file);
      if (info.raw.length) raw.push(file + ": " + info.raw.join(", "));
      if (file !== path && info.direct.length) via.push({ file, direct: info.direct });
      for (const spec of info.imports) {
        if (!spec.startsWith(".") && !spec.startsWith("@/")) continue;
        const base = posix.join(spec.startsWith("@/") ? "." : posix.dirname(file), spec.replace(/^@\//, ""));
        if (base.startsWith("../") || /^components\/Site(Header|Footer)$/.test(base)) continue;
        const choices = /\.(css|tsx|jsx)$/.test(base) ? [base] : [base + ".tsx", base + "/index.tsx", base + ".jsx"];
        const ui = choices.find(candidate => scan(candidate));
        if (ui) files.add(ui);
      }
    }
    const { direct, custom } = scan(path);
    return { path, direct, custom, via, raw };
  });
}

export function regressions(rows, checked = done) {
  const problems = [];
  for (const [path, expected] of Object.entries(checked)) {
    const row = rows.find(r => r.path === path);
    if (!row) problems.push(path + " missing from coverage");
    else {
      if (!row.direct.includes(expected)) problems.push(path + " missing shared class " + expected);
      for (const detail of row.raw) problems.push(path + " uses raw colour in " + detail);
    }
  }
  return problems;
}

const groups = {
  "Account": /^(app\/(account|sign-in|emails)|features\/(account-guidance|privacy-export))\//,
  "Household map and plan": /^(app\/(plan|start|library\/(household|first-phone|start))|features\/(household-[^/]+|(?:offline|portable)-household-pack|first-session))\//,
  "Checker": /^(app\/library\/check|features\/(request-check|request-workflows|link-and-qr|combined-clues|browser-check|dns-check))\//,
  "Programmes": /^(app\/(course|library\/(programmes|academy|courses|practice))|features\/(academy[^/]*|lesson-player|simulation-player|accessible-lesson-formats))\//,
  "Library": /^(app\/library|features)\//,
  "Pricing": /^app\/pricing\//,
  "Checkout": /^app\/checkout\//,
  "Gift": /^app\/gift\//,
  "Other pages": /^app\//,
};

const glass = name => /^(?:--kw-glass-|kw-glass\b|bg-kw-glass$)/.test(name);
const shared = name => !name.startsWith("--") || name.startsWith("--kw-");

function evidence(names) {
  const sample = names.find(glass) ?? names.find(n => n.startsWith("--kw-")) ??
    names.find(n => glassClasses.has(n)) ?? names.find(shared) ?? names[0];
  const kind = glass(sample) ? "Glass" : glassClasses.has(sample) ? "Brand (glass)" :
    !shared(sample) ? "Alias" : sample.startsWith("--") ? "Token" : "Brand";
  return kind + " `" + sample + "`";
}

function rowText({ path, direct, custom, via, raw }) {
  const here = direct.length ? evidence(direct) : custom ? "Local" : "—";
  const imported = via.find(v => v.direct.some(glass)) ??
    via.find(v => v.direct.some(n => n.startsWith("--kw-"))) ?? via.find(v => v.direct.some(shared)) ?? via[0];
  const alias = via.find(v => v.file.endsWith(".css") && !v.direct.some(shared));
  const through = [imported, alias !== imported && alias].filter(Boolean)
    .map(v => evidence(v.direct) + " in `" + v.file + "`").join("<br>") || "—";
  const guard = done[path] ? "done · `" + done[path] + "`" : "—";
  return "| `" + path + "` | " + here + " | " + through + " | " + (raw.join("<br>") || "—") + " | " + guard + " |";
}

export function report(rows) {
  const pages = rows.filter(r => r.path.startsWith("app/"));
  const components = rows.filter(r => /^features\/.*\.[jt]sx$/.test(r.path));
  const count = (list, match) => list.filter(match).length;
  const hasShared = r => r.direct.some(shared) || r.via.some(v => v.direct.some(shared));
  const viaGlass = r => !r.direct.some(glass) && r.via.some(v => v.direct.some(glass));
  const hasRaw = r => r.raw.length > 0;
  const lines = [
    "# KeepWise UI coverage",
    "",
    "Source inventory for [Liquid Glass](DESIGN-SYSTEM.md). Regenerate with `node scripts/design-coverage.mjs`.",
    "",
    `Scanned **${pages.length} pages** and **${rows.length - pages.length} feature UI files**. ` +
      `**${count(rows, hasRaw)}** rows have raw colour matches. **${Object.keys(done).length}** pages have a regression guard.`,
    "",
    `**Pages.** ${count(pages, r => r.direct.some(shared))} use shared classes or tokens directly. ` +
      `${count(pages, r => r.direct.some(glass))} reference glass explicitly and ${count(pages, viaGlass)} more import UI that does.`,
    "",
    `**Feature components.** ${count(components, r => !hasShared(r))} of ${components.length} JSX or TSX files have no shared class or kw token match, even through imports. ` +
      "Start visual review there. The area totals below also include stylesheets and helpers.",
    "",
    "A single shared button qualifies as shared styling. Check the main task, dark mode, contrast and small screens before calling a screen finished.",
    "",
    "| Area | Files | Shared here or imported | Glass here | Glass via imports only | Raw | Done |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  const sections = [];
  for (const area of Object.keys(groups)) {
    const list = rows.filter(r => Object.keys(groups).find(key => groups[key].test(r.path)) === area);
    lines.push(`| ${area} | ${list.length} | ${count(list, hasShared)} | ${count(list, r => r.direct.some(glass))} | ${count(list, viaGlass)} | ${count(list, hasRaw)} | ${count(list, r => done[r.path])} |`);
    sections.push("", "## " + area, "",
      "| Source | Here | Via UI imports | Raw colours | Guard |",
      "| --- | --- | --- | --- | --- |", ...list.map(rowText));
  }
  return [...lines, "",
    "- **Glass here** counts explicit glass classes and variables. **Brand (glass)** means a shared class such as `button-secondary` uses glass in its CSS. **Brand** shows another shared class or a kw utility. **Token** shows a defined `--kw-*` variable, including spacing. **Alias** shows only legacy variables in that file.",
    "- **Local** means CSS, class or inline styling without a recognised shared reference. A dash means no evidence, which is common in wrappers and helper files. Neither implies a raw colour.",
    "- Examples prioritise glass and flag imported CSS that uses only aliases. Imports follow local static TSX, JSX and CSS, excluding SiteHeader and SiteFooter. A module can contain unused rules. Runtime classes, dynamic imports and the CSS cascade need manual review.",
    "- Raw matches include hex and colour functions, named colours in style properties and Tailwind palette classes. Print-only CSS is excluded. The existing design lint still applies independently.",
    "- **done** means the page source was checked for the listed shared class and raw colours. After source review, add a path and required class to `done` in `scripts/design-coverage.mjs`. Vitest rejects missing pages, lost classes or raw colours, including mixed styles and imported UI.",
    "- Programmes includes academy and course work. Checker includes device checks. Library includes remaining feature UI. Listing a source file says nothing about release status.",
    ...sections, ""].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rows = coverage();
  writeFileSync(join(root, "docs/design/UI-COVERAGE.md"), report(rows));
  const problems = regressions(rows);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
