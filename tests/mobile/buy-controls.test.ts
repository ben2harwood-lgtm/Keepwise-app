import { readFileSync, readdirSync, statSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import { checkoutPath } from "../../lib/checkout";
import { RENEWAL_PATH } from "../../lib/launch";
import { offer } from "../../lib/offer";
import { isStoreAppBlockedPath, STORE_APP_BLOCKED } from "../../lib/store-app";

const buying = /\/(checkout|pricing|upgrade|gift|billing)(?=[/?#-]|$)/i;
const membership = "/api/account/membership";

function blocked(path: string) {
  const url = new URL(path, "https://keepwise.uk");
  return ["keepwise.uk", "www.keepwise.uk"].includes(url.hostname) && isStoreAppBlockedPath(url.pathname);
}

function resolveTargets(tree: ts.SourceFile) {
  const constants = new Map<string, string>([["RENEWAL_PATH", RENEWAL_PATH], ["offer.buyHref", offer.buyHref]]);
  const recommendations: string[] = [];
  const variables = new Map<string, ts.Expression>();

  function destinations(node: ts.Node): string[] {
    const known = constants.get(node.getText());
    if (known) return [known];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isTemplateExpression(node)) return [node.head.text];
    if (ts.isCallExpression(node) && node.expression.getText() === "checkoutPath") return [checkoutPath("system")];
    const paths: string[] = [];
    ts.forEachChild(node, child => { paths.push(...destinations(child)); });
    return paths;
  }

  function collect(node: ts.Node) {
    if ((ts.isVariableDeclaration(node) || ts.isBindingElement(node)) && node.initializer) {
      variables.set(node.name.getText(), node.initializer);
      if (ts.isStringLiteralLike(node.initializer)) constants.set(node.name.getText(), node.initializer.text);
    }
    if (ts.isPropertyAssignment(node) && node.name.getText() === "primaryHref") {
      recommendations.push(...destinations(node.initializer));
    }
    ts.forEachChild(node, collect);
  }
  collect(tree);

  function choices(value = variables.get("choices")) {
    const paths: string[] = [];
    function find(node: ts.Node) {
      if (ts.isPropertyAssignment(node) && node.name.getText() === "href") paths.push(...destinations(node.initializer));
      ts.forEachChild(node, find);
    }
    if (value) find(variables.get(value.getText()) ?? value);
    return paths.length ? paths : ["unresolved"];
  }
  return { destinations, recommendations, choices };
}

function audit(file: string, source: string) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const errors: string[] = [];
  const { destinations, recommendations, choices } = resolveTargets(tree);

  // Only a real JSX ancestor can hide a control. A nearby sibling or comment cannot.
  function visit(node: ts.Node, hidden = false, formPaths: string[] = [], upgrade = false) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = open.tagName.getText();
      const attrs = open.attributes.properties.filter(ts.isJsxAttribute);
      const attr = (name: string) => attrs.find(a => a.name.getText() === name);
      const mark = attr("data-kw-buy");
      const target = attr("href")?.initializer?.getText();
      const recommendation = target === "{recommendation.primaryHref}";
      const conditional = recommendation &&
        mark?.initializer?.getText() === '{recommendation.primaryHref.startsWith("/checkout") ? "" : undefined}';
      hidden ||= !!mark && (!mark.initializer || ts.isStringLiteral(mark.initializer));

      // Custom BuyBox choices supply the destinations of the marked link in BuyBox.tsx.
      const custom = attr("choices")?.initializer;
      if (tag === "BuyBox" && custom && ts.isJsxExpression(custom)) {
        for (const path of choices(custom.expression)) {
          if (!blocked(path)) errors.push(`${file}: unblocked BuyBox choice ${path}`);
        }
      }
      if (["a", "Link", "form", "button", "input"].includes(tag) || attr("href") || attr("formAction")) {
        const actions = attrs.filter(a => /^(href|action|formAction|onClick|onSubmit)$/.test(a.name.getText()));
        const paths = actions.flatMap(a => a.initializer ? destinations(a.initializer) : []);
        // BuyBox tags the actual link, keeping its free and emergency links visible.
        if (file === "components/BuyBox.tsx" && target === "{href}") paths.push(...choices());
        if (recommendation) {
          paths.push(...recommendations.filter(path => path !== "/emergency"));
          hidden ||= conditional && paths.length > 0 && paths.every(path => path.startsWith("/checkout"));
        }
        // The same POST handles refunds, cancellation and existing renewal settings.
        // Exempt only this upgrade form from the path check. Its marker remains mandatory.
        if (tag === "form") {
          formPaths = paths;
          upgrade = file === "app/account/page.tsx" && paths.length === 1 && paths[0] === membership &&
            node.getText().includes('name="action" value="upgrade"');
        }
        const label = ts.isJsxElement(node) && tag !== "form" ? node.children.map(c => c.getText()).join(" ") : "";
        const intent = /\b(buy|checkout|pricing|upgrade|gift|billing)\b/i.test(label + " " + (attr("value")?.getText() ?? "")) ||
          actions.some(a => /checkout|pricing|upgrade|gift|billing|buyHref/i.test(a.getText()));
        if (["button", "input"].includes(tag) && !actions.length && intent) paths.push(...formPaths);
        if (intent || recommendation || (tag === "form" && upgrade) || attr("data-buy") ||
            paths.some(p => buying.test(p) || /stripe\.com/i.test(p))) {
          const line = tree.getLineAndCharacterOfPosition(open.getStart()).line + 1;
          if (!hidden) errors.push(`${file}:${line} missing data-kw-buy`);
          for (const path of paths.length ? paths : ["unresolved"]) {
            if (upgrade && path === membership && (tag === "form" || !actions.length)) continue;
            if (!blocked(path)) errors.push(`${file}:${line} unblocked ${path}`);
          }
        }
      }
    }
    ts.forEachChild(node, child => visit(child, hidden, formPaths, upgrade));
  }
  visit(tree);
  return errors;
}

it("checks buying controls throughout app and components", () => {
  const files = ["app", "components"].flatMap(root => readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter(name => /\.[jt]sx?$/.test(name)).map(name => root + "/" + name)
    // Route folders such as app/kw-offline.js/ end in .js too.
    .filter(file => statSync(file).isFile()));
  expect(files.flatMap(file => audit(file, readFileSync(file, "utf8")))).toEqual([]);
});

it("rejects nearby marks, unblocked destinations and unmarked buttons", () => {
  expect(audit("sample.tsx", `<>
    <span data-kw-buy /><Link href="/pricing">Plans</Link>
    <form data-kw-buy action="/upgrade"><button>Upgrade</button></form>
    <button onClick={() => go("/checkout/system")}>Continue</button>
    <div data-kw-buy><a href="/gift">Give</a></div>
  </>`)).toEqual([
    "sample.tsx:2 missing data-kw-buy",
    "sample.tsx:3 unblocked /upgrade",
    "sample.tsx:3 unblocked /upgrade",
    "sample.tsx:4 missing data-kw-buy",
  ]);
});

it("keeps the shared membership exception specific to the tagged upgrade form", () => {
  const form = '<form action="/api/account/membership"><input name="action" value="upgrade" /></form>';
  expect(audit("app/account/page.tsx", form)).toContain("app/account/page.tsx:1 missing data-kw-buy");
  expect(audit("app/account/page.tsx", '<a data-kw-buy href="/api/account/membership">Upgrade</a>'))
    .toContain("app/account/page.tsx:1 unblocked /api/account/membership");
});

it("checks custom BuyBox choices and local form targets", () => {
  const source = `function Example() {
    const endpoint = "/api/billing/gift";
    return <><BuyBox choices={[{ href: "/new/upgrade", label: "More" }]} /><form action={endpoint} /></>;
  }`;
  expect(audit("sample.tsx", source)).toEqual([
    "sample.tsx: unblocked BuyBox choice /new/upgrade",
    "sample.tsx:3 missing data-kw-buy",
  ]);
});

it.each([
  ["mobile/ios/App/App/KeepWiseBridge.swift", /blockedPaths = \[([^\]]+)\]/],
  ["mobile/android/app/src/main/java/uk/keepwise/app/StoreRules.java", /BLOCKED_PATHS = \{([^}]+)\}/],
] as const)("%s blocks every server-blocked path", (file, pattern) => {
  const paths = readFileSync(file, "utf8").match(pattern)?.[1];
  expect(paths?.match(/"[^"]+"/g)?.map(path => JSON.parse(path))).toEqual(expect.arrayContaining([...STORE_APP_BLOCKED]));
});
