/**
 * 10/10 gate: pull the words a person reads out of source files, so copy checks don't trip on code.
 *  - .tsx/.ts/.jsx/.js: JSX text (each element's own text joined), and string or template literals that read like
 *    prose (a letter and a space), except class names, styles, URLs, imports, object keys and test ids.
 *  - .md/.mdx: the whole file without front-matter keys and code fences. .json: every string value.
 * Each block keeps the line it starts on.
 */
import ts from "typescript";

const SKIP_ATTRS = new Set(["className", "class", "style", "href", "src", "srcSet", "id", "key", "type", "rel", "target",
  "d", "viewBox", "fill", "stroke", "data-testid", "role", "as", "lang", "name", "htmlFor", "method", "action", "sizes",
  "strategy", "autoComplete", "inputMode", "pattern", "variant", "size", "tone", "icon"]);
const SKIP_CALLS = new Set(["cn", "clsx", "classNames", "require", "import", "fetch", "redirect", "join", "resolve", "readFileSync",
  "getItem", "setItem", "removeItem", "querySelector", "querySelectorAll", "get", "set", "has", "startsWith", "endsWith",
  "includes", "split", "replace", "match", "test", "matchMedia", "addEventListener", "removeEventListener", "describe", "it", "expect"]);

/** Tags that sit inside a sentence. With `whole`, their words stay part of it instead of leaving a gap. */
const INLINE = new Set(["a", "Link", "abbr", "b", "code", "em", "i", "kbd", "mark", "q", "s", "small", "span", "strong", "sub", "sup", "u", "time"]);

/** Stands for a block tag between two runs of words. */
const BREAK = "\u2029";

/**
 * With `whole`, words that readers never see, each tied to a file and the name that holds them. Never add a file here
 * without a check in tests/gate/unseen-words.test.ts that no screen reads that name.
 */
export const UNSEEN = [
  { file: /\.json$/, property: /^\$comment$/ },
  { file: /^features\/[^/]+\/manifest\.ts$/, property: /^evidenceMethod$/ },
  { file: /^features\/(ai-apps-compared\/apps|monitoring-apps\/tools|clean-up-whats-public\/routes)\.ts$/, property: /^supports$/ }, // What each source was read for.
  { file: /^features\/library-search\/index-source\.ts$/, declared: /^(EVERYDAY|TWO_HOMES)$/ }, // Words search matches.
  { file: /^features\/library-search\/search\.ts$/, property: /^words$/ },
  { file: /^lib\/changes\/check\.ts$/, declared: /^entryProblems$/ }, // Read by tests. The page only counts them.
  { file: /^lib\/privacy-verification\.ts$/, declared: /^runSentence$/ }, // What our own record of the provider checks must say.
  { file: /^content\/changes\/log\.json$/, property: /^(hold|reviewedBy)$/ },
];
const unseenName = (file, kind, name) => UNSEEN.some((u) => u.file.test(file) && u[kind]?.test(name));

/** Pieces of regular expressions, in the two files that build them from strings. "(?:" and "\\w" never appear in a sentence. */
const pattern = (file, s) => /^lib\/(search\/worry|sync\/merge)\.ts$/.test(file) && /\(\?[:=!<]|\\[wds]/.test(s);

const prose = (s) => /[A-Za-z]/.test(s) && /\s/.test(s.trim()) && !/^(?:https?:|\/|#|\.|@)\S*$/.test(s.trim());

/**
 * `whole` joins the words of inline tags, so a sentence with a link in it is one block, and leaves out developer text.
 * @returns {{ text: string, line: number }[]}
 */
export function copyBlocks(file, source, { whole = false } = {}) {
  if (/\.(md|mdx)$/.test(file)) {
    const body = source.replace(/^---\n[\s\S]*?\n---\n/, (m) => m.replace(/[^\n]/g, " ")).replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, " "));
    return [{ text: body, line: 1 }];
  }
  if (file.endsWith(".json") && whole) {
    const blocks = [];
    let from = 0;
    JSON.parse(source, (key, value) => {
      if (typeof value !== "string" || !prose(value) || unseenName(file, "property", key)) return value;
      // Values arrive in file order, so searching on from the last one gives the right line.
      const at = source.indexOf(JSON.stringify(value), from);
      if (at >= 0) from = at;
      blocks.push({ text: value, line: source.slice(0, from).split("\n").length });
      return value;
    });
    return blocks;
  }
  if (file.endsWith(".json")) {
    const blocks = [];
    const lines = source.split("\n");
    lines.forEach((l, i) => {
      for (const m of l.matchAll(/:\s*"((?:[^"\\]|\\.)*)"/g)) if (prose(m[1])) blocks.push({ text: m[1], line: i + 1 });
      for (const m of l.matchAll(/^\s*"((?:[^"\\]|\\.)*)",?\s*$/g)) if (prose(m[1])) blocks.push({ text: m[1], line: i + 1 });
    });
    return blocks;
  }
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const blocks = [];
  const lineOf = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

  const unseen = (node) => {
    for (let p = node.parent; p; p = p.parent) {
      const kind = ts.isPropertyAssignment(p) ? "property" : ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p) ? "declared" : null;
      if (kind && p.name && unseenName(file, kind, p.name.getText(sf))) return true;
    }
    return false;
  };

  /** Whether this is the `x` of <script dangerouslySetInnerHTML={{ __html: x }} />, for code that a browser runs. Data for search engines has a type. */
  const runs = (node) => {
    const [html, , , attribute] = [node.parent, node.parent?.parent, node.parent?.parent?.parent, node.parent?.parent?.parent?.parent];
    if (!html || !ts.isPropertyAssignment(html) || html.initializer !== node || html.name.getText(sf) !== "__html") return false;
    if (!attribute || !ts.isJsxAttribute(attribute) || attribute.name.getText(sf) !== "dangerouslySetInnerHTML") return false;
    const tag = attribute.parent.parent;
    return tag.tagName.getText(sf) === "script" && tag.attributes.properties.every((a) => ts.isJsxAttribute(a) && a.name.getText(sf) !== "type");
  };
  /** Script code in a string: put straight into a script tag, or kept in a const that this file uses for nothing else. */
  const scriptCode = (node) => {
    if (!whole) return false;
    if (runs(node)) return true;
    const held = node.parent;
    if (!ts.isVariableDeclaration(held) || held.initializer !== node || !ts.isIdentifier(held.name) || !ts.isVariableStatement(held.parent.parent)
      || !(held.parent.flags & ts.NodeFlags.Const) || held.parent.parent.modifiers?.length) return false;
    const uses = [];
    const find = (n) => { if (ts.isIdentifier(n) && n.text === held.name.text && n !== held.name && n.parent.tagName !== n) uses.push(n); ts.forEachChild(n, find); };
    find(sf);
    return uses.length > 0 && uses.every(runs);
  };

  const skipped = (node) => {
    if (whole && unseen(node)) return true;
    for (let p = node.parent; p; p = p.parent) {
      if (whole && (ts.isNewExpression(p) && /Error$/.test(p.expression.getText(sf)) || ts.isTaggedTemplateExpression(p)
        || ts.isCallExpression(p) && /^console\./.test(p.expression.getText(sf)))) return true;
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
      if (ts.isJsxAttribute(p)) return SKIP_ATTRS.has(p.name.getText(sf)) || /^(data-|aria-(?!label|description))/.test(p.name.getText(sf));
      if (ts.isCallExpression(p)) {
        const callee = p.expression;
        const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : "";
        // Joined and filled-in text is still read, so only the plain mode skips it.
        const filledIn = name === "join" || (name === "replace" && node !== p.arguments[0]);
        if (SKIP_CALLS.has(name) && !(whole && filledIn)) return true;
        if (whole && (name === "query" || name === "prepare")) return true; // Database commands.
        if (whole && ts.isPropertyAccessExpression(callee) && (name === "matches" || name === "closest")) return true; // Page selectors.
      }
      if (ts.isPropertyAssignment(p) && p.name === node) return true;
      // Hidden words that search matches. Anything written like a sentence, with a capital or punctuation, is still read.
      if (whole && p === node.parent && ts.isPropertyAssignment(p) && /^(words|keywords|searchWords)$/.test(p.name.getText(sf)) && /^[a-z0-9 ]+$/.test(node.text ?? "")) return true;
      if (ts.isPropertyAssignment(p) && /^(className|style|href|src|id|key|type|path|url|icon|tone|variant)$/.test(p.name.getText(sf))) return true;
      if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p) || ts.isFunctionLike(p)) return false;
    }
    return false;
  };

  /** An inline tag, or a component that sits among words, such as <Term>. */
  const inline = (node) => {
    if (!whole || !ts.isJsxElement(node)) return false;
    const tag = node.openingElement.tagName.getText(sf);
    return INLINE.has(tag) || (/^[A-Z]/.test(tag) && !!node.parent.children?.some((c) => ts.isJsxText(c) && /[A-Za-z]/.test(c.text)));
  };
  const plus = (node) => !!node && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;
  const operands = (node) => plus(node) ? [...operands(node.left), ...operands(node.right)] : [node];
  const isText = (node) => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
  /** <Tel n="999" /> shows its number as a link, in the middle of a sentence. */
  const phone = (node) => {
    const n = node.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(sf) === "n")?.initializer;
    return n && ts.isStringLiteral(n) ? n.text : " … ";
  };
  const flat = (node) => node.children.map((child) => {
    if (ts.isJsxText(child)) return child.text;
    if (ts.isJsxExpression(child) && child.expression && (ts.isStringLiteral(child.expression) || ts.isNoSubstitutionTemplateLiteral(child.expression))) return child.expression.text;
    if (ts.isJsxExpression(child) && child.expression) return " … ";
    if (whole && ts.isJsxSelfClosingElement(child) && child.tagName.getText(sf) === "Tel") return phone(child);
    return inline(child) ? flat(child) : BREAK;
  }).join("");

  const visit = (node) => {
    if ((ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) && scriptCode(node)) {
      // The code isn't wording, but a string inside it can be, such as a message it shows. A filled-in value becomes a 0.
      const code = ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((s) => `0${s.literal.text}`)].join("") : node.text;
      for (const b of copyBlocks("script.js", code, { whole })) blocks.push({ text: b.text, line: lineOf(node) + b.line - 1 });
      ts.forEachChild(node, visit);
      return;
    }
    if (whole && plus(node) && operands(node).some(isText)) {
      const parts = operands(node);
      const text = parts.map((p) => isText(p) ? p.text : " … ").join("");
      if (prose(text) && !pattern(file, text) && !skipped(node)) blocks.push({ text, line: lineOf(node) });
      for (const p of parts) if (!isText(p)) visit(p);
      return;
    }
    if (whole && (ts.isJsxElement(node) || ts.isJsxFragment(node))) {
      // An inline tag inside another element was already read as part of it.
      const inside = inline(node) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent));
      if (!inside) for (const text of flat(node).split(BREAK)) if (/[A-Za-z]/.test(text)) blocks.push({ text, line: lineOf(node) });
    } else if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const parts = [];
      for (const child of node.children) {
        if (ts.isJsxText(child)) parts.push(child.text);
        else if (ts.isJsxExpression(child) && child.expression && (ts.isStringLiteral(child.expression) || ts.isNoSubstitutionTemplateLiteral(child.expression))) parts.push(child.expression.text);
        else parts.push(" ");
      }
      const text = parts.join("").replace(/\s+/g, " ").trim();
      if (text && /[A-Za-z0-9£%]/.test(text)) blocks.push({ text, line: lineOf(node) });
    } else if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !ts.isJsxExpression(node.parent ?? node)) {
      if (prose(node.text) && !(whole && pattern(file, node.text)) && !skipped(node)) blocks.push({ text: node.text, line: lineOf(node) });
    } else if (ts.isTemplateExpression(node) && !skipped(node)) {
      const text = [node.head.text, ...node.templateSpans.map((s) => `… ${s.literal.text}`)].join("");
      if (prose(text) && !(whole && pattern(file, text))) blocks.push({ text, line: lineOf(node) });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return blocks;
}
